import { Prisma } from "@prisma/client";
import { prisma } from "./prisma";
import { cache } from "./cache";
import { logger } from "./logger";

interface NotifyParams {
  userId: string;
  type: string;
  title: string;
  message: string;
  link?: string;
  tx?: Prisma.TransactionClient;
}

export async function createNotification({ userId, type, title, message, link, tx }: NotifyParams) {
  try {
    const client = tx ?? prisma;
    await client.notification.create({ data: { userId, type, title, message, link: link ?? null } });
    await Promise.all([cache.del(`notif:${userId}:true`), cache.del(`notif:${userId}:false`)]);
  } catch (error) {
    logger.error("Failed to create notification", { userId, type, error: error instanceof Error ? error.message : String(error) });
  }
}
