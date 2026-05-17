import type { MetricSnapshot } from "@prisma/client";
import { prisma } from "@/lib/prisma";

export const THRESHOLDS = {
  cpu: { warning: 75, critical: 90 },
  memory: { warning: 80, critical: 92 },
  disk: { warning: 80, critical: 90 },
  staleSeconds: 120
} as const;

export type TopProcess = {
  pid: number;
  command: string;
  cpu: number;
  memory: number;
};

export type MetricPayload = {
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

export type MetricDto = {
  id: number;
  timestamp: string;
  hostname: string;
  cpuUsage: number;
  load: [number, number, number];
  memory: { used: number; total: number; percent: number };
  swap: { used: number; total: number; percent: number };
  disk: { used: number; total: number; percent: number };
  network: { rxBytes: number; txBytes: number };
  uptimeSeconds: number;
  topProcesses: TopProcess[];
};

export function percent(used: bigint | number, total: bigint | number) {
  const usedNumber = Number(used);
  const totalNumber = Number(total);
  return totalNumber > 0 ? (usedNumber / totalNumber) * 100 : 0;
}

export function toMetricDto(metric: MetricSnapshot): MetricDto {
  return {
    id: metric.id,
    timestamp: metric.timestamp.toISOString(),
    hostname: metric.hostname,
    cpuUsage: metric.cpuUsage,
    load: [metric.load1, metric.load5, metric.load15],
    memory: {
      used: Number(metric.memoryUsed),
      total: Number(metric.memoryTotal),
      percent: percent(metric.memoryUsed, metric.memoryTotal)
    },
    swap: {
      used: Number(metric.swapUsed),
      total: Number(metric.swapTotal),
      percent: percent(metric.swapUsed, metric.swapTotal)
    },
    disk: {
      used: Number(metric.diskUsed),
      total: Number(metric.diskTotal),
      percent: percent(metric.diskUsed, metric.diskTotal)
    },
    network: {
      rxBytes: Number(metric.networkRxBytes),
      txBytes: Number(metric.networkTxBytes)
    },
    uptimeSeconds: metric.uptimeSeconds,
    topProcesses: metric.topProcesses as TopProcess[]
  };
}

export async function pruneOldMetrics(now = new Date()) {
  const cutoff = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
  return prisma.metricSnapshot.deleteMany({
    where: {
      timestamp: {
        lt: cutoff
      }
    }
  });
}

export function sampleSeries<T>(items: T[], maxPoints = 300) {
  if (items.length <= maxPoints) {
    return items;
  }

  const step = Math.ceil(items.length / maxPoints);
  return items.filter((_, index) => index % step === 0 || index === items.length - 1);
}
