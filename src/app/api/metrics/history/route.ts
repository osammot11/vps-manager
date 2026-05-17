import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { sampleSeries, toMetricDto } from "@/lib/metrics";

const ranges = {
  "1h": 60 * 60 * 1000,
  "6h": 6 * 60 * 60 * 1000,
  "24h": 24 * 60 * 60 * 1000,
  "7d": 7 * 24 * 60 * 60 * 1000
} as const;

export async function GET(request: Request) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const url = new URL(request.url);
  const range = url.searchParams.get("range") ?? "1h";
  const duration = ranges[range as keyof typeof ranges] ?? ranges["1h"];
  const since = new Date(Date.now() - duration);

  const metrics = await prisma.metricSnapshot.findMany({
    where: {
      timestamp: {
        gte: since
      }
    },
    orderBy: {
      timestamp: "asc"
    }
  });

  return NextResponse.json({
    range,
    metrics: sampleSeries(metrics).map(toMetricDto)
  });
}
