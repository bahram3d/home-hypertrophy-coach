import * as React from "react";
import { describe, expect, it, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ExerciseThumb, MuscleMap, MovementDiagram, muscleRegions, regionNames } from "@/components/exercise-visuals";
import { Button } from "@/components/ui/button";
import { Progress, Stat } from "@/components/ui/display";

vi.mock("next/link", () => ({
  default: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) =>
    React.createElement("a", { href, ...rest }, children),
}));

vi.mock("@/app/actions/exercises", () => ({
  toggleFavoriteAction: vi.fn(async () => ({ ok: true })),
}));

import { ExerciseLibrary } from "@/app/(app)/exercises/library";

const library = [
  {
    id: "e1",
    slug: "push-up",
    name: "Push-Up",
    category: "Chest",
    primary: ["Chest", "Triceps"],
    secondary: ["Front delts"],
    equipment: ["bodyweight"],
    difficulty: "beginner",
    pattern: "push-horizontal",
    isFavorite: false,
    access: "blocked",
  },
  {
    id: "e2",
    slug: "dumbbell-row",
    name: "One-Arm Dumbbell Row",
    category: "Back",
    primary: ["Lats"],
    secondary: ["Biceps"],
    equipment: ["dumbbells"],
    difficulty: "moderate",
    pattern: "pull-horizontal",
    isFavorite: true,
    access: "restricted",
  },
  {
    id: "e3",
    slug: "bodyweight-squat",
    name: "Bodyweight Squat",
    category: "Quadriceps",
    primary: ["Quadriceps"],
    secondary: ["Glutes"],
    equipment: ["bodyweight"],
    difficulty: "beginner",
    pattern: "squat",
    isFavorite: false,
    access: "cleared",
  },
];

describe("exercise visuals", () => {
  it("renders labelled start and working frames with the cue text", () => {
    render(<MovementDiagram pattern="push-horizontal" />);
    expect(screen.getByRole("img", { name: /start position/i })).toBeInTheDocument();
    expect(screen.getAllByRole("img", { name: /working position/i }).length).toBeGreaterThan(0);
    expect(screen.getByText("Lower the chest toward the floor, then press away.")).toBeInTheDocument();
    expect(screen.getByText(/original schematic illustration/i)).toBeInTheDocument();
  });

  it("renders a thumbnail for an unknown pattern without crashing", () => {
    const { container } = render(<ExerciseThumb pattern="not-a-real-pattern" />);
    expect(container.querySelector("svg")).toBeTruthy();
  });

  it("maps muscles to anatomical regions deterministically", () => {
    const regions = muscleRegions(["Chest", "Triceps"]);
    expect(regions.has("chest")).toBe(true);
    expect(regions.has("triceps")).toBe(true);
    expect(regions.has("quads")).toBe(false);
    expect(muscleRegions(["Lats", "Biceps"]).has("lats")).toBe(true);
    expect(regionNames(regions).length).toBeGreaterThan(0);
  });

  it("renders front and back muscle maps with described labels", () => {
    render(<MuscleMap primaryMuscles={["Lats", "Biceps"]} secondaryMuscles={["Forearms"]} />);
    expect(screen.getByRole("img", { name: /front muscle map/i })).toBeInTheDocument();
    expect(screen.getByRole("img", { name: /back muscle map/i })).toBeInTheDocument();
  });
});

describe("UI primitives", () => {
  it("renders a button and forwards clicks", async () => {
    const onClick = vi.fn();
    render(<Button onClick={onClick}>Log set</Button>);
    await userEvent.click(screen.getByRole("button", { name: "Log set" }));
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it("disables a pending button", async () => {
    const onClick = vi.fn();
    render(
      <Button disabled onClick={onClick}>
        Saving
      </Button>,
    );
    await userEvent.click(screen.getByRole("button", { name: "Saving" }));
    expect(onClick).not.toHaveBeenCalled();
  });

  it("exposes progress as a progressbar", () => {
    render(<Progress value={42} label="Weekly sets" />);
    const bar = screen.getByRole("progressbar");
    expect(bar).toHaveAttribute("aria-valuenow", "42");
  });

  it("labels a statistic", () => {
    render(<Stat label="Body weight" value="78.0" unit="kg" />);
    expect(screen.getByText("Body weight")).toBeInTheDocument();
    expect(screen.getByText(/78.0/)).toBeInTheDocument();
  });
});

describe("exercise library search and filtering", () => {
  it("lists every movement by default", () => {
    render(<ExerciseLibrary exercises={library} />);
    expect(screen.getByText("3 movements")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Push-Up" })).toBeInTheDocument();
  });

  it("filters by free-text search across muscles and equipment", async () => {
    render(<ExerciseLibrary exercises={library} />);
    const search = screen.getByLabelText("Search exercises");
    await userEvent.type(search, "lats");
    expect(screen.getByText("1 movement")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "One-Arm Dumbbell Row" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Push-Up" })).not.toBeInTheDocument();
  });

  it("filters by muscle category chip", async () => {
    render(<ExerciseLibrary exercises={library} />);
    await userEvent.click(screen.getByRole("button", { name: "Quadriceps (1)" }));
    expect(screen.getByRole("heading", { name: "Bodyweight Squat" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Push-Up" })).not.toBeInTheDocument();
  });

  it("filters by equipment", async () => {
    render(<ExerciseLibrary exercises={library} />);
    await userEvent.selectOptions(screen.getByLabelText("Filter by equipment"), "dumbbells");
    expect(screen.getByText("1 movement")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "One-Arm Dumbbell Row" })).toBeInTheDocument();
  });

  it("shows favourites only when toggled", async () => {
    render(<ExerciseLibrary exercises={library} />);
    await userEvent.click(screen.getByRole("button", { name: /^Favorites$/ }));
    expect(screen.getByText("1 movement")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "One-Arm Dumbbell Row" })).toBeInTheDocument();
  });

  it("shows an empty state and can clear filters", async () => {
    render(<ExerciseLibrary exercises={library} />);
    await userEvent.type(screen.getByLabelText("Search exercises"), "zzzz");
    expect(screen.getByText(/no movements match/i)).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: /clear filters/i }));
    expect(screen.getByText("3 movements")).toBeInTheDocument();
  });

  it("marks medically blocked movements in the grid", () => {
    render(<ExerciseLibrary exercises={library} />);
    const card = screen.getByRole("heading", { name: "Push-Up" }).closest("li")!;
    expect(within(card).getByText(/locked/i)).toBeInTheDocument();
  });

  it("toggles a favourite optimistically", async () => {
    render(<ExerciseLibrary exercises={library} />);
    const button = screen.getByRole("button", { name: /add push-up to favorites/i });
    await userEvent.click(button);
    expect(screen.getByRole("button", { name: /remove push-up from favorites/i })).toBeInTheDocument();
  });
});
