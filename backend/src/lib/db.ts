import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '@/generated/prisma/client';

const globalDb = globalThis as typeof globalThis & { prisma?: PrismaClient };
export function getDb() {
  if (globalDb.prisma) return globalDb.prisma;
  const url=process.env.DATABASE_URL;
  if(!url) throw new Error('Database configuration missing');
  const adapter=new PrismaPg({connectionString:url,connectionTimeoutMillis:4000,max:5});
  const client=new PrismaClient({adapter});
  globalDb.prisma=client;
  return client;
}
