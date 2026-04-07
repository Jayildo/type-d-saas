import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { DashboardLayout } from "./dashboard-layout";

export default async function Layout({ children }: { children: React.ReactNode }) {
  const session = await auth();

  if (!session) {
    redirect("/login");
  }

  const user = session.user;

  return (
    <DashboardLayout
      user={{
        name: user.name,
        email: user.email,
        role: user.role,
      }}
    >
      {children}
    </DashboardLayout>
  );
}
