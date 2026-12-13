import * as React from "react";
import { AlertTriangle, Info, ShieldAlert, CheckCircle2 } from "lucide-react";
import { cn } from "@/lib/utils";

const tones = {
  neutral: { cls: "border-line-strong bg-surface text-foreground", Icon: Info },
  info: { cls: "border-line-strong border-l-4 border-l-data bg-surface text-foreground", Icon: Info },
  good: { cls: "border-line-strong border-l-4 border-l-good bg-surface text-foreground", Icon: CheckCircle2 },
  warn: { cls: "border-line-strong border-l-4 border-l-warn bg-surface text-foreground", Icon: AlertTriangle },
  bad: { cls: "border-line-strong border-l-4 border-l-bad bg-surface text-foreground", Icon: AlertTriangle },
  medical: { cls: "border-line-strong border-l-4 border-l-accent bg-surface text-foreground", Icon: ShieldAlert },
} as const;

export type AlertTone = keyof typeof tones;

export function Alert({
  tone = "neutral",
  children,
  className,
  title,
  icon = true,
}: {
  tone?: AlertTone;
  children?: React.ReactNode;
  className?: string;
  title?: string;
  icon?: boolean;
}) {
  const { cls, Icon } = tones[tone];
  return (
    <div role="note" className={cn("flex gap-3 rounded-md border p-3.5 text-sm", cls, className)}>
      {icon ? <Icon className="mt-0.5 size-4 shrink-0 text-current opacity-80" aria-hidden="true" /> : null}
      <div className="flex min-w-0 flex-col gap-1">
        {title ? <p className="text-sm font-semibold">{title}</p> : null}
        {children}
      </div>
    </div>
  );
}

export function AlertDescription({ children, className }: { children: React.ReactNode; className?: string }) {
  return <div className={cn("text-xs leading-relaxed text-muted", className)}>{children}</div>;
}
