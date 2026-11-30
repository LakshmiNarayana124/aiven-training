import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";

function createPostgresAdapter() {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    throw new Error("DATABASE_URL is required to connect to PostgreSQL.");
  }

  const url = new URL(databaseUrl);
  const sslMode = url.searchParams.get("sslmode")?.toLowerCase();
  url.searchParams.delete("sslmode");
  url.searchParams.delete("sslaccept");

  if (sslMode === "disable") {
    return new PrismaPg({ connectionString: url.toString(), ssl: false });
  }

  // sslmode=require encrypts without requiring a trusted server certificate.
  // pg treats that mode as verify-full, so map require to its intended behavior.
  const ssl =
    sslMode === "verify-ca" || sslMode === "verify-full"
      ? { rejectUnauthorized: true }
      : { rejectUnauthorized: false };

  return new PrismaPg({ connectionString: url.toString(), ssl });
}

const globalForPrisma = globalThis as unknown as {
  prisma?: PrismaClient;
};

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    adapter: createPostgresAdapter(),
    log: process.env.NODE_ENV === "development" ? ["warn", "error"] : ["error"],
  });

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}

export async function disconnectPrisma(): Promise<void> {
  await prisma.$disconnect();
}