import { prisma } from "../src/lib/prisma";

function randomBetween(min: number, max: number) {
  return min + Math.random() * (max - min);
}

const now = Date.now();
const hostname = "ionos-vps-demo";
const points = 180;

await prisma.metricSnapshot.deleteMany();

for (let index = points - 1; index >= 0; index -= 1) {
  const timestamp = new Date(now - index * 60 * 1000);
  const cpu = randomBetween(18, 78);
  const memoryTotal = 4 * 1024 * 1024 * 1024;
  const memoryUsed = memoryTotal * randomBetween(0.38, 0.82);
  const diskTotal = 80 * 1024 * 1024 * 1024;
  const diskUsed = diskTotal * randomBetween(0.42, 0.71);

  await prisma.metricSnapshot.create({
    data: {
      timestamp,
      hostname,
      cpuUsage: cpu,
      load1: randomBetween(0.1, 1.8),
      load5: randomBetween(0.1, 1.5),
      load15: randomBetween(0.1, 1.2),
      memoryUsed: BigInt(Math.round(memoryUsed)),
      memoryTotal: BigInt(memoryTotal),
      swapUsed: BigInt(Math.round(randomBetween(0, 250) * 1024 * 1024)),
      swapTotal: BigInt(1024 * 1024 * 1024),
      diskUsed: BigInt(Math.round(diskUsed)),
      diskTotal: BigInt(diskTotal),
      networkRxBytes: BigInt(Math.round(randomBetween(12, 700) * 1024 * 1024)),
      networkTxBytes: BigInt(Math.round(randomBetween(4, 240) * 1024 * 1024)),
      uptimeSeconds: Math.round(randomBetween(3, 15) * 86400),
      topProcesses: [
        { pid: 1240, command: "node", cpu: randomBetween(8, 26), memory: randomBetween(4, 12) },
        { pid: 850, command: "mysql", cpu: randomBetween(3, 14), memory: randomBetween(10, 24) },
        { pid: 420, command: "nginx", cpu: randomBetween(0.5, 4), memory: randomBetween(1, 4) }
      ]
    }
  });
}

await prisma.$disconnect();
console.log(`Seeded ${points} mock metric snapshots.`);
