import { execFile } from "node:child_process";
import { hostname } from "node:os";
import { promisify } from "node:util";
import { readFile } from "node:fs/promises";
import { metricPayloadSchema } from "../../src/lib/metric-schema.js";

type TopProcess = {
  pid: number;
  command: string;
  cpu: number;
  memory: number;
};

type MetricPayload = {
  timestamp: string;
  hostname: string;
  cpu: { usage: number; load: [number, number, number] };
  memory: { used: number; total: number };
  swap: { used: number; total: number };
  disk: { used: number; total: number };
  network: { rxBytes: number; txBytes: number };
  uptime: number;
  topProcesses: TopProcess[];
};

const execFileAsync = promisify(execFile);

function parseNumber(value: string | undefined, fallback = 0) {
  if (!value) {
    return fallback;
  }

  const parsed = Number(value.replace(",", "."));
  return Number.isFinite(parsed) ? parsed : fallback;
}

export type CpuSample = {
  idle: number;
  total: number;
};

export function parseProcStat(content: string): CpuSample {
  const cpuLine = content
    .split("\n")
    .find((line) => line.startsWith("cpu "));
  if (!cpuLine) {
    throw new Error("Missing aggregate cpu line in /proc/stat");
  }

  const values = cpuLine
    .trim()
    .split(/\s+/)
    .slice(1)
    .map((value) => parseNumber(value));
  const [user = 0, nice = 0, system = 0, idle = 0, iowait = 0, irq = 0, softirq = 0, steal = 0] = values;
  const idleAll = idle + iowait;
  const total = user + nice + system + idle + iowait + irq + softirq + steal;
  return { idle: idleAll, total };
}

export function calculateCpuUsage(previous: CpuSample, current: CpuSample) {
  const idleDelta = current.idle - previous.idle;
  const totalDelta = current.total - previous.total;
  if (totalDelta <= 0) {
    return 0;
  }
  return Math.max(0, Math.min(100, (1 - idleDelta / totalDelta) * 100));
}

export function parseMeminfo(content: string) {
  const values = new Map<string, number>();
  for (const line of content.trim().split("\n")) {
    const match = line.match(/^([^:]+):\s+(\d+)/);
    if (match) {
      values.set(match[1], Number(match[2]) * 1024);
    }
  }

  const total = values.get("MemTotal") ?? 0;
  const available = values.get("MemAvailable") ?? 0;
  const swapTotal = values.get("SwapTotal") ?? 0;
  const swapFree = values.get("SwapFree") ?? 0;

  return {
    memory: {
      total,
      used: Math.max(0, total - available)
    },
    swap: {
      total: swapTotal,
      used: Math.max(0, swapTotal - swapFree)
    }
  };
}

export function parseNetDev(content: string) {
  let rxBytes = 0;
  let txBytes = 0;

  for (const line of content.split("\n")) {
    const [ifacePart, statsPart] = line.split(":");
    if (!statsPart || !ifacePart) {
      continue;
    }

    const iface = ifacePart.trim();
    if (iface === "lo") {
      continue;
    }

    const values = statsPart.trim().split(/\s+/).map((value) => parseNumber(value));
    rxBytes += values[0] ?? 0;
    txBytes += values[8] ?? 0;
  }

  return { rxBytes, txBytes };
}

export function parseDfOutput(output: string) {
  const lines = output.trim().split("\n");
  const dataLine = lines[1];
  if (!dataLine) {
    throw new Error("df output does not include a data line");
  }

  const columns = dataLine.trim().split(/\s+/);
  return {
    total: parseNumber(columns[0] && columns.length === 2 ? columns[0] : columns[1]),
    used: parseNumber(columns[0] && columns.length === 2 ? columns[1] : columns[2])
  };
}

export function parseTopProcesses(output: string): TopProcess[] {
  return output
    .trim()
    .split("\n")
    .slice(1)
    .map((line) => line.trim().split(/\s+/))
    .filter((columns) => columns.length >= 4)
    .slice(0, 10)
    .map(([pid, command, cpu, memory]) => ({
      pid: Number(pid),
      command,
      cpu: parseNumber(cpu),
      memory: parseNumber(memory)
    }))
    .filter(
      (process) =>
        Number.isFinite(process.pid) &&
        process.command &&
        Number.isFinite(process.cpu) &&
        Number.isFinite(process.memory)
    );
}

export async function readCpuUsage(sampleDelayMs = 500) {
  const previous = parseProcStat(await readFile("/proc/stat", "utf8"));
  await new Promise((resolve) => setTimeout(resolve, sampleDelayMs));
  const current = parseProcStat(await readFile("/proc/stat", "utf8"));
  return calculateCpuUsage(previous, current);
}

export async function collectMetric(): Promise<MetricPayload> {
  const [cpuUsage, meminfo, netDev, uptimeContent, loadavgContent, dfResult, psResult] = await Promise.all([
    readCpuUsage(),
    readFile("/proc/meminfo", "utf8").then(parseMeminfo),
    readFile("/proc/net/dev", "utf8").then(parseNetDev),
    readFile("/proc/uptime", "utf8"),
    readFile("/proc/loadavg", "utf8"),
    execFileAsync("df", ["-B1", "--output=size,used", "/"], { env: { ...process.env, LC_ALL: "C" } }),
    execFileAsync("ps", ["-eo", "pid,comm,%cpu,%mem", "--sort=-%cpu"], { env: { ...process.env, LC_ALL: "C" } })
  ]);

  const loadValues = loadavgContent
    .trim()
    .split(/\s+/)
    .slice(0, 3)
    .map((value) => parseNumber(value));
  const load: [number, number, number] = [loadValues[0] ?? 0, loadValues[1] ?? 0, loadValues[2] ?? 0];
  const metric: MetricPayload = {
    timestamp: new Date().toISOString(),
    hostname: hostname(),
    cpu: {
      usage: Number(cpuUsage.toFixed(2)),
      load
    },
    memory: meminfo.memory,
    swap: meminfo.swap,
    disk: parseDfOutput(dfResult.stdout),
    network: netDev,
    uptime: Math.floor(Number(uptimeContent.split(/\s+/)[0] ?? 0)),
    topProcesses: parseTopProcesses(psResult.stdout)
  };

  return metricPayloadSchema.parse(metric);
}
