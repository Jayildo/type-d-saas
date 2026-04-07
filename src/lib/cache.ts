import { redis } from "./redis";

export const cache = {
  async get<T>(key: string): Promise<T | null> {
    try {
      const data = await redis.get<T>(key);
      return data;
    } catch {
      return null;
    }
  },

  async set(key: string, value: unknown, ttlSec: number): Promise<void> {
    try {
      await redis.set(key, value, { ex: ttlSec });
    } catch {
      // fail silently - fall through to DB
    }
  },

  async del(key: string): Promise<void> {
    try {
      await redis.del(key);
    } catch {
      // fail silently
    }
  },

  async delByPrefix(prefix: string): Promise<void> {
    try {
      let cursor = "0";
      do {
        const [nextCursor, keys] = await redis.scan(cursor, { match: `${prefix}*`, count: 100 });
        if (keys.length > 0) {
          await redis.del(...keys);
        }
        cursor = nextCursor;
      } while (cursor !== "0");
    } catch {
      // fail silently
    }
  },
};
