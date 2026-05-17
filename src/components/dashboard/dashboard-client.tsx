"use client";

import {
  Activity,
  ArrowDownToLine,
  ArrowUpFromLine,
  Cpu,
  Database,
  HardDrive,
  LogOut,
  MemoryStick,
  RefreshCw,
  Server,
  TimerReset
} from "lucide-react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from "recharts";
import { useCallback, useEffect, useMemo, useState } from "react";
import type { MetricDto } from "@/lib/metrics";
import { THRESHOLDS } from "@/lib/metrics";

const ranges = ["1h", "6h", "24h", "7d"] as const;
type Range = (typeof ranges)[number];
type ProcessSort = "cpu" | "memory";

type HistoryPoint = {
  time: string;
  cpu: number;
  memory: number;
  disk: number;
  rx: number;
  tx: number;
};

function formatBytes(value: number) {
  const units = ["B", "KB", "MB", "GB", "TB"];
  let next = value;
  let index = 0;
  while (next >= 1024 && index < units.length - 1) {
    next /= 1024;
    index += 1;
  }
  return `${next.toFixed(index === 0 ? 0 : 1)} ${units[index]}`;
}

function formatDuration(seconds: number) {
  const days = Math.floor(seconds / 86400);
  const hours = Math.floor((seconds % 86400) / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  if (days > 0) return `${days}g ${hours}h`;
  if (hours > 0) return `${hours}h ${minutes}m`;
  return `${minutes}m`;
}

function health(value: number, warning: number, critical: number) {
  if (value >= critical) return "critical";
  if (value >= warning) return "warning";
  return "normal";
}

function statusClasses(status: "normal" | "warning" | "critical") {
  if (status === "critical") return "border-rose-300/40 bg-rose-400/15 text-rose-100";
  if (status === "warning") return "border-amber-300/40 bg-amber-300/15 text-amber-100";
  return "border-emerald-300/40 bg-emerald-300/15 text-emerald-100";
}

function chartLabel(timestamp: string, range: Range) {
  const date = new Date(timestamp);
  if (range === "7d") {
    return date.toLocaleDateString("it-IT", { day: "2-digit", month: "2-digit" });
  }
  return date.toLocaleTimeString("it-IT", { hour: "2-digit", minute: "2-digit" });
}

function KpiCard({
  title,
  value,
  subtitle,
  icon,
  status
}: {
  title: string;
  value: string;
  subtitle: string;
  icon: React.ReactNode;
  status: "normal" | "warning" | "critical";
}) {
  return (
    <article className="rounded-lg border border-white/10 bg-white/[0.06] p-5 shadow-lg shadow-black/20">
      <div className="mb-5 flex items-start justify-between gap-3">
        <div>
          <p className="text-sm text-emerald-50/60">{title}</p>
          <p className="mt-2 text-3xl font-semibold text-white">{value}</p>
        </div>
        <span className="flex size-10 items-center justify-center rounded-md bg-white/10 text-emerald-100">{icon}</span>
      </div>
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm text-emerald-50/70">{subtitle}</p>
        <span className={`rounded-full border px-3 py-1 text-xs font-medium ${statusClasses(status)}`}>
          {status === "normal" ? "Normale" : status === "warning" ? "Attenzione" : "Critico"}
        </span>
      </div>
    </article>
  );
}

export function DashboardClient() {
  const [latest, setLatest] = useState<MetricDto | null>(null);
  const [history, setHistory] = useState<MetricDto[]>([]);
  const [range, setRange] = useState<Range>("1h");
  const [processSort, setProcessSort] = useState<ProcessSort>("cpu");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadMetrics = useCallback(async (activeRange = range) => {
    setError("");
    try {
      const [latestResponse, historyResponse] = await Promise.all([
        fetch("/api/metrics/latest", { cache: "no-store" }),
        fetch(`/api/metrics/history?range=${activeRange}`, { cache: "no-store" })
      ]);

      if (latestResponse.status === 401 || historyResponse.status === 401) {
        window.location.href = "/login";
        return;
      }
      if (!latestResponse.ok || !historyResponse.ok) {
        throw new Error("Metric request failed");
      }

      const latestJson = (await latestResponse.json()) as { metric: MetricDto | null };
      const historyJson = (await historyResponse.json()) as { metrics: MetricDto[] };
      setLatest(latestJson.metric);
      setHistory(historyJson.metrics);
    } catch {
      setError("Impossibile caricare le metriche.");
    } finally {
      setLoading(false);
    }
  }, [range]);

  useEffect(() => {
    loadMetrics();
    const timer = window.setInterval(() => loadMetrics(), 15000);
    return () => window.clearInterval(timer);
  }, [loadMetrics]);

  const chartData = useMemo<HistoryPoint[]>(
    () =>
      history.map((metric) => ({
        time: chartLabel(metric.timestamp, range),
        cpu: Number(metric.cpuUsage.toFixed(1)),
        memory: Number(metric.memory.percent.toFixed(1)),
        disk: Number(metric.disk.percent.toFixed(1)),
        rx: metric.network.rxBytes,
        tx: metric.network.txBytes
      })),
    [history, range]
  );
  const sortedProcesses = useMemo(
    () =>
      [...(latest?.topProcesses ?? [])]
        .sort((left, right) => right[processSort] - left[processSort])
        .slice(0, 8),
    [latest?.topProcesses, processSort]
  );

  const stale = latest ? Date.now() - new Date(latest.timestamp).getTime() > THRESHOLDS.staleSeconds * 1000 : true;
  const cpuStatus = latest ? health(latest.cpuUsage, THRESHOLDS.cpu.warning, THRESHOLDS.cpu.critical) : "critical";
  const memoryStatus = latest ? health(latest.memory.percent, THRESHOLDS.memory.warning, THRESHOLDS.memory.critical) : "critical";
  const diskStatus = latest ? health(latest.disk.percent, THRESHOLDS.disk.warning, THRESHOLDS.disk.critical) : "critical";
  const systemStatus = stale || cpuStatus === "critical" || memoryStatus === "critical" || diskStatus === "critical"
    ? "critical"
    : cpuStatus === "warning" || memoryStatus === "warning" || diskStatus === "warning"
      ? "warning"
      : "normal";

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    window.location.href = "/login";
  }

  return (
    <main className="min-h-screen px-4 py-5 sm:px-6 lg:px-8">
      <div className="mx-auto flex max-w-7xl flex-col gap-6">
        <header className="flex flex-col gap-4 rounded-lg border border-white/10 bg-slate-950/45 p-5 shadow-xl shadow-black/20 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4">
            <span className="flex size-12 items-center justify-center rounded-md bg-emerald-300 text-slate-950">
              <Server size={26} aria-hidden="true" />
            </span>
            <div>
              <h1 className="text-2xl font-semibold text-white">VPS Manager</h1>
              <p className="mt-1 text-sm text-emerald-50/70">
                {latest?.hostname ?? "Collector in attesa"} ·{" "}
                {latest ? `uptime ${formatDuration(latest.uptimeSeconds)}` : "nessun dato ricevuto"}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <span className={`rounded-full border px-3 py-2 text-sm font-medium ${statusClasses(systemStatus)}`}>
              {systemStatus === "normal" ? "Sistema normale" : systemStatus === "warning" ? "Sistema in attenzione" : "Sistema critico"}
            </span>
            <button
              className="flex size-10 items-center justify-center rounded-md border border-white/10 bg-white/5 text-emerald-50 transition hover:bg-white/10"
              type="button"
              onClick={() => loadMetrics(range)}
              title="Aggiorna"
            >
              <RefreshCw size={18} aria-hidden="true" />
            </button>
            <button
              className="flex size-10 items-center justify-center rounded-md border border-white/10 bg-white/5 text-emerald-50 transition hover:bg-white/10"
              type="button"
              onClick={logout}
              title="Esci"
            >
              <LogOut size={18} aria-hidden="true" />
            </button>
          </div>
        </header>

        {error ? <p className="rounded-md border border-rose-300/30 bg-rose-400/15 px-4 py-3 text-rose-100">{error}</p> : null}

        <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          <KpiCard
            title="CPU"
            value={latest ? `${latest.cpuUsage.toFixed(1)}%` : "--"}
            subtitle={latest ? `load ${latest.load.map((item) => item.toFixed(2)).join(" / ")}` : "In attesa dati"}
            icon={<Cpu size={22} aria-hidden="true" />}
            status={cpuStatus}
          />
          <KpiCard
            title="RAM"
            value={latest ? `${latest.memory.percent.toFixed(1)}%` : "--"}
            subtitle={latest ? `${formatBytes(latest.memory.used)} / ${formatBytes(latest.memory.total)}` : "In attesa dati"}
            icon={<MemoryStick size={22} aria-hidden="true" />}
            status={memoryStatus}
          />
          <KpiCard
            title="Disco root"
            value={latest ? `${latest.disk.percent.toFixed(1)}%` : "--"}
            subtitle={latest ? `${formatBytes(latest.disk.used)} / ${formatBytes(latest.disk.total)}` : "In attesa dati"}
            icon={<HardDrive size={22} aria-hidden="true" />}
            status={diskStatus}
          />
          <KpiCard
            title="Rete"
            value={latest ? formatBytes(latest.network.rxBytes + latest.network.txBytes) : "--"}
            subtitle={latest ? `RX ${formatBytes(latest.network.rxBytes)} · TX ${formatBytes(latest.network.txBytes)}` : "In attesa dati"}
            icon={<Activity size={22} aria-hidden="true" />}
            status={stale ? "critical" : "normal"}
          />
        </section>

        <section className="grid gap-6 xl:grid-cols-[1.5fr_1fr]">
          <div className="rounded-lg border border-white/10 bg-white/[0.06] p-5 shadow-lg shadow-black/20">
            <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="text-lg font-semibold text-white">Andamento risorse</h2>
                <p className="text-sm text-emerald-50/60">
                  Ultimo aggiornamento: {latest ? new Date(latest.timestamp).toLocaleString("it-IT") : "mai"}
                </p>
              </div>
              <div className="flex rounded-md border border-white/10 bg-slate-950/55 p-1">
                {ranges.map((item) => (
                  <button
                    key={item}
                    className={`rounded px-3 py-2 text-sm font-medium transition ${
                      range === item ? "bg-emerald-300 text-slate-950" : "text-emerald-50/70 hover:bg-white/10"
                    }`}
                    type="button"
                    onClick={() => setRange(item)}
                  >
                    {item}
                  </button>
                ))}
              </div>
            </div>

            <div className="h-80 min-h-80">
              {loading ? (
                <div className="flex h-full items-center justify-center text-emerald-50/60">Caricamento metriche...</div>
              ) : chartData.length === 0 ? (
                <div className="flex h-full items-center justify-center text-emerald-50/60">Nessuno storico disponibile</div>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={chartData} margin={{ left: 0, right: 10, top: 10, bottom: 0 }}>
                    <defs>
                      <linearGradient id="cpuFill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#6ee7b7" stopOpacity={0.45} />
                        <stop offset="95%" stopColor="#6ee7b7" stopOpacity={0.03} />
                      </linearGradient>
                      <linearGradient id="memoryFill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#fbbf24" stopOpacity={0.35} />
                        <stop offset="95%" stopColor="#fbbf24" stopOpacity={0.03} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid stroke="#ffffff14" vertical={false} />
                    <XAxis dataKey="time" stroke="#d1fae580" tick={{ fontSize: 12 }} tickLine={false} axisLine={false} />
                    <YAxis stroke="#d1fae580" tick={{ fontSize: 12 }} tickLine={false} axisLine={false} domain={[0, 100]} />
                    <Tooltip
                      contentStyle={{
                        background: "#07100e",
                        border: "1px solid rgba(255,255,255,0.12)",
                        borderRadius: 8,
                        color: "#fff"
                      }}
                    />
                    <Area type="monotone" dataKey="cpu" name="CPU %" stroke="#6ee7b7" fill="url(#cpuFill)" strokeWidth={2} />
                    <Area type="monotone" dataKey="memory" name="RAM %" stroke="#fbbf24" fill="url(#memoryFill)" strokeWidth={2} />
                    <Line type="monotone" dataKey="disk" name="Disco %" stroke="#93c5fd" strokeWidth={2} dot={false} />
                  </AreaChart>
                </ResponsiveContainer>
              )}
            </div>
          </div>

          <aside className="rounded-lg border border-white/10 bg-white/[0.06] p-5 shadow-lg shadow-black/20">
            <h2 className="mb-4 text-lg font-semibold text-white">Stato sistema</h2>
            <div className="space-y-3">
              <StatusRow icon={<Database size={18} />} label="Collector" value={stale ? "Non aggiornato" : "Online"} critical={stale} />
              <StatusRow icon={<TimerReset size={18} />} label="Retention" value="7 giorni" />
              <StatusRow icon={<ArrowDownToLine size={18} />} label="RX totale" value={latest ? formatBytes(latest.network.rxBytes) : "--"} />
              <StatusRow icon={<ArrowUpFromLine size={18} />} label="TX totale" value={latest ? formatBytes(latest.network.txBytes) : "--"} />
            </div>

            <div className="mb-3 mt-7 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <h3 className="text-sm font-semibold uppercase text-emerald-50/50">Processi principali</h3>
              <div className="flex w-fit rounded-md border border-white/10 bg-slate-950/55 p-1" aria-label="Ordina processi">
                {(["cpu", "memory"] as const).map((sortKey) => (
                  <button
                    key={sortKey}
                    className={`rounded px-3 py-1.5 text-xs font-semibold transition ${
                      processSort === sortKey ? "bg-emerald-300 text-slate-950" : "text-emerald-50/70 hover:bg-white/10"
                    }`}
                    type="button"
                    onClick={() => setProcessSort(sortKey)}
                    title={sortKey === "cpu" ? "Ordina per CPU" : "Ordina per RAM"}
                  >
                    {sortKey === "cpu" ? "CPU" : "RAM"}
                  </button>
                ))}
              </div>
            </div>
            <div className="overflow-hidden rounded-md border border-white/10">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-950/55 text-emerald-50/60">
                  <tr>
                    <th className="px-3 py-2 font-medium">PID</th>
                    <th className="px-3 py-2 font-medium">Comando</th>
                    <th className={`px-3 py-2 text-right font-medium ${processSort === "cpu" ? "text-emerald-200" : ""}`}>CPU</th>
                    <th className={`px-3 py-2 text-right font-medium ${processSort === "memory" ? "text-emerald-200" : ""}`}>RAM</th>
                  </tr>
                </thead>
                <tbody>
                  {sortedProcesses.map((process) => (
                    <tr key={`${process.pid}-${process.command}`} className="border-t border-white/10 text-emerald-50/80">
                      <td className="px-3 py-2">{process.pid}</td>
                      <td className="max-w-36 truncate px-3 py-2">{process.command}</td>
                      <td className="px-3 py-2 text-right">{process.cpu.toFixed(1)}%</td>
                      <td className="px-3 py-2 text-right">{process.memory.toFixed(1)}%</td>
                    </tr>
                  ))}
                  {!latest?.topProcesses?.length ? (
                    <tr>
                      <td className="px-3 py-5 text-center text-emerald-50/50" colSpan={4}>
                        Nessun processo ricevuto
                      </td>
                    </tr>
                  ) : null}
                </tbody>
              </table>
            </div>
          </aside>
        </section>

        <section className="rounded-lg border border-white/10 bg-white/[0.06] p-5 shadow-lg shadow-black/20">
          <h2 className="mb-5 text-lg font-semibold text-white">Traffico rete</h2>
          <div className="h-64 min-h-64">
            {chartData.length === 0 ? (
              <div className="flex h-full items-center justify-center text-emerald-50/60">Nessuno storico disponibile</div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={chartData} margin={{ left: 0, right: 10, top: 10, bottom: 0 }}>
                  <CartesianGrid stroke="#ffffff14" vertical={false} />
                  <XAxis dataKey="time" stroke="#d1fae580" tick={{ fontSize: 12 }} tickLine={false} axisLine={false} />
                  <YAxis stroke="#d1fae580" tick={{ fontSize: 12 }} tickLine={false} axisLine={false} tickFormatter={formatBytes} />
                  <Tooltip
                    formatter={(value) => formatBytes(Number(value))}
                    contentStyle={{
                      background: "#07100e",
                      border: "1px solid rgba(255,255,255,0.12)",
                      borderRadius: 8,
                      color: "#fff"
                    }}
                  />
                  <Line type="monotone" dataKey="rx" name="RX" stroke="#6ee7b7" strokeWidth={2} dot={false} />
                  <Line type="monotone" dataKey="tx" name="TX" stroke="#93c5fd" strokeWidth={2} dot={false} />
                </LineChart>
              </ResponsiveContainer>
            )}
          </div>
        </section>
      </div>
    </main>
  );
}

function StatusRow({
  icon,
  label,
  value,
  critical = false
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  critical?: boolean;
}) {
  return (
    <div className="flex items-center justify-between gap-4 rounded-md border border-white/10 bg-slate-950/35 px-3 py-3">
      <div className="flex min-w-0 items-center gap-3 text-emerald-50/70">
        <span className="text-emerald-200">{icon}</span>
        <span className="truncate">{label}</span>
      </div>
      <span className={critical ? "text-rose-100" : "text-white"}>{value}</span>
    </div>
  );
}
