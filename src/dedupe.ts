import type { $Fetch, FetchOptions, FetchRequest } from "./types.ts";

export interface DedupeOptions {
  /**
   * HTTP methods that may be coalesced. Defaults to GET and HEAD.
   */
  methods?: string[];
}

/**
 * Wrap an ofetch instance so identical concurrent requests share one round-trip.
 *
 * ```ts
 * const deduped = createDedupe($fetch);
 * const [a, b] = await Promise.all([
 *   deduped("/api/users"),
 *   deduped("/api/users"),
 * ]); // only one network request
 * ```
 *
 * Only "safe" methods are coalesced by default (GET/HEAD). The cache key
 * includes the resolved request, query params, `params`, headers and method, so
 * requests that differ in any of those are never merged.
 */
export function createDedupe(
  ofetch: $Fetch,
  options: DedupeOptions = {}
): $Fetch {
  const methods = new Set(
    (options.methods ?? ["GET", "HEAD"]).map((method) => method.toUpperCase())
  );
  const inFlight = new Map<string, Promise<unknown>>();

  const deduped = ((request: FetchRequest, opts: FetchOptions = {}) => {
    const method = (opts.method || "GET").toUpperCase();
    if (!methods.has(method)) {
      return ofetch(request, opts);
    }

    const key = cacheKey(request, method, opts);
    const pending = inFlight.get(key);
    if (pending) {
      return pending;
    }

    const promise = ofetch(request, opts).finally(() => {
      inFlight.delete(key);
    });
    inFlight.set(key, promise);
    return promise;
  }) as $Fetch;

  Object.assign(deduped, ofetch);

  return deduped;
}

function cacheKey(
  request: FetchRequest,
  method: string,
  options: FetchOptions
): string {
  return JSON.stringify([
    method,
    String(request),
    options.baseURL || "",
    options.params,
    options.query,
    normalizeHeaders(options.headers),
  ]);
}

function normalizeHeaders(
  headers: HeadersInit | undefined
): [string, string][] {
  if (!headers) return [];
  if (headers instanceof Headers) {
    return [...headers.entries()].sort(([a], [b]) => a.localeCompare(b));
  }
  if (Array.isArray(headers)) {
    return [...headers]
      .map(
        ([name, value]) =>
          [String(name).toLowerCase(), String(value)] as [string, string]
      )
      .sort(([a], [b]) => a.localeCompare(b));
  }
  return Object.entries(headers as Record<string, string>)
    .map(
      ([name, value]) => [name.toLowerCase(), String(value)] as [string, string]
    )
    .sort(([a], [b]) => a.localeCompare(b));
}
