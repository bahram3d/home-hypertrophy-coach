"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowRight, Lock, ShieldAlert } from "lucide-react";
import { ANATOMY_MUSCLES, MuscleAnatomy } from "@/components/muscle-anatomy";
import { Badge, EmptyState } from "@/components/ui/display";
import { EQUIPMENT_TAGS } from "@/lib/constants";
import { cn } from "@/lib/utils";

export type AnatomyExercise = {
  id: string;
  slug: string;
  name: string;
  category: string;
  difficulty: string;
  equipment: string[];
  access: "cleared" | "caution" | "restricted" | "blocked";
  accessReason: string | null;
  muscles: string[];
  available: boolean;
  lastTrainedAt: string | null;
  bestReps: number;
  bestWeightKg: number;
  loggedSessions: number;
};

function recoveryLabel(lastTrainedAt: string | null): { label: string; tone: "good" | "warn" | "neutral" } {
  if (!lastTrainedAt) return { label: "No logged work", tone: "neutral" };
  const days = Math.floor((Date.now() - new Date(lastTrainedAt).getTime()) / 86_400_000);
  if (days <= 1) return { label: "Trained yesterday or today", tone: "warn" };
  if (days <= 4) return { label: `${days} days since last work`, tone: "good" };
  return { label: `${days} days since last work`, tone: "neutral" };
}

