import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { metricPayloadSchema } from "@/lib/metric-schema";
import { pruneOldMetrics } from "@/lib/metrics";

export async function POST(request: Request) {
  const expectedToken = process.env.COLLECTOR_TOKEN;
  const authHeader = request.headers.get("authorization");
  const providedToken = authHeader?.startsWith("Bearer ") ? authHeader.slice("Bearer ".length) : null;

  if (!expectedToken || providedToken !== expectedToken) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  const result = metricPayloadSchema.safeParse(body);
  if (!result.success) {
    return NextResponse.json({ error: "Invalid metric payload", issues: result.error.flatten() }, { status: 400 });
  }

  const metric = result.data;
  const snapshot = await prisma.metricSnapshot.create({
    data: {
      timestamp: new Date(metric.timestamp),
      hostname: metric.hostname,
      cpuUsage: metric.cpu.usage,
      load1: metric.cpu.load[0],
      load5: metric.cpu.load[1],
      load15: metric.cpu.load[2],
      memoryUsed: BigInt(Math.round(metric.memory.used)),
      memoryTotal: BigInt(Math.round(metric.memory.total)),
      swapUsed: BigInt(Math.round(metric.swap.used)),
      swapTotal: BigInt(Math.round(metric.swap.total)),
      diskUsed: BigInt(Math.round(metric.disk.used)),
      diskTotal: BigInt(Math.round(metric.disk.total)),
      networkRxBytes: BigInt(Math.round(metric.network.rxBytes)),
      networkTxBytes: BigInt(Math.round(metric.network.txBytes)),
      uptimeSeconds: metric.uptime,
      topProcesses: metric.topProcesses
    }
  });

  await pruneOldMetrics();
  return NextResponse.json({ id: snapshot.id });
}
