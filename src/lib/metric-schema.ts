import { z } from "zod";

const finiteNumber = z.number().finite().nonnegative();

export const metricPayloadSchema = z.object({
  timestamp: z.string().datetime(),
  hostname: z.string().min(1).max(255),
  cpu: z.object({
    usage: z.number().finite().min(0).max(100),
    load: z.tuple([z.number().finite(), z.number().finite(), z.number().finite()])
  }),
  memory: z.object({
    used: finiteNumber,
    total: finiteNumber
  }),
  swap: z.object({
    used: finiteNumber,
    total: finiteNumber
  }),
  disk: z.object({
    used: finiteNumber,
    total: finiteNumber
  }),
  network: z.object({
    rxBytes: finiteNumber,
    txBytes: finiteNumber
  }),
  uptime: z.number().int().nonnegative(),
  topProcesses: z
    .array(
      z.object({
        pid: z.number().int().nonnegative(),
        command: z.string().min(1).max(160),
        cpu: z.number().finite().nonnegative(),
        memory: z.number().finite().nonnegative()
      })
    )
    .max(20)
});
