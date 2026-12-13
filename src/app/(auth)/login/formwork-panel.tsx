"use client";

import { useActionState, useState } from "react";
import { Loader2 } from "lucide-react";
import { loginAction, registerAction, type AuthState } from "@/app/actions/auth";

const initial: AuthState = {};

export function FormworkPanel() {
  const [mode, setMode] = useState<"login" | "register">("login");
  const [loginState, login, loginPending] = useActionState(loginAction, initial);
  const [registerState, register, registerPending] = useActionState(registerAction, initial);

  return (
    <div className="fw-plate p-6">
      <div role="tablist" aria-label="Account" className="flex gap-1 border-b-2 border-foreground-strong pb-0">
        <button
          type="button"
          role="tab"
          aria-selected={mode === "login"}
          onClick={() => setMode("login")}
          className="fw-tab"
        >
          Sign in
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mode === "register"}
          onClick={() => setMode("register")}
          className="fw-tab"
        >
          Create account
        </button>
      </div>

      {mode === "login" ? (
        <>
          <h2 className="fw-display mt-5 text-2xl">Welcome back</h2>
          <p className="mt-2 text-sm">Sign in to your private training log.</p>
          <form action={login} className="mt-5 flex flex-col gap-4">
            <div className="flex flex-col gap-1.5">
              <label htmlFor="email" className="fw-label">
                Email
              </label>
              <input
                id="email"
                name="email"
                type="email"
                autoComplete="email"
                required
                placeholder="you@example.com"
                defaultValue="trainee@home.local"
                className="fw-input"
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <label htmlFor="password" className="fw-label">
                Password
              </label>
              <input
                id="password"
                name="password"
                type="password"
                autoComplete="current-password"
                required
                minLength={8}
                placeholder="At least 8 characters"
                className="fw-input"
              />
            </div>
            {loginState.error ? (
              <p role="alert" className="fw-alert">
                {loginState.error}
              </p>
            ) : null}
            <button type="submit" className="fw-btn-primary w-full" disabled={loginPending}>
              {loginPending ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : null}
              {loginPending ? "Signing in" : "Sign in"}
            </button>
          </form>

          <div className="fw-hair mt-6 pt-4">
            <p className="fw-label">Local demo account</p>
            <p className="mt-1.5 text-xs leading-relaxed">
              <span className="fw-num text-foreground-strong">trainee@home.local</span>, password{" "}
              <span className="fw-num text-foreground-strong">Hypertrophy12!</span>
              <br />
              This account has the seeded profile, equipment inventory and a pending medical clearance, with no
              fabricated workouts.
            </p>
          </div>
        </>
      ) : (
        <>
          <h2 className="fw-display mt-5 text-2xl">Create your log</h2>
          <p className="mt-2 text-sm">One account, private data. You can complete the training profile in onboarding.</p>
          <form action={register} className="mt-5 flex flex-col gap-4">
            <div className="flex flex-col gap-1.5">
              <label htmlFor="reg-name" className="fw-label">
                Name
              </label>
              <input
                id="reg-name"
                name="name"
                autoComplete="name"
                required
                placeholder="Your name"
                className="fw-input"
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <label htmlFor="reg-email" className="fw-label">
                Email
              </label>
              <input
                id="reg-email"
                name="email"
                type="email"
                autoComplete="email"
                required
                placeholder="you@example.com"
                className="fw-input"
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <label htmlFor="reg-password" className="fw-label">
                Password
              </label>
              <input
                id="reg-password"
                name="password"
                type="password"
                autoComplete="new-password"
                required
                minLength={8}
                className="fw-input"
              />
              <p className="text-xs">At least 8 characters. Stored as a scrypt hash.</p>
            </div>
            {registerState.error ? (
              <p role="alert" className="fw-alert">
                {registerState.error}
              </p>
            ) : null}
            <button type="submit" className="fw-btn-primary w-full" disabled={registerPending}>
              {registerPending ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : null}
              {registerPending ? "Creating account" : "Create account"}
            </button>
          </form>
        </>
      )}
    </div>
  );
}
