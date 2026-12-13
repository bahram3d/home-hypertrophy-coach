import type { Metadata } from "next";
import Link from "next/link";
import { Download, KeyRound, ShieldCheck } from "lucide-react";
import { requireProfile } from "@/lib/auth";
import { db } from "@/lib/db";
import { parseList } from "@/lib/json";
import { formatDay } from "@/lib/dates";
import { PageHeader, SectionHeading } from "@/components/ui/display";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { ProfileForm, PasswordForm, ThemeChooser, TrainingModeForm } from "./settings-client";
import { logoutAction } from "@/app/actions/auth";

export const metadata: Metadata = { title: "Settings" };

export default async function SettingsPage() {
  const { user, profile } = await requireProfile();
  const account = await db.user.findUnique({ where: { id: user.id }, select: { createdAt: true } });
  const days = parseList(profile.availableDays).map(Number).filter((day) => day >= 1 && day <= 7);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        eyebrow="Account"
        title="Settings"
        description="Profile, units, theme, training mode and data. Medical restrictions live in their own section so they cannot be changed accidentally."
        actions={
          <Button asChild variant="secondary">
            <Link href="/medical">
              <ShieldCheck className="size-4" /> Medical &amp; Safety
            </Link>
          </Button>
        }
      />

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="flex min-w-0 flex-col gap-5">
          <ProfileForm
            defaults={{
              name: user.name,
              age: profile.age,
              sex: profile.sex,
              heightCm: profile.heightCm,
              startingWeightKg: profile.startingWeightKg,
              dailyStepBaseline: profile.dailyStepBaseline,
              experience: profile.experience,
              goal: profile.goal,
              unitSystem: profile.unitSystem,
              availableDays: days,
              trainingMode: profile.trainingMode,
            }}
          />
          <TrainingModeForm current={profile.trainingMode} />
          <PasswordForm />
        </div>

        <aside className="flex flex-col gap-5">
          <ThemeChooser />

          <Card>
            <CardHeader>
              <SectionHeading title="Targets" description="Nutrition and step targets live where you use them." />
            </CardHeader>
            <CardContent className="flex flex-col gap-2">
              <Button asChild variant="secondary" size="sm" className="justify-start">
                <Link href="/nutrition" className="focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent">
                  Calories, protein, carbs, fat, water
                </Link>
              </Button>
              <Button asChild variant="secondary" size="sm" className="justify-start">
                <Link href="/recovery">Step goal and recovery logging</Link>
              </Button>
              <Button asChild variant="secondary" size="sm" className="justify-start">
                <Link href="/program">Program start date and editing</Link>
              </Button>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <SectionHeading title="Data & privacy" description="Private by default." />
            </CardHeader>
            <CardContent className="flex flex-col gap-2">
              <p className="text-[11px] leading-relaxed text-muted">
                Photos are stored outside the public directory and served through an authenticated route. All queries
                are scoped to your user id. No analytics or third-party trackers are loaded.
              </p>
              <Button asChild variant="secondary" size="sm" className="justify-start">
                <a href="/api/export?format=json" download>
                  <Download className="size-4" /> Export JSON backup
                </a>
              </Button>
              <Button asChild variant="ghost" size="sm" className="justify-start">
                <a href="/api/export?format=csv" download>
                  Export measurements CSV
                </a>
              </Button>
              <p className="mt-1 text-[11px] text-muted-2">
                Account created {account ? formatDay(account.createdAt) : "—"}. Signed in as {user.email}
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <SectionHeading title="Session" />
            </CardHeader>
            <CardContent className="flex flex-col gap-2">
              <div className="rounded-md border border-line bg-elevated p-3">
                <p className="label">Signed in as</p>
                <p className="mt-1 truncate text-sm text-foreground">{user.name}</p>
                <p className="truncate text-[11px] text-muted-2">{user.email}</p>
              </div>
              <form action={logoutAction}>
                <Button type="submit" variant="secondary" size="sm" className="w-full">
                  <KeyRound className="size-4" /> Sign out
                </Button>
              </form>
            </CardContent>
          </Card>

          <div className="rounded-card border border-accent/30 bg-accent-soft p-4">
            <p className="label text-accent">Not a medical service</p>
            <p className="mt-1.5 text-[11px] leading-relaxed text-muted">
              This application records training and enforces your stated restrictions. It does not diagnose, treat or
              clear you for exercise.
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}
