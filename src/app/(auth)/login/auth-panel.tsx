"use client";

import { useActionState, useState } from "react";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/form";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { loginAction, registerAction, type AuthState } from "@/app/actions/auth";

const initial: AuthState = {};

function SubmitButton({ pending, children }: { pending: boolean; children: React.ReactNode }) {
  return (
    <Button type="submit" size="lg" className="w-full" disabled={pending}>
      {pending ? <Loader2 className="size-4 animate-spin" /> : null}
      {children}
    </Button>
  );
}

export function AuthPanel() {
  const [mode, setMode] = useState<"login" | "register">("login");
  const [loginState, login, loginPending] = useActionState(loginAction, initial);
  const [registerState, register, registerPending] = useActionState(registerAction, initial);

  return (
    <div>
      <div className="mb-6 flex gap-1 rounded-md border border-line bg-elevated p-1">
        <button
          type="button"
          onClick={() => setMode("login")}
          className={`flex-1 rounded px-3 py-2 text-xs font-medium transition-colors ${
            mode === "login" ? "bg-surface text-foreground-strong" : "text-muted hover:text-foreground"
          }`}
        >
          Sign in
        </button>
        <button
          type="button"
          onClick={() => setMode("register")}
          className={`flex-1 rounded px-3 py-2 text-xs font-medium transition-colors ${
            mode === "register" ? "bg-surface text-foreground-strong" : "text-muted hover:text-foreground"
          }`}
        >
          Create account
        </button>
      </div>

      {mode === "login" ? (
        <>
          <h2 className="font-display text-2xl font-bold uppercase tracking-tight">Welcome back</h2>
          <p className="mt-1.5 text-sm text-muted">Sign in to your private training log.</p>
          <form action={login} className="mt-6 flex flex-col gap-4">
            <Field label="Email" htmlFor="email">
              <Input
                id="email"
                name="email"
                type="email"
                autoComplete="email"
                required
                placeholder="you@example.com"
                defaultValue="trainee@home.local"
              />
            </Field>
            <Field label="Password" htmlFor="password">
              <Input
                id="password"
                name="password"
                type="password"
                autoComplete="current-password"
                required
                minLength={8}
                placeholder="At least 8 characters"
              />
            </Field>
            {loginState.error ? (
              <Alert tone="bad">
                <AlertDescription>{loginState.error}</AlertDescription>
              </Alert>
            ) : null}
            <SubmitButton pending={loginPending}>{loginPending ? "Signing in…" : "Sign in"}</SubmitButton>
          </form>

          <div className="mt-6 rounded-md border border-line bg-elevated p-3.5">
            <p className="text-[11px] font-medium text-muted">Local demo account</p>
            <p className="mt-1.5 text-xs leading-relaxed text-muted">
              <span className="text-foreground">trainee@home.local</span> · password{" "}
              <span className="text-foreground">Hypertrophy12!</span>
              <br />
              This account has the seeded profile, equipment inventory and a pending medical clearance, with no
              fabricated workouts.
            </p>
          </div>
        </>
      ) : (
        <>
          <h2 className="font-display text-2xl font-bold uppercase tracking-tight">Create your log</h2>
          <p className="mt-1.5 text-sm text-muted">
            One account, private data. You can complete the training profile in onboarding.
          </p>
          <form action={register} className="mt-6 flex flex-col gap-4">
            <Field label="Name" htmlFor="reg-name">
              <Input id="reg-name" name="name" autoComplete="name" required placeholder="Your name" />
            </Field>
            <Field label="Email" htmlFor="reg-email">
              <Input id="reg-email" name="email" type="email" autoComplete="email" required placeholder="you@example.com" />
            </Field>
            <Field label="Password" htmlFor="reg-password" hint="At least 8 characters. Stored as a scrypt hash.">
              <Input
                id="reg-password"
                name="password"
                type="password"
                autoComplete="new-password"
                required
                minLength={8}
              />
            </Field>
            {registerState.error ? (
              <Alert tone="bad">
                <AlertDescription>{registerState.error}</AlertDescription>
              </Alert>
            ) : null}
            <SubmitButton pending={registerPending}>
              {registerPending ? "Creating account…" : "Create account"}
            </SubmitButton>
          </form>
        </>
      )}
    </div>
  );
}
