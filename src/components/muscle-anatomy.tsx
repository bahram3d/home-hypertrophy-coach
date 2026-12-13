"use client";

import * as React from "react";

/**
 * Interactive front/back muscle map.
 *
 * The figures are deliberately schematic blocks, not anatomical photography or
 * generated anatomy. Every muscle group is a real control: it can be clicked,
 * tabbed to, and toggled with Enter or Space. Colours come only from the app's
 * theme tokens so the map follows the night pour and the cast pour.
 */

export type AnatomyMuscle = {
  key: string;
  label: string;
  view: "front" | "back";
};

export const ANATOMY_MUSCLES: AnatomyMuscle[] = [
  { key: "chest", label: "Chest", view: "front" },
  { key: "front-deltoids", label: "Front deltoids", view: "front" },
  { key: "side-deltoids", label: "Side deltoids", view: "front" },
  { key: "biceps", label: "Biceps", view: "front" },
  { key: "forearms", label: "Forearms", view: "front" },
  { key: "abdominals", label: "Abdominals", view: "front" },
  { key: "obliques", label: "Obliques", view: "front" },
  { key: "quadriceps", label: "Quadriceps", view: "front" },
  { key: "rear-deltoids", label: "Rear deltoids", view: "back" },
  { key: "triceps", label: "Triceps", view: "back" },
  { key: "upper-back", label: "Upper back", view: "back" },
  { key: "lats", label: "Lats", view: "back" },
  { key: "traps", label: "Traps", view: "back" },
  { key: "hamstrings", label: "Hamstrings", view: "back" },
  { key: "glutes", label: "Glutes", view: "back" },
  { key: "calves", label: "Calves", view: "back" },
];

type ShapeState = {
  fill: string;
  stroke: string;
  strokeWidth: number;
};

type MuscleShapeProps = {
  muscleKey: string;
  label: string;
  count: number;
  selected: string | null;
  focused: boolean;
  onSelect: (key: string | null) => void;
  children: (state: ShapeState) => React.ReactNode;
};

function MuscleShape({ muscleKey, label, count, selected, focused, onSelect, children }: MuscleShapeProps) {
  const isSelected = selected === muscleKey;
  const activate = () => onSelect(isSelected ? null : muscleKey);
  const state: ShapeState = {
    fill: isSelected ? "var(--accent)" : count > 0 ? "var(--accent-soft)" : "var(--surface-3)",
    stroke: isSelected || focused ? "var(--accent)" : "var(--line-strong)",
    strokeWidth: isSelected || focused ? 2 : 1,
  };
  return (
    <g
      role="button"
      tabIndex={0}
      aria-label={`${label}, ${count === 0 ? "no exercises yet" : `${count} exercise${count === 1 ? "" : "s"}`}`}
      aria-pressed={isSelected}
      data-muscle={muscleKey}
      onClick={activate}
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          activate();
        }
      }}
      className={
        count === 0
          ? "cursor-pointer opacity-40 transition-opacity duration-150 hover:opacity-75"
          : "cursor-pointer transition-opacity duration-150 hover:opacity-85"
      }
    >
      {children(state)}
    </g>
  );
}

function FigureFrame({ view }: { view: "front" | "back" }) {
  return (
    <>
      <defs>
        <pattern id={`anatomy-grid-${view}`} width="20" height="20" patternUnits="userSpaceOnUse">
          <path d="M20 0 L0 0 0 20" fill="none" stroke="var(--grid-line)" strokeWidth="1" />
        </pattern>
      </defs>
      <rect x="0" y="0" width="200" height="340" fill={`url(#anatomy-grid-${view})`} aria-hidden="true" />
      <g fill="var(--surface-2)" stroke="var(--line-strong)" strokeWidth="1" strokeLinejoin="round">
        <circle cx="100" cy="32" r="17" />
        <rect x="93" y="48" width="14" height="14" />
        <path d="M72 64 Q100 58 128 64 L124 108 L120 148 L116 176 L84 176 L80 148 L76 108 Z" />
        <path d="M72 66 L58 72 L46 124 L40 176 L52 180 L60 132 L70 104 Z" />
        <path d="M128 66 L142 72 L154 124 L160 176 L148 180 L140 132 L130 104 Z" />
        <path d="M84 174 L80 242 L78 314 L92 316 L96 244 L98 176 Z" />
        <path d="M116 174 L120 242 L122 314 L108 316 L104 244 L102 176 Z" />
      </g>
    </>
  );
}

