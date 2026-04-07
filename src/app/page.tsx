import { auth } from "@/lib/auth";
import { redirect } from "next/navigation";
import LandingPage from "@/components/LandingPage";

export default async function Home() {
  const session = await auth();

  if (session) {
    const role = session.user.role;
    if (role === "ADMIN") redirect("/admin");
    if (role === "WAREHOUSE") redirect("/warehouse");
    redirect("/dashboard");
  }

  return <LandingPage />;
}
