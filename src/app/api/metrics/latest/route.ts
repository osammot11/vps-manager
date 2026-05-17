import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { toMetricDto } from "@/lib/metrics";

export async function GET() {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const metric = await prisma.metricSnapshot.findFirst({
    orderBy: {
      timestamp: "desc"
    }
  });

  return NextResponse.json({ metric: metric ? toMetricDto(metric) : null });
}