export function MuscleAnatomy({
  selected,
  onSelect,
  counts,
}: {
  selected: string | null;
  onSelect: (key: string | null) => void;
  counts: Record<string, number>;
}) {
  const [showFlash, setShowFlash] = React.useState(false);
  const selectedMuscle = ANATOMY_MUSCLES.find((muscle) => muscle.key === selected) ?? null;
  const countFor = (key: string) => counts?.[key] ?? 0;

  React.useEffect(() => {
    if (!selected) return;
    setShowFlash(true);
    const timer = window.setTimeout(() => setShowFlash(false), 240);
    return () => window.clearTimeout(timer);
  }, [selected]);

  const shared = (key: string) => ({
    muscleKey: key,
    label: ANATOMY_MUSCLES.find((muscle) => muscle.key === key)?.label ?? key,
    count: countFor(key),
    selected,
    focused: false,
    onSelect,
  });

  return (
    <div className="flex flex-col gap-5">
      <div className="grid gap-3 sm:grid-cols-2">
        {(["front", "back"] as const).map((view) => (
          <figure
            key={view}
            className="overflow-hidden rounded-card border border-line bg-elevated"
          >
            <figcaption className="flex items-center justify-between border-b border-line px-3 py-2">
              <span className="text-[11px] font-medium text-muted">{view === "front" ? "Front" : "Back"}</span>
              <span className="text-[11px] text-muted-2">
                {view === "front" ? "8 groups" : "8 groups"}
              </span>
            </figcaption>
            <svg
              viewBox="0 0 200 340"
              role="group"
              aria-label={`${view === "front" ? "Front" : "Back"} schematic muscle map`}
              className="h-auto w-full"
            >
              <title>{view === "front" ? "Front view muscle map" : "Back view muscle map"}</title>
              <FigureFrame view={view} />

              {view === "front" ? (
                <>
                  <MuscleShape {...shared("chest")}>
                    {(s) => (
                      <>
                        <path
                          d="M80 70 Q90 64 99 68 L99 94 Q88 98 82 90 Z"
                          fill={s.fill}
                          stroke={s.stroke}
                          strokeWidth={s.strokeWidth}
                        />
                        <path
                          d="M120 70 Q110 64 101 68 L101 94 Q112 98 118 90 Z"
                          fill={s.fill}
                          stroke={s.stroke}
                          strokeWidth={s.strokeWidth}
                        />
                      </>
                    )}
                  </MuscleShape>

                  <MuscleShape {...shared("front-deltoids")}>
                    {(s) => (
                      <>
                        <circle cx="71" cy="68" r="8" fill={s.fill} stroke={s.stroke} strokeWidth={s.strokeWidth} />
                        <circle cx="129" cy="68" r="8" fill={s.fill} stroke={s.stroke} strokeWidth={s.strokeWidth} />
                      </>
                    )}
                  </MuscleShape>

                  <MuscleShape {...shared("side-deltoids")}>
                    {(s) => (
                      <>
                        <ellipse cx="59" cy="82" rx="4.5" ry="9" fill={s.fill} stroke={s.stroke} strokeWidth={s.strokeWidth} />
                        <ellipse cx="141" cy="82" rx="4.5" ry="9" fill={s.fill} stroke={s.stroke} strokeWidth={s.strokeWidth} />
                      </>
                    )}
                  </MuscleShape>

                  <MuscleShape {...shared("biceps")}>
                    {(s) => (
                      <>
                        <ellipse cx="54" cy="106" rx="6" ry="14" fill={s.fill} stroke={s.stroke} strokeWidth={s.strokeWidth} />
                        <ellipse cx="146" cy="106" rx="6" ry="14" fill={s.fill} stroke={s.stroke} strokeWidth={s.strokeWidth} />
                      </>
                    )}
                  </MuscleShape>

                  <MuscleShape {...shared("forearms")}>
                    {(s) => (
                      <>
                        <ellipse cx="46" cy="152" rx="5" ry="16" fill={s.fill} stroke={s.stroke} strokeWidth={s.strokeWidth} />
                        <ellipse cx="154" cy="152" rx="5" ry="16" fill={s.fill} stroke={s.stroke} strokeWidth={s.strokeWidth} />
                      </>
                    )}
                  </MuscleShape>

                  <MuscleShape {...shared("abdominals")}>
                    {(s) => (
                      <g fill={s.fill} stroke={s.stroke} strokeWidth={s.strokeWidth}>
                        <rect x="90" y="98" width="20" height="48" />
                        <path d="M90 110 H110 M90 124 H110 M90 138 H110" fill="none" strokeWidth={Math.max(1, s.strokeWidth - 0.5)} opacity="0.6" />
                      </g>
                    )}
                  </MuscleShape>

                  <MuscleShape {...shared("obliques")}>
                    {(s) => (
                      <>
                        <rect x="78" y="102" width="10" height="44" fill={s.fill} stroke={s.stroke} strokeWidth={s.strokeWidth} />
                        <rect x="112" y="102" width="10" height="44" fill={s.fill} stroke={s.stroke} strokeWidth={s.strokeWidth} />
                      </>
                    )}
                  </MuscleShape>

                  <MuscleShape {...shared("quadriceps")}>
                    {(s) => (
                      <>
                        <ellipse cx="87" cy="206" rx="8" ry="30" fill={s.fill} stroke={s.stroke} strokeWidth={s.strokeWidth} />
                        <ellipse cx="113" cy="206" rx="8" ry="30" fill={s.fill} stroke={s.stroke} strokeWidth={s.strokeWidth} />
                      </>
                    )}
                  </MuscleShape>
                </>
              ) : (
                <>
                  <MuscleShape {...shared("traps")}>
                    {(s) => (
                      <path
                        d="M84 62 Q100 54 116 62 L110 80 L100 96 L90 80 Z"
                        fill={s.fill}
                        stroke={s.stroke}
                        strokeWidth={s.strokeWidth}
                      />
                    )}
                  </MuscleShape>

                  <MuscleShape {...shared("rear-deltoids")}>
                    {(s) => (
                      <>
                        <circle cx="71" cy="68" r="8" fill={s.fill} stroke={s.stroke} strokeWidth={s.strokeWidth} />
                        <circle cx="129" cy="68" r="8" fill={s.fill} stroke={s.stroke} strokeWidth={s.strokeWidth} />
                      </>
                    )}
                  </MuscleShape>

                  <MuscleShape {...shared("upper-back")}>
                    {(s) => (
                      <rect x="92" y="94" width="16" height="22" fill={s.fill} stroke={s.stroke} strokeWidth={s.strokeWidth} />
                    )}
                  </MuscleShape>

                  <MuscleShape {...shared("lats")}>
                    {(s) => (
                      <>
                        <path d="M84 84 Q76 98 78 120 L86 144 L94 122 L94 92 Z" fill={s.fill} stroke={s.stroke} strokeWidth={s.strokeWidth} />
                        <path d="M116 84 Q124 98 122 120 L114 144 L106 122 L106 92 Z" fill={s.fill} stroke={s.stroke} strokeWidth={s.strokeWidth} />
                      </>
                    )}
                  </MuscleShape>

                  <MuscleShape {...shared("triceps")}>
                    {(s) => (
                      <>
                        <ellipse cx="54" cy="108" rx="6" ry="15" fill={s.fill} stroke={s.stroke} strokeWidth={s.strokeWidth} />
                        <ellipse cx="146" cy="108" rx="6" ry="15" fill={s.fill} stroke={s.stroke} strokeWidth={s.strokeWidth} />
                      </>
                    )}
                  </MuscleShape>

                  <MuscleShape {...shared("glutes")}>
                    {(s) => (
                      <>
                        <ellipse cx="90" cy="172" rx="10" ry="11" fill={s.fill} stroke={s.stroke} strokeWidth={s.strokeWidth} />
                        <ellipse cx="110" cy="172" rx="10" ry="11" fill={s.fill} stroke={s.stroke} strokeWidth={s.strokeWidth} />
                      </>
                    )}
                  </MuscleShape>

                  <MuscleShape {...shared("hamstrings")}>
                    {(s) => (
                      <>
                        <ellipse cx="87" cy="214" rx="8" ry="30" fill={s.fill} stroke={s.stroke} strokeWidth={s.strokeWidth} />
                        <ellipse cx="113" cy="214" rx="8" ry="30" fill={s.fill} stroke={s.stroke} strokeWidth={s.strokeWidth} />
                      </>
                    )}
                  </MuscleShape>

                  <MuscleShape {...shared("calves")}>
                    {(s) => (
                      <>
                        <ellipse cx="85" cy="284" rx="6.5" ry="17" fill={s.fill} stroke={s.stroke} strokeWidth={s.strokeWidth} />
                        <ellipse cx="115" cy="284" rx="6.5" ry="17" fill={s.fill} stroke={s.stroke} strokeWidth={s.strokeWidth} />
                      </>
                    )}
                  </MuscleShape>
                </>
              )}
            </svg>
          </figure>
        ))}
      </div>

      <div
        className="rounded-md border border-line bg-surface-2 px-3 py-2.5"
        role="status"
        aria-live="polite"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm font-medium text-foreground-strong">
            {selectedMuscle ? selectedMuscle.label : "Select a muscle group"}
          </p>
          {selectedMuscle ? (
            <button
              type="button"
              onClick={() => onSelect(null)}
              className="border border-line bg-elevated px-2.5 py-1 text-[11px] font-medium text-muted transition-colors hover:border-line-strong hover:text-foreground"
            >
              Clear selection
            </button>
          ) : null}
        </div>
        <p className="mt-1 text-xs leading-relaxed text-muted">
          {selectedMuscle
            ? countFor(selectedMuscle.key) === 0
              ? "No exercises recorded for this group yet."
              : `${countFor(selectedMuscle.key)} exercise${countFor(selectedMuscle.key) === 1 ? "" : "s"} target this group.`
            : "Tap a muscle, or use Tab and Enter, to see the movements that train it."}
        </p>
        <p className="mt-1 text-[11px] text-muted-2">
          {showFlash ? "Selection updated." : "Schematic map, not a medical anatomical chart."}
        </p>
      </div>

      <div>
        <p className="mb-2 text-[11px] font-medium text-muted-2">All muscle groups</p>
        <ul className="flex flex-wrap gap-1.5">
          {ANATOMY_MUSCLES.map((muscle) => {
            const active = selected === muscle.key;
            return (
              <li key={muscle.key}>
                <button
                  type="button"
                  aria-pressed={active}
                  onClick={() => onSelect(active ? null : muscle.key)}
                  className={
                    active
                      ? "border border-accent bg-accent-soft px-2.5 py-1 text-[11px] font-medium text-accent"
                      : "border border-line bg-surface-2 px-2.5 py-1 text-[11px] font-medium text-muted transition-colors hover:border-line-strong hover:text-foreground"
                  }
                >
                  {muscle.label}
                  <span className="ml-1.5 text-muted-2">{countFor(muscle.key)}</span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
