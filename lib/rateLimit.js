// A very small in-memory rate limiter.
//
// Good enough to stop password guessing in development and on a single server.
// LIMITATION: the counters live in this server process. On serverless hosting (Vercel) each
// instance has its own counters, so for real production use a shared store such as Redis/Upstash.

const buckets = new Map(); // key -> { count, resetAt }

export function checkRateLimit(key, { limit, windowMs }) {
  const now = Date.now();
  let bucket = buckets.get(key);

  if (!bucket || bucket.resetAt <= now) {
    bucket = { count: 0, resetAt: now + windowMs };
    buckets.set(key, bucket);
  }

  bucket.count += 1;

  // Keep memory bounded: drop expired entries once the map gets large.
  if (buckets.size > 5000) {
    for (const [storedKey, value] of buckets) {
      if (value.resetAt <= now) buckets.delete(storedKey);
    }
  }

  return {
    allowed: bucket.count <= limit,
    retryAfterSeconds: Math.ceil((bucket.resetAt - now) / 1000),
  };
}

export function resetRateLimit(key) {
  buckets.delete(key);
}

export function getClientIp(request) {
  const forwarded = request.headers.get("x-forwarded-for");
  return forwarded ? forwarded.split(",")[0].trim() : "unknown";
}
