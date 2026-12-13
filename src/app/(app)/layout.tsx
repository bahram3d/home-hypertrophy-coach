import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { BottomNav, MobileHeader, Sidebar } from "@/components/app/nav";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  const profile = await db.userProfile.findUnique({ where: { userId: user.id } });
  if (!profile?.onboardingCompleted) redirect("/onboarding");

  return (
    <div className="min-h-dvh bg-background">
      <Sidebar email={user.email} name={user.name} />
      <MobileHeader name={user.name} />
      <div className="lg:pl-[252px]">
        <main id="main" className="mx-auto w-full max-w-[1440px] px-4 pb-24 pt-6 sm:px-6 lg:px-10 lg:pb-12 lg:pt-8">
          {children}
        </main>
      </div>
      <BottomNav />
    </div>
  );
}
