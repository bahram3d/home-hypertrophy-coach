"use client";

import * as React from "react";
import { Loader2, ShieldAlert, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { Badge, SectionHeading } from "@/components/ui/display";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { generateAiBriefAction } from "@/app/actions/ai";

export function AiBriefCard({ configured }: { configured: boolean }) {
  const [text, setText] = React.useState<string | null>(null);
  const [pending, startTransition] = React.useTransition();

  function generate() {
    startTransition(async () => {
      const result = await generateAiBriefAction();
      if (!result.ok) {
        toast.error(result.error ?? "The brief could not be generated.");
        return;
      }
      setText(result.text ?? null);
    });
  }

  return (
    <Card>
      <CardHeader className="flex-row items-start justify-between gap-3">
        <SectionHeading
          title="AI daily brief"
          description="A short summary of your logged data. The model reads your numbers and writes the words."
        />
        <Badge tone="accent">
          <Sparkles className="size-3" /> AI
        </Badge>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        {text ? (
          <p className="rounded-md border border-line bg-elevated p-3 text-sm leading-relaxed text-foreground">
            {text}
          </p>
        ) : (
          <p className="text-xs leading-relaxed text-muted">
            {configured
              ? "Generate a brief to see three sentences about this week, written by the free Gemini model."
              : "AI is off. Add GOOGLE_GENERATIVE_AI_API_KEY to switch it on. The rule-based notes above keep working without it."}
          </p>
        )}

        <div className="flex flex-wrap items-center gap-2">
          <Button variant="secondary" size="sm" onClick={generate} disabled={pending || !configured}>
            {pending ? <Loader2 className="size-3.5 animate-spin" /> : <Sparkles className="size-3.5" />}
            {pending ? "Writing…" : text ? "Generate again" : "Generate brief"}
          </Button>
          {text ? (
            <Button variant="ghost" size="sm" onClick={() => setText(null)}>
              Clear
            </Button>
          ) : null}
        </div>

        <p className="flex items-start gap-1.5 text-[11px] leading-relaxed text-muted-2">
          <ShieldAlert className="mt-0.5 size-3 shrink-0" />
          AI text, not medical advice. The model cannot change your medical gate or your plan.
        </p>
      </CardContent>
    </Card>
  );
}
