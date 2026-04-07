import type { NextAuthConfig } from "next-auth";
import {
  ROLE_ALLOWED_PATHS,
  ROLE_DEFAULT_PAGE,
  UserRole,
} from "@/lib/role-constants";

// Edge-compatible auth config (no Prisma, no bcrypt)
// Used by middleware and auth.ts
// ROLE_ALLOWED_PATHS and ROLE_DEFAULT_PAGE are imported from role-constants.ts
// (single source of truth, shared with permissions.ts).

function canAccessPage(role: string, pathname: string): boolean {
  // Cast the string role to UserRole so we can index the typed Record.
  // Falls back to an empty array for unknown roles.
  const allowedPaths =
    ROLE_ALLOWED_PATHS[role as UserRole] ?? [];
  // Use path + "/" to prevent /admin matching /admin-tools (same logic as permissions.ts)
  return allowedPaths.some(
    (path) => pathname === path || pathname.startsWith(path + "/")
  );
}

export const authConfig = {
  session: { strategy: "jwt", maxAge: 8 * 60 * 60 }, // 8 hours
  pages: {
    signIn: "/login",
    error: "/login",
  },
  providers: [], // Added in auth.ts (Credentials needs Prisma+bcrypt which aren't Edge-compatible)
  callbacks: {
    // 권한 체크 아키텍처:
    // 1. 이 파일 (auth.config.ts) — Edge 미들웨어에서 페이지 접근 제어 (로그인 여부 + 역할별 경로)
    // 2. permissions.ts — API 라우트에서 세부 권한 체크 (hasPermission)
    // 역할별 경로 매핑(ROLE_ALLOWED_PATHS, ROLE_DEFAULT_PAGE)은 role-constants.ts에서 단일 관리됩니다.
    // 경로 추가 시 role-constants.ts만 수정하면 됩니다.
    authorized({ auth, request: { nextUrl } }) {
      const { pathname } = nextUrl;
      const isLoggedIn = !!auth?.user;

      // Public paths
      const PUBLIC_PATHS = [
        "/",
        "/login",
        "/register",
        "/forgot-password",
        "/reset-password",
        "/terms",
        "/privacy",
        "/api/webhooks/portone",
        "/verify-email",
      ];
      if (
        PUBLIC_PATHS.some(
          (path) => pathname === path || pathname.startsWith(path + "/")
        )
      ) {
        return true;
      }

      // Not logged in → redirect to login
      if (!isLoggedIn) {
        return false; // NextAuth auto-redirects to signIn page
      }

      // Role-based access check
      const userRole =
        (auth?.user as Record<string, unknown>)?.role as string || "CUSTOMER";
      const hasAccess = canAccessPage(userRole, pathname);

      if (!hasAccess) {
        const defaultPage = ROLE_DEFAULT_PAGE[userRole as UserRole] || "/dashboard";
        if (pathname !== defaultPage) {
          return Response.redirect(new URL(defaultPage, nextUrl));
        }
      }

      return true;
    },
    jwt({ token, user }) {
      if (user) {
        token.id = user.id as string;
        token.role = ((user as { role?: string }).role ?? "CUSTOMER") as UserRole;
        token.phone = (user as { phone?: string | null }).phone;
      }
      return token;
    },
    session({ session, token }) {
      if (token) {
        session.user.id = token.id as string;
        (session.user as { role?: string }).role = token.role;
        (session.user as { phone?: string | null }).phone = token.phone;
      }
      return session;
    },
  },
} satisfies NextAuthConfig;
