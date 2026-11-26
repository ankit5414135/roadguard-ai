import { handlers } from "@/auth";

// Auth.js handles /api/auth/session, /api/auth/callback/credentials, /api/auth/signout, ...
export const { GET, POST } = handlers;
