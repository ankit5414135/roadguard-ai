import mongoose from "mongoose";

// In development Next.js reloads files often. Without this cache we would open a NEW
// database connection on every reload. We keep one connection on `global` instead.
const cache = global._mongooseCache || (global._mongooseCache = { conn: null, promise: null });

export async function connectDB() {
  const uri = process.env.MONGODB_URI;

  if (!uri) {
    throw new Error(
      "MONGODB_URI is not set. Copy .env.example to .env.local and add your MongoDB connection string."
    );
  }

  if (cache.conn) return cache.conn;

  if (!cache.promise) {
    cache.promise = mongoose
      .connect(uri, { serverSelectionTimeoutMS: 8000 })
      .then((instance) => instance)
      .catch((error) => {
        cache.promise = null; // allow a retry on the next request
        throw error;
      });
  }

  cache.conn = await cache.promise;
  return cache.conn;
}
