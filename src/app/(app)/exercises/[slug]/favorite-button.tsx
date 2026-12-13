"use client";

import * as React from "react";
import { Star } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toggleFavoriteAction } from "@/app/actions/exercises";
import { cn } from "@/lib/utils";

export function FavoriteButton({ exerciseId, initial }: { exerciseId: string; initial: boolean }) {
  const [favorite, setFavorite] = React.useState(initial);
  const [pending, startTransition] = React.useTransition();

  return (
    <Button
      variant="secondary"
      aria-pressed={favorite}
      disabled={pending}
      onClick={() => {
        const next = !favorite;
        setFavorite(next);
        startTransition(async () => {
          const result = await toggleFavoriteAction(exerciseId);
          if (!result.ok) setFavorite(!next);
        });
      }}
    >
      <Star className={cn("size-4", favorite && "fill-accent text-accent")} />
      {favorite ? "Saved" : "Save exercise"}
    </Button>
  );
}
