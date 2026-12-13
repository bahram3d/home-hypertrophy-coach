"use client";

import * as React from "react";
import Link from "next/link";
import { Lock, Search, Star, X } from "lucide-react";
import { Badge, EmptyState } from "@/components/ui/display";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/form";
import { ExerciseThumb } from "@/components/exercise-visuals";
import { toggleFavoriteAction } from "@/app/actions/exercises";
import { EQUIPMENT_TAGS, EXERCISE_CATEGORIES, DIFFICULTIES } from "@/lib/constants";
import { CALISTHENICS_BANDS, CALISTHENICS_BAND_LABELS } from "@/content/calisthenics-types";
import { cn } from "@/lib/utils";

type Item = {
  id: string;
  slug: string;
  name: string;
  category: string;
  primary: string[];
  secondary: string[];
  equipment: string[];
  difficulty: string;
  pattern: string;
  band?: string | null;
  isFavorite: boolean;
  access: string;
};

export function ExerciseLibrary({ exercises }: { exercises: Item[] }) {
  const [query, setQuery] = React.useState("");
  const [category, setCategory] = React.useState<string>("all");
  const [equipment, setEquipment] = React.useState("all");
  const [difficulty, setDifficulty] = React.useState("all");
  const [band, setBand] = React.useState("all");
  const [favoritesOnly, setFavoritesOnly] = React.useState(false);
  const [favorites, setFavorites] = React.useState<Record<string, boolean>>(
    Object.fromEntries(exercises.map((e) => [e.id, e.isFavorite])),
  );
  const [pending, startTransition] = React.useTransition();

  const filtered = exercises.filter((exercise) => {
    if (favoritesOnly && !favorites[exercise.id]) return false;
    if (category !== "all" && exercise.category !== category) return false;
    if (difficulty !== "all" && exercise.difficulty !== difficulty) return false;
    if (band === "strength" && exercise.band) return false;
    if (band !== "all" && band !== "strength" && exercise.band !== band) return false;
    if (equipment !== "all" && !exercise.equipment.includes(equipment)) return false;
    if (query.trim()) {
      const q = query.trim().toLowerCase();
      const haystack = [exercise.name, exercise.category, ...exercise.primary, ...exercise.secondary, ...exercise.equipment]
        .join(" ")
        .toLowerCase();
      if (!haystack.includes(q)) return false;
    }
    return true;
  });

  function toggleFavorite(id: string) {
    setFavorites((prev) => ({ ...prev, [id]: !prev[id] }));
    startTransition(async () => {
      const result = await toggleFavoriteAction(id);
      if (!result.ok) setFavorites((prev) => ({ ...prev, [id]: !prev[id] }));
    });
  }

  const activeFilters = [
    category !== "all",
    equipment !== "all",
    difficulty !== "all",
    band !== "all",
    favoritesOnly,
    query.trim() !== "",
  ].filter(Boolean).length;

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-3 rounded-card border border-line bg-surface p-4">
        <div className="flex flex-col gap-2 sm:flex-row">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-2" aria-hidden="true" />
            <Input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search movements, muscles or equipment"
              aria-label="Search exercises"
              className="pl-9"
            />
          </div>
          <Select aria-label="Filter by difficulty" value={difficulty} onChange={(event) => setDifficulty(event.target.value)} className="sm:w-44">
            <option value="all">All difficulties</option>
            {DIFFICULTIES.map((value) => (
              <option key={value} value={value}>
                {value[0].toUpperCase() + value.slice(1)}
              </option>
            ))}
          </Select>
          <Select aria-label="Filter by training type" value={band} onChange={(event) => setBand(event.target.value)} className="sm:w-44">
            <option value="all">All training types</option>
            {CALISTHENICS_BANDS.map((value) => (
              <option key={value} value={value}>
                {CALISTHENICS_BAND_LABELS[value]}
              </option>
            ))}
            <option value="strength">Strength only</option>
          </Select>
          <Select aria-label="Filter by equipment" value={equipment} onChange={(event) => setEquipment(event.target.value)} className="sm:w-44">
            <option value="all">All equipment</option>
            {Object.entries(EQUIPMENT_TAGS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </Select>
          <Button
            variant={favoritesOnly ? "primary" : "secondary"}
            onClick={() => setFavoritesOnly((value) => !value)}
            aria-pressed={favoritesOnly}
          >
            <Star className={cn("size-4", favoritesOnly && "fill-current")} /> Favorites
          </Button>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setCategory("all")}
            aria-pressed={category === "all"}
            className={cn(
              "rounded-full border px-3 py-1.5 text-[11px] font-medium transition-colors",
              category === "all" ? "border-accent bg-accent-soft text-accent" : "border-line text-muted hover:text-foreground",
            )}
          >
            All ({exercises.length})
          </button>
          {EXERCISE_CATEGORIES.map((item) => {
            const count = exercises.filter((e) => e.category === item).length;
            return (
              <button
                key={item}
                type="button"
                onClick={() => setCategory(category === item ? "all" : item)}
                aria-pressed={category === item}
                className={cn(
                  "rounded-full border px-3 py-1.5 text-[11px] font-medium transition-colors",
                  category === item
                    ? "border-accent bg-accent-soft text-accent"
                    : "border-line text-muted hover:text-foreground",
                )}
              >
                {item} ({count})
              </button>
            );
          })}
        </div>
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs text-muted">
            {filtered.length} movement{filtered.length === 1 ? "" : "s"}
            {pending ? " · saving…" : ""}
          </p>
          {activeFilters > 0 ? (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setQuery("");
                setCategory("all");
                setEquipment("all");
                setDifficulty("all");
                setBand("all");
                setFavoritesOnly(false);
              }}
            >
              <X className="size-3.5" /> Clear filters
            </Button>
          ) : null}
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={<Search className="size-5" />}
          title="No movements match those filters"
          description="Try a broader search, clear the category, or switch off the favorites filter."
        />
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {filtered.map((exercise) => {
            const favorite = favorites[exercise.id];
            return (
              <li key={exercise.id} className="group relative flex flex-col overflow-hidden rounded-card border border-line bg-surface transition-colors hover:border-line-strong">
                <div className="relative">
                  <ExerciseThumb pattern={exercise.pattern} className="rounded-none border-0 border-b border-line bg-elevated" />
                  <button
                    type="button"
                    aria-label={favorite ? `Remove ${exercise.name} from favorites` : `Add ${exercise.name} to favorites`}
                    aria-pressed={favorite}
                    onClick={() => toggleFavorite(exercise.id)}
                    className="absolute right-2 top-2 z-20 grid size-9 place-items-center rounded-full border border-line bg-background text-muted transition-colors hover:text-accent"
                  >
                    <Star className={cn("size-4", favorite && "fill-accent text-accent")} />
                  </button>
                  {exercise.access === "blocked" ? (
                    <span className="absolute left-2 top-2 z-10 inline-flex items-center gap-1 rounded-full border border-warn/40 bg-background px-2 py-1 text-[11px] font-semibold text-warn">
                      <Lock className="size-2.5" /> Locked
                    </span>
                  ) : null}
                </div>
                <div className="flex flex-1 flex-col gap-2 p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-semibold text-foreground-strong">
                        <Link href={`/exercises/${exercise.slug}`} className="after:absolute after:inset-0 after:z-0 hover:text-accent">
                          {exercise.name}
                        </Link>
                      </h3>
                      <p className="mt-0.5 text-[11px] text-muted-2">{exercise.category}</p>
                    </div>
                    <Badge tone={exercise.difficulty === "advanced" ? "warn" : exercise.difficulty === "moderate" ? "data" : "neutral"}>
                      {exercise.difficulty}
                    </Badge>
                  </div>
                  <p className="line-clamp-1 text-xs text-muted">{exercise.primary.join(" · ")}</p>
                  <div className="mt-auto flex flex-wrap gap-1 pt-1">
                    {exercise.equipment.slice(0, 3).map((tag) => (
                      <span key={tag} className="rounded border border-line bg-elevated px-1.5 py-0.5 text-[10px] text-muted">
                        {EQUIPMENT_TAGS[tag] ?? tag}
                      </span>
                    ))}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
