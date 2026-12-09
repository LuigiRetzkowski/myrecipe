import { PrismaClient } from '@prisma/client'
import { limitConnections } from '@/lib/dbUrl'

const globalForPrisma = globalThis as unknown as { prisma: PrismaClient }

const isProduction = process.env.NODE_ENV === 'production'

export const prisma =
  globalForPrisma.prisma ||
  new PrismaClient({
    // Few connections per process: production runs as many short-lived
    // serverless instances, and a local dev server must leave room for them.
    datasourceUrl: limitConnections(process.env.DATABASE_URL, isProduction ? 2 : 3),
    log: process.env.NODE_ENV === 'development' ? ['query', 'error', 'warn'] : ['error'],
  })

if (!isProduction) globalForPrisma.prisma = prisma
