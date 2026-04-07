import "next-auth/jwt";
import "next-auth";
import type { UserRole } from "@/types";

declare module "next-auth/jwt" {
  interface JWT {
    id: string;
    role: UserRole;
    phone?: string | null;
  }
}

declare module "next-auth" {
  interface User {
    role: UserRole;
    phone?: string | null;
  }

  interface Session {
    user: {
      id: string;
      email: string;
      name: string;
      role: UserRole;
      phone?: string | null;
      image?: string | null;
    };
  }
}
