import { Oushodh } from "@oushodh/sdk";
import type { Medicine, SearchResult } from "@oushodh/sdk";

export type { Medicine };

/** The one call this example makes. Tests pass a fake with the same shape. */
export interface Api {
  search(q: string, params?: { limit?: number; offset?: number }): Promise<SearchResult>;
}

/**
 * Null without OUSHODH_API_KEY. The SDK waits the whole Retry-After of a rate_limited, up to a minute: right for a command
 * that nobody waits for.
 */
export function createClient(): Oushodh | null {
  if (!process.env.OUSHODH_API_KEY) return null;
  return new Oushodh({ baseUrl: process.env.OUSHODH_BASE_URL || undefined, timeout: 8_000, maxRetries: 3 });
}
