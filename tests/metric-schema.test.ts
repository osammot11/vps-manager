import { describe, expect, it } from "vitest";
import { metricPayloadSchema } from "../src/lib/metric-schema";

const validPayload = {
  timestamp: new Date().toISOString(),
  hostname: "ionos-vps",
  cpu: { usage: 42, load: [0.5, 0.4, 0.3] },
  memory: { used: 1024, total: 4096 },
  swap: { used: 0, total: 1024 },
  disk: { used: 2048, total: 8192 },
  network: { rxBytes: 123456, txBytes: 654321 },
  uptime: 3600,
  topProcesses: [{ pid: 1200, command: "node", cpu: 12.3, memory: 8.1 }]
};

describe("metric payload schema", () => {
  it("accepts a complete collector payload", () => {
    expect(metricPayloadSchema.safeParse(validPayload).success).toBe(true);
  });

  it("rejects invalid cpu percentages", () => {
    expect(metricPayloadSchema.safeParse({ ...validPayload, cpu: { usage: 101, load: [0, 0, 0] } }).success).toBe(false);
  });

  it("rejects incomplete payloads", () => {
    const { disk: _disk, ...withoutDisk } = validPayload;
    expect(metricPayloadSchema.safeParse(withoutDisk).success).toBe(false);
  });
});