export function AnatomyExplorer({ items }: { items: AnatomyExercise[] }) {
  const [selected, setSelected] = React.useState<string | null>(null);
  const [availableOnly, setAvailableOnly] = React.useState(false);

  // The map shows library coverage with your equipment. Medical access is
  // reported in the detail panel, not hidden in the figure.
  const counts = React.useMemo(() => {
    const map: Record<string, number> = {};
    for (const muscle of ANATOMY_MUSCLES) {
      map[muscle.key] = items.filter((item) => item.muscles.includes(muscle.key) && item.available).length;
    }
    return map;
  }, [items]);

  const selectedMeta = ANATOMY_MUSCLES.find((muscle) => muscle.key === selected) ?? null;
  const matches = selected
    ? items
        .filter((item) => item.muscles.includes(selected))
        .filter((item) => (availableOnly ? item.available : true))
        .sort((a, b) => {
          if (a.access === "blocked" && b.access !== "blocked") return 1;
          if (b.access === "blocked" && a.access !== "blocked") return -1;
          return a.name.localeCompare(b.name);
        })
    : [];

  const usable = matches.filter((item) => item.access !== "blocked");
  const held = matches.filter((item) => item.access === "blocked");

  return (
    <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_400px]">
      <section className="panel p-4 sm:p-5" aria-label="Interactive muscle map">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-bold">Front and back</h2>
            <p className="text-xs text-muted">Select a group to filter the library.</p>
          </div>
          <label className="flex min-h-10 items-center gap-2 border border-line bg-elevated px-2.5 text-xs text-muted">
            <input
              type="checkbox"
              checked={availableOnly}
              onChange={(event) => setAvailableOnly(event.target.checked)}
              className="size-4 accent-[var(--accent)]"
            />
            Only what my equipment covers
          </label>
        </div>
        <MuscleAnatomy selected={selected} onSelect={setSelected} counts={counts} />
        <p className="mt-3 text-[11px] leading-relaxed text-muted-2">
          Schematic map drawn for this app. It is not medical anatomy and it does not diagnose an injury.
        </p>
      </section>

      <aside className="flex min-w-0 flex-col gap-4">
        <div className="panel p-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="text-xl font-bold">{selectedMeta ? selectedMeta.label : "Choose a muscle"}</h2>
            </div>
            {selected ? (
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="text-[11px] text-muted underline-offset-2 hover:text-accent hover:underline"
              >
                Clear
              </button>
            ) : null}
          </div>
          {selectedMeta ? (
            <p className="mt-2 text-xs leading-relaxed text-muted">
              {usable.length} movement{usable.length === 1 ? "" : "s"} you can start now
              {held.length ? `, ${held.length} held by the medical gate` : ""}.
              {availableOnly ? " Filtered to your equipment." : ""}
            </p>
          ) : (
            <p className="mt-2 text-xs leading-relaxed text-muted">
              Pick chest, a deltoid head, an arm, the trunk or a leg. The panel lists exercises, equipment
              availability, logged history and recovery time.
            </p>
          )}
        </div>

        {selectedMeta ? (
          matches.length === 0 ? (
            <EmptyState
              title="No movements recorded"
              description="No library movement targets this group with the current filter. Clear the equipment filter or add equipment."
            />
          ) : (
            <>
              {usable.length > 0 ? (
                <ExerciseList title="Available to you" items={usable} tone="accent" />
              ) : null}
              {held.length > 0 ? (
                <ExerciseList title="Blocked by medical clearance" items={held} tone="warn" locked />
              ) : null}
            </>
          )
        ) : (
          <div className="panel p-4">
            <p className="text-xs font-semibold text-foreground">Coverage in this library</p>
            <ul className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1 text-[11px] text-muted">
              {ANATOMY_MUSCLES.map((muscle) => (
                <li key={muscle.key} className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => setSelected(muscle.key)}
                    className="truncate text-left text-muted hover:text-accent"
                  >
                    {muscle.label}
                  </button>
                  <span className="numeric text-muted-2">{counts[muscle.key]}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </aside>
    </div>
  );
}

function ExerciseList({
  title,
  items,
  tone,
  locked = false,
}: {
  title: string;
  items: AnatomyExercise[];
  tone: "accent" | "warn";
  locked?: boolean;
}) {
  return (
    <div className="panel">
      <div className="flex items-center justify-between border-b border-line px-4 py-2.5">
        <p className="text-xs font-semibold text-foreground">{title}</p>
        <Badge tone={tone === "warn" ? "warn" : "accent"}>{items.length}</Badge>
      </div>
      <ul className="divide-y divide-line">
        {items.map((item) => {
          const recovery = recoveryLabel(item.lastTrainedAt);
          return (
            <li key={item.id}>
              <Link href={`/exercises/${item.slug}`} className="group flex flex-col gap-1 px-4 py-3 hover:bg-surface-2/50">
                <div className="flex items-start justify-between gap-2">
                  <span className="text-sm font-medium text-foreground group-hover:text-accent">{item.name}</span>
                  <ArrowRight className="mt-0.5 size-3.5 shrink-0 text-muted-2 group-hover:text-accent" />
                </div>
                <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-muted-2">
                  <span>{item.category}</span>
                  {item.equipment.length ? (
                    <span>
                      {item.equipment.map((tag) => EQUIPMENT_TAGS[tag] ?? tag).join(", ")}
                    </span>
                  ) : null}
                  {!item.available ? (
                    <span className="inline-flex items-center gap-1 text-warn">
                      <ShieldAlert className="size-2.5" /> Needs equipment
                    </span>
                  ) : null}
                </div>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px]">
                  <span
                    className={cn(
                      recovery.tone === "good" ? "text-good" : recovery.tone === "warn" ? "text-warn" : "text-muted-2",
                    )}
                  >
                    {recovery.label}
                  </span>
                  {item.loggedSessions > 0 ? (
                    <span className="text-muted">
                      Best {item.bestReps > 0 ? `${item.bestReps} reps` : `${item.bestWeightKg} kg`} over{" "}
                      {item.loggedSessions} session{item.loggedSessions === 1 ? "" : "s"}
                    </span>
                  ) : (
                    <span className="text-muted-2">No performance logged</span>
                  )}
                </div>
                {locked && item.accessReason ? (
                  <p className="flex items-start gap-1 text-[11px] leading-relaxed text-warn">
                    <Lock className="mt-0.5 size-2.5 shrink-0" /> {item.accessReason}
                  </p>
                ) : null}
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
