"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Dumbbell, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/form";
import { logStepsAction, startWorkoutAction } from "@/app/actions/workout";

export function StartWorkoutButton({
  workoutDayId,
  label = "Start workout",
  variant = "primary",
  size = "lg",
  className,
  icon = true,
}: {
  workoutDayId: string;
  label?: string;
  variant?: "primary" | "secondary" | "outline" | "ghost";
  size?: "sm" | "md" | "lg";
  className?: string;
  icon?: boolean;
}) {
  const router = useRouter();
  const [pending, startTransition] = React.useTransition();

  return (
    <Button
      variant={variant}
      size={size}
      className={className}
      disabled={pending}
      onClick={() =>
        startTransition(async () => {
          try {
            const formData = new FormData();
            formData.set("workoutDayId", workoutDayId);
            const result = await startWorkoutAction(formData);
            if (result && !result.ok) toast.error(result.error ?? "Could not start the workout.");
            else router.refresh();
          } catch {
            // Server redirect navigates the client; no error handling needed.
          }
        })
      }
    >
      {pending ? <Loader2 className="size-4 animate-spin" /> : icon ? <Dumbbell className="size-4" /> : null}
      {pending ? "Opening…" : label}
    </Button>
  );
}

export function StepsForm({ currentSteps }: { currentSteps: number }) {
  const router = useRouter();
  const [pending, startTransition] = React.useTransition();

  return (
    <form
      className="flex gap-2"
      onSubmit={(event) => {
        event.preventDefault();
        const formData = new FormData(event.currentTarget);
        startTransition(async () => {
          const result = await logStepsAction(formData);
          if (!result.ok) {
            toast.error(result.error ?? "Could not save steps.");
            return;
          }
          toast.success("Step count saved.");
          router.refresh();
        });
      }}
    >
      <Input
        name="steps"
        type="number"
        min={0}
        max={60000}
        step={100}
        placeholder={`Today's steps (${currentSteps})`}
        className="h-9 text-xs"
        aria-label="Today's step count"
        required
      />
      <Button type="submit" size="sm" variant="secondary" disabled={pending}>
        {pending ? <Loader2 className="size-3.5 animate-spin" /> : null} Save
      </Button>
    </form>
  );
}
