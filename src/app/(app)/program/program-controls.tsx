"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { Loader2, RotateCcw } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Field, Input } from "@/components/ui/form";
import { resetProgramAction, updateProgramStartDateAction } from "@/app/actions/program";

export function ResetProgramButton({ label }: { label: string }) {
  const [open, setOpen] = React.useState(false);
  const [pending, startTransition] = useTransition();

  return (
    <>
      <Button variant="secondary" onClick={() => setOpen(true)}>
        <RotateCcw className="size-4" /> {label}
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Reset the 12-week program?</DialogTitle>
            <DialogDescription>
              This rebuilds the three-phase template, keeps your logged sessions and starts a new week 1 from today.
              Any manual edits to the current template are replaced.
            </DialogDescription>
          </DialogHeader>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setOpen(false)} disabled={pending}>
              Cancel
            </Button>
            <Button
              onClick={() =>
                startTransition(async () => {
                  try {
                    await resetProgramAction();
                    toast.success("Program rebuilt from the template.");
                  } catch {
                    // Redirect from the server action handles navigation.
                  }
                })
              }
              disabled={pending}
            >
              {pending ? <Loader2 className="size-4 animate-spin" /> : null} Reset program
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}

export function StartDateForm({ defaultDate, currentWeek }: { defaultDate: string; currentWeek: number }) {
  const router = useRouter();
  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  return (
    <form
      className="flex flex-col gap-2"
      onSubmit={async (event) => {
        event.preventDefault();
        setSaving(true);
        setError(null);
        const formData = new FormData(event.currentTarget);
        const result = await updateProgramStartDateAction(formData);
        setSaving(false);
        if (!result.ok) {
          setError(result.error ?? "Could not update the date.");
          return;
        }
        toast.success("Program start date updated.");
        router.refresh();
      }}
    >
      <Field label="Program start date" htmlFor="program-start" hint={`Currently in week ${currentWeek} of 12.`}>
        <Input id="program-start" name="startDate" type="date" defaultValue={defaultDate} required />
      </Field>
      {error ? <p className="text-xs text-bad">{error}</p> : null}
      <Button type="submit" variant="secondary" size="sm" disabled={saving}>
        {saving ? <Loader2 className="size-3.5 animate-spin" /> : null} Update start date
      </Button>
    </form>
  );
}
