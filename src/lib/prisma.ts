import * as PrismaModule from "@prisma/client";

type PrismaClientConstructor = new (args?: Record<string, unknown>) => object;

const PrismaClientCtor = (PrismaModule as { PrismaClient?: PrismaClientConstructor }).PrismaClient;

type PrismaClient = object;

const globalForPrisma = globalThis as { prisma?: PrismaClient };

function createPrismaClient() {
  if (!PrismaClientCtor) {
    throw new Error("PrismaClient export is unavailable. Run `prisma generate` before starting the app.");
  }

  const accelerateUrl =
    process.env.PRISMA_ACCELERATE_URL ??
    process.env.DATABASE_URL ??
    "prisma://local-placeholder";

  return new PrismaClientCtor({ accelerateUrl });
}

function getPrismaClient() {
  if (globalForPrisma.prisma) {
    return globalForPrisma.prisma;
  }

  const client = createPrismaClient();

  if (process.env.NODE_ENV !== "production") {
    globalForPrisma.prisma = client;
  }

  return client;
}

export const prisma = new Proxy({} as Record<string, unknown>, {
  get(_target, prop, receiver) {
    const client = getPrismaClient();
    return Reflect.get(client, prop, receiver);
  },
});
