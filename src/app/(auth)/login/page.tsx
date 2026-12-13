import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Dumbbell } from "lucide-react";
import { getSessionUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { FormworkPanel } from "./formwork-panel";
import "./formwork.css";

export const metadata: Metadata = { title: "Sign in" };

const STEPS = [
  { title: "Set the limits", copy: "Record what your clinician approves, then the equipment you own." },
  { title: "Train the named day", copy: "Four sessions a week, each with sets, reps and reps in reserve." },
  { title: "Let the log decide", copy: "Load rises only when every prescribed set is logged without pain." },
];

export default async function LoginPage() {
  const user = await getSessionUser();
  if (user) {
    const profile = await db.userProfile.findUnique({ where: { userId: user.id } });
    redirect(profile?.onboardingCompleted ? "/" : "/onboarding");
  }

  return (
    <main className="formwork relative min-h-dvh" data-theme="light">
      <div className="fw-grain" aria-hidden="true" />
      <div className="relative mx-auto flex min-h-dvh w-full max-w-[1240px] flex-col px-6 py-6 sm:px-10">
        <header className="flex items-center justify-between gap-4 border-b border-line pb-4">
          <div className="flex items-center gap-3">
            <span className="grid size-9 place-items-center bg-foreground-strong text-surface">
              <Dumbbell className="size-5" aria-hidden="true" />
            </span>
            <p className="fw-display text-base">Home Hypertrophy Coach</p>
          </div>
          <p className="fw-label">Twelve weeks, one body</p>
        </header>

        <div className="grid flex-1 items-start gap-12 py-10 lg:grid-cols-[1.25fr_1fr]">
          <section>
            <h1 className="fw-display text-5xl sm:text-6xl xl:text-[4.25rem]">
              Build the
              <br />
              physique you
              <br />
              can recover from.
            </h1>
            <p className="mt-6 max-w-md text-base leading-relaxed">
              A private twelve-week plan for a lifter training at home.
            </p>

            <div className="fw-rule-bar mt-10 max-w-2xl">
              <ol className="grid grid-cols-1 sm:grid-cols-3">
                {STEPS.map((step, index) => (
                  <li
                    key={step.title}
                    className="flex flex-col gap-2 border-b border-line py-4 last:border-b-0 sm:border-b-0 sm:border-l sm:pl-5 sm:first:border-l-0 sm:first:pl-0"
                  >
                    <span className="fw-num text-3xl leading-none text-foreground-strong">{index + 1}</span>
                    <p className="text-sm font-medium text-foreground-strong">{step.title}</p>
                    <p className="text-xs leading-relaxed">{step.copy}</p>
                  </li>
                ))}
              </ol>
            </div>
          </section>

          <section aria-label="Sign in" className="w-full max-w-md lg:justify-self-end">
            <FormworkPanel />
            <p className="mt-6 max-w-sm text-[11px] leading-relaxed">
              Not a medical or rehabilitation service. If you experience new or worsening pain, swelling, weakness or
              numbness, stop and seek clinical guidance.
            </p>
          </section>
        </div>

        <footer className="fw-hair flex flex-wrap items-center justify-between gap-2 py-4 text-[11px]">
          <span>Private training log, one account.</span>
          <span className="fw-num">Plan: 12 weeks</span>
        </footer>
      </div>
    </main>
  );
}
