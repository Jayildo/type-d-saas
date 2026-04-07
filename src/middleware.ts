import NextAuth from "next-auth";
import { authConfig } from "@/lib/auth.config";

// NextAuth v5 Edge-compatible middleware
// Uses auth.config.ts (no Prisma/bcrypt) for the authorized() callback
export default NextAuth(authConfig).auth;

export const config = {
  matcher: [
    "/((?!api|_next/static|_next/image|favicon.ico).*)",
  ],
};
