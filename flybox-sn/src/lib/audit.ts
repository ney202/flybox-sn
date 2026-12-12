import "server-only";
import { Prisma } from "@/generated/prisma/client";
import { prisma } from "./db";
import { logger } from "./logger";

/** Journal des opérations importantes (création/modification/suppression...). */
export async function audit(params: {
  userId?: string | null;
  action: string;
  entityType: string;
  entityId?: string | null;
  details?: Prisma.InputJsonValue;
  ipAddress?: string | null;
}) {
  try {
    await prisma.auditLog.create({
      data: {
        userId: params.userId ?? null,
        action: params.action,
        entityType: params.entityType,
        entityId: params.entityId ?? null,
        details: params.details,
        ipAddress: params.ipAddress ?? null,
      },
    });
  } catch (error) {
    logger.error("[audit] écriture impossible", error);
  }
}
