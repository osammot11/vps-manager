import { describe, expect, it } from "vitest";
import { calculateCpuUsage, parseDfOutput, parseMeminfo, parseNetDev, parseProcStat, parseTopProcesses } from "../collector/lib/linux";

describe("linux metric parsers", () => {
  it("parses aggregate cpu samples and calculates usage", () => {
    const previous = parseProcStat("cpu  100 0 100 800 0 0 0 0 0 0\n");
    const current = parseProcStat("cpu  150 0 150 900 0 0 0 0 0 0\n");

    expect(calculateCpuUsage(previous, current)).toBeCloseTo(50);
  });

  it("parses memory and swap values from /proc/meminfo", () => {
    const result = parseMeminfo(`
MemTotal:        4096000 kB
MemAvailable:   1024000 kB
SwapTotal:       1048576 kB
SwapFree:         524288 kB
`);

    expect(result.memory.total).toBe(4096000 * 1024);
    expect(result.memory.used).toBe(3072000 * 1024);
    expect(result.swap.used).toBe(524288 * 1024);
  });

  it("parses network bytes and ignores loopback", () => {
    const result = parseNetDev(`
Inter-|   Receive                                                |  Transmit
 face |bytes    packets errs drop fifo frame compressed multicast|bytes    packets errs drop fifo colls carrier compressed
    lo: 100 0 0 0 0 0 0 0 200 0 0 0 0 0 0 0
  eth0: 300 0 0 0 0 0 0 0 700 0 0 0 0 0 0 0
 ens18: 400 0 0 0 0 0 0 0 900 0 0 0 0 0 0 0
`);

    expect(result.rxBytes).toBe(700);
    expect(result.txBytes).toBe(1600);
  });

  it("parses byte-based df output", () => {
    const result = parseDfOutput(`
Filesystem     1B-blocks        Used Available Use% Mounted on
/dev/sda1    85899345920 42949672960 42949672960  50% /
`);

    expect(result.total).toBe(85899345920);
    expect(result.used).toBe(42949672960);
  });

  it("parses top process rows", () => {
    const result = parseTopProcesses(`
    PID COMMAND         %CPU %MEM
   1200 node            12.5  8.1
    900 nginx            2.0  1.4
`);

    expect(result).toEqual([
      { pid: 1200, command: "node", cpu: 12.5, memory: 8.1 },
      { pid: 900, command: "nginx", cpu: 2, memory: 1.4 }
    ]);
  });
});
