import { collectMetric } from "./lib/linux.js";

const appUrl = process.env.APP_URL ?? "http://127.0.0.1:3000";
const token = process.env.COLLECTOR_TOKEN;
const intervalSeconds = Number(process.env.COLLECTOR_INTERVAL_SECONDS ?? 30);

if (!token) {
  console.error("COLLECTOR_TOKEN is required");
  process.exit(1);
}

async function sendOnce() {
  const metric = await collectMetric();
  const response = await fetch(`${appUrl.replace(/\/$/, "")}/api/metrics/ingest`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      authorization: `Bearer ${token}`
    },
    body: JSON.stringify(metric)
  });

  if (!response.ok) {
    const body = await response.text();
    throw new Error(`Metric ingest failed with ${response.status}: ${body}`);
  }

  console.log(`[${new Date().toISOString()}] metric sent for ${metric.hostname}`);
}

async function loop() {
  for (;;) {
    try {
      await sendOnce();
    } catch (error) {
      console.error(error);
    }

    await new Promise((resolve) => setTimeout(resolve, intervalSeconds * 1000));
  }
}

void loop();
