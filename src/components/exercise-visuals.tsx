import { ArrowDown, ArrowUp } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Original schematic illustrations for this application (not anatomical
 * photography, not AI-generated anatomy). Two frames show start and working
 * position; the arrow shows the direction of the controlled phase.
 */

type SidePose = {
  torso: number; // forward lean from vertical
  arm: number; // upper-arm angle, 0 = hanging down, 90 = forward horizontal
  forearm: number; // forearm angle, absolute (0 = down)
  thigh: number; // 0 = straight down, negative = backward
  shin: number; // absolute; negative = knee ahead of ankle
  backThigh?: number;
  backShin?: number;
  floor?: boolean;
};

type FrontPose = {
  arm: number; // abduction from the body, 0 = down, 90 = horizontal
  elbow: number; // extra bend of the forearm
  stance?: number;
};

type VisualConfig = {
  kind: "side" | "front";
  start: SidePose | FrontPose;
  end: SidePose | FrontPose;
  caption: string;
  arrow: "vertical" | "rotate" | "horizontal";
};

const GROUND = 170;
const HIP = { x: 104, y: 100 };
const TORSO = 44;
const UPPER_ARM = 27;
const FOREARM = 25;
const THIGH = 33;
const SHIN = 31;
const rad = (deg: number) => (deg * Math.PI) / 180;

function sidePoints(pose: SidePose) {
  const shoulder = {
    x: HIP.x + TORSO * Math.sin(rad(pose.torso)),
    y: HIP.y - TORSO * Math.cos(rad(pose.torso)),
  };
  const head = {
    x: shoulder.x + 15 * Math.sin(rad(pose.torso)),
    y: shoulder.y - 15 * Math.cos(rad(pose.torso)),
  };
  const elbow = {
    x: shoulder.x + UPPER_ARM * Math.sin(rad(pose.arm)),
    y: shoulder.y + UPPER_ARM * Math.cos(rad(pose.arm)),
  };
  const hand = {
    x: elbow.x + FOREARM * Math.sin(rad(pose.forearm)),
    y: elbow.y + FOREARM * Math.cos(rad(pose.forearm)),
  };
  const knee = {
    x: HIP.x + THIGH * Math.sin(rad(pose.thigh)),
    y: HIP.y + THIGH * Math.cos(rad(pose.thigh)),
  };
  const ankle = {
    x: knee.x + SHIN * Math.sin(rad(pose.shin)),
    y: knee.y + SHIN * Math.cos(rad(pose.shin)),
  };
  const backKnee =
    pose.backThigh != null
      ? {
          x: HIP.x + THIGH * Math.sin(rad(pose.backThigh)),
          y: HIP.y + THIGH * Math.cos(rad(pose.backThigh)),
        }
      : null;
  const backAnkle =
    backKnee && pose.backShin != null
      ? {
          x: backKnee.x + SHIN * Math.sin(rad(pose.backShin)),
          y: backKnee.y + SHIN * Math.cos(rad(pose.backShin)),
        }
      : null;
  const lowest = Math.max(ankle.y, backAnkle?.y ?? -Infinity);
  const shift = GROUND - lowest;
  const move = (p: { x: number; y: number }) => ({ x: p.x, y: p.y + shift });
  return {
    shoulder: move(shoulder),
    head: move(head),
    elbow: move(elbow),
    hand: move(hand),
    hip: move(HIP),
    knee: move(knee),
    ankle: move(ankle),
    backKnee: backKnee ? move(backKnee) : null,
    backAnkle: backAnkle ? move(backAnkle) : null,
  };
}

const SideFigure = ({ pose, ghostOf }: { pose: SidePose; ghostOf?: SidePose }) => {
  const p = sidePoints(pose);
  const ghost = ghostOf ? sidePoints(ghostOf) : null;
  return (
    <g strokeLinecap="round" strokeLinejoin="round">
      <line x1={12} y1={GROUND} x2={196} y2={GROUND} stroke="var(--line-strong)" strokeWidth={1.5} />
      {ghost ? (
        <g stroke="var(--muted-2)" strokeWidth={1.5} opacity={0.32} strokeDasharray="3 4" fill="none">
          <line x1={ghost.hip.x} y1={ghost.hip.y} x2={ghost.shoulder.x} y2={ghost.shoulder.y} />
          <line x1={ghost.shoulder.x} y1={ghost.shoulder.y} x2={ghost.elbow.x} y2={ghost.elbow.y} />
          <line x1={ghost.elbow.x} y1={ghost.elbow.y} x2={ghost.hand.x} y2={ghost.hand.y} />
          <line x1={ghost.hip.x} y1={ghost.hip.y} x2={ghost.knee.x} y2={ghost.knee.y} />
          <line x1={ghost.knee.x} y1={ghost.knee.y} x2={ghost.ankle.x} y2={ghost.ankle.y} />
        </g>
      ) : null}
      {p.backKnee && p.backAnkle ? (
        <g stroke="var(--muted-2)" strokeWidth={3.4} opacity={0.45}>
          <line x1={p.hip.x} y1={p.hip.y} x2={p.backKnee.x} y2={p.backKnee.y} />
          <line x1={p.backKnee.x} y1={p.backKnee.y} x2={p.backAnkle.x} y2={p.backAnkle.y} />
        </g>
      ) : null}
      <g stroke="var(--fg)" strokeWidth={5.5}>
        <line x1={p.hip.x} y1={p.hip.y} x2={p.shoulder.x} y2={p.shoulder.y} />
        <line x1={p.hip.x} y1={p.hip.y} x2={p.knee.x} y2={p.knee.y} />
        <line x1={p.knee.x} y1={p.knee.y} x2={p.ankle.x} y2={p.ankle.y} />
      </g>
      <g stroke="var(--accent)" strokeWidth={4}>
        <line x1={p.shoulder.x} y1={p.shoulder.y} x2={p.elbow.x} y2={p.elbow.y} />
        <line x1={p.elbow.x} y1={p.elbow.y} x2={p.hand.x} y2={p.hand.y} />
      </g>
      <circle cx={p.head.x} cy={p.head.y} r={9} fill="var(--surface-3)" stroke="var(--fg)" strokeWidth={3} />
      <g fill="var(--bg)" stroke="var(--fg)" strokeWidth={2}>
        <circle cx={p.shoulder.x} cy={p.shoulder.y} r={3.4} />
        <circle cx={p.hip.x} cy={p.hip.y} r={3.4} />
        <circle cx={p.knee.x} cy={p.knee.y} r={3.4} />
      </g>
      <circle cx={p.hand.x} cy={p.hand.y} r={3.6} fill="var(--accent)" />
    </g>
  );
};

const FrontFigure = ({ pose, ghostOf }: { pose: FrontPose; ghostOf?: FrontPose }) => {
  const cx = 104;
  const shoulderY = 76;
  const hipY = 118;
  const stance = pose.stance ?? 14;
  const armRad = rad(pose.arm);
  const armLength = 34;
  const forearmLength = 28;
  const elbowY = shoulderY + armLength * Math.cos(armRad);
  const elbowX = cx + armLength * Math.sin(armRad);
  const handAngle = rad(Math.max(0, pose.arm - 90) + pose.elbow);
  const handY = elbowY + forearmLength * Math.cos(handAngle);
  const handX = elbowX + forearmLength * Math.sin(handAngle);
  const ghostRad = ghostOf ? rad(ghostOf.arm) : null;
  return (
    <g strokeLinecap="round" strokeLinejoin="round">
      <line x1={12} y1={GROUND} x2={196} y2={GROUND} stroke="var(--line-strong)" strokeWidth={1.5} />
      {ghostOf && ghostRad != null ? (
        <g stroke="var(--muted-2)" strokeWidth={2} opacity={0.35} strokeDasharray="3 4">
          <line x1={cx - 18} y1={shoulderY} x2={cx - 18 - armLength * Math.sin(ghostRad)} y2={shoulderY + armLength * Math.cos(ghostRad)} />
          <line x1={cx + 18} y1={shoulderY} x2={cx + 18 + armLength * Math.sin(ghostRad)} y2={shoulderY + armLength * Math.cos(ghostRad)} />
        </g>
      ) : null}
      <line x1={cx} y1={shoulderY} x2={cx} y2={hipY} stroke="var(--fg)" strokeWidth={5.5} />
      <line x1={cx} y1={shoulderY + 10} x2={cx - 18} y2={shoulderY} stroke="var(--fg)" strokeWidth={4} />
      <line x1={cx} y1={shoulderY + 10} x2={cx + 18} y2={shoulderY} stroke="var(--fg)" strokeWidth={4} />
      <line x1={cx} y1={hipY} x2={cx - stance} y2={GROUND - 4} stroke="var(--fg)" strokeWidth={5} />
      <line x1={cx} y1={hipY} x2={cx + stance} y2={GROUND - 4} stroke="var(--fg)" strokeWidth={5} />
      <circle cx={cx} cy={52} r={11} fill="var(--surface-3)" stroke="var(--fg)" strokeWidth={3} />
      {[-1, 1].map((side) => (
        <g key={side} stroke="var(--accent)" strokeWidth={4}>
          <line
            x1={cx + side * 18}
            y1={shoulderY}
            x2={cx + side * armLength * Math.sin(armRad) + side * 18}
            y2={elbowY}
          />
          <line
            x1={cx + side * armLength * Math.sin(armRad) + side * 18}
            y1={elbowY}
            x2={cx + side * (Math.abs(handX - cx) + 18)}
            y2={handY}
          />
          <circle cx={cx + side * (Math.abs(handX - cx) + 18)} cy={handY} r={3.6} fill="var(--accent)" stroke="none" />
        </g>
      ))}
    </g>
  );
};

const CONFIG: Record<string, VisualConfig> = {
  "push-horizontal": {
    kind: "side",
    start: { torso: 78, arm: 4, forearm: 0, thigh: -78, shin: -80 },
    end: { torso: 80, arm: 58, forearm: -22, thigh: -80, shin: -82 },
    caption: "Lower the chest toward the floor, then press away.",
    arrow: "vertical",
  },
  "push-incline": {
    kind: "side",
    start: { torso: 62, arm: 22, forearm: 6, thigh: -58, shin: -60 },
    end: { torso: 66, arm: 62, forearm: -16, thigh: -58, shin: -60 },
    caption: "Hands fixed on the raised surface; lower and press.",
    arrow: "vertical",
  },
  fly: {
    kind: "front",
    start: { arm: 22, elbow: 8 },
    end: { arm: 92, elbow: 6 },
    caption: "Open the arms in a wide arc, then squeeze the chest.",
    arrow: "rotate",
  },
  "lateral-raise": {
    kind: "front",
    start: { arm: 6, elbow: 6 },
    end: { arm: 88, elbow: 4 },
    caption: "Lead with the elbows out to shoulder height, then lower slowly.",
    arrow: "rotate",
  },
  "rear-fly": {
    kind: "front",
    start: { arm: 6, elbow: 10, stance: 16 },
    end: { arm: 86, elbow: 8, stance: 16 },
    caption: "Hinged torso; sweep the arms out to shoulder level.",
    arrow: "rotate",
  },
  "overhead-push": {
    kind: "side",
    start: { torso: 2, arm: 32, forearm: 105, thigh: 3, shin: 1 },
    end: { torso: 2, arm: 162, forearm: 172, thigh: 3, shin: 1 },
    caption: "Press overhead without leaning back; lower to shoulder height.",
    arrow: "vertical",
  },
  row: {
    kind: "side",
    start: { torso: 48, arm: 4, forearm: 2, thigh: 12, shin: -8 },
    end: { torso: 48, arm: -18, forearm: 92, thigh: 12, shin: -8 },
    caption: "Pull the elbow toward the hip and lower under control.",
    arrow: "horizontal",
  },
  pulldown: {
    kind: "side",
    start: { torso: 12, arm: 158, forearm: 170, thigh: 2, shin: 0 },
    end: { torso: 12, arm: 88, forearm: 58, thigh: 2, shin: 0 },
    caption: "Drive the elbows down toward the ribs.",
    arrow: "vertical",
  },
  pullover: {
    kind: "side",
    start: { torso: 78, arm: 150, forearm: 160, thigh: 40, shin: -30 },
    end: { torso: 78, arm: 88, forearm: 96, thigh: 40, shin: -30 },
    caption: "Reach overhead, then pull the weight back over the chest.",
    arrow: "rotate",
  },
  "face-pull": {
    kind: "side",
    start: { torso: 3, arm: 82, forearm: 78, thigh: 3, shin: 0 },
    end: { torso: 3, arm: 48, forearm: 150, thigh: 3, shin: 0 },
    caption: "Pull toward the forehead with the elbows high.",
    arrow: "horizontal",
  },
  curl: {
    kind: "side",
    start: { torso: 3, arm: 4, forearm: 2, thigh: 2, shin: 0 },
    end: { torso: 3, arm: 4, forearm: 82, thigh: 2, shin: 0 },
    caption: "Elbows pinned; curl up and lower over three seconds.",
    arrow: "rotate",
  },
  extension: {
    kind: "side",
    start: { torso: 2, arm: 150, forearm: 55, thigh: 2, shin: 0 },
    end: { torso: 2, arm: 158, forearm: 172, thigh: 2, shin: 0 },
    caption: "Keep the elbows narrow and extend the forearm.",
    arrow: "rotate",
  },
  pushdown: {
    kind: "side",
    start: { torso: 8, arm: 8, forearm: 88, thigh: 2, shin: 0 },
    end: { torso: 8, arm: 8, forearm: 8, thigh: 2, shin: 0 },
    caption: "Upper arms still; push the band down and return slowly.",
    arrow: "vertical",
  },
  kickback: {
    kind: "side",
    start: { torso: 40, arm: -12, forearm: 70, thigh: 10, shin: -6 },
    end: { torso: 40, arm: -18, forearm: -16, thigh: 10, shin: -6 },
    caption: "Extend the elbow back without moving the upper arm.",
    arrow: "horizontal",
  },
  dip: {
    kind: "side",
    start: { torso: 14, arm: -4, forearm: -2, thigh: 38, shin: -46 },
    end: { torso: 14, arm: -6, forearm: -88, thigh: 38, shin: -46 },
    caption: "Shallow descent, elbows behind you, then press.",
    arrow: "vertical",
  },
  squat: {
    kind: "side",
    start: { torso: 4, arm: 78, forearm: 108, thigh: 4, shin: -2 },
    end: { torso: 20, arm: 74, forearm: 96, thigh: 62, shin: -28 },
    caption: "Sit the hips down between the heels and drive up.",
    arrow: "vertical",
  },
  hinge: {
    kind: "side",
    start: { torso: 4, arm: 2, forearm: 1, thigh: 3, shin: -1 },
    end: { torso: 58, arm: 1, forearm: 0, thigh: 10, shin: -6 },
    caption: "Push the hips back with a long spine, then stand tall.",
    arrow: "rotate",
  },
  lunge: {
    kind: "side",
    start: { torso: 4, arm: 4, forearm: 3, thigh: 6, shin: -2, backThigh: -8, backShin: 2 },
    end: { torso: 4, arm: 4, forearm: 3, thigh: 44, shin: -40, backThigh: -38, backShin: 26 },
    caption: "Step back, lower both knees, then drive through the front foot.",
    arrow: "vertical",
  },
  "step-up": {
    kind: "side",
    start: { torso: 12, arm: 6, forearm: 4, thigh: 58, shin: -55, backThigh: -6, backShin: 2 },
    end: { torso: 12, arm: 6, forearm: 4, thigh: 6, shin: -2, backThigh: -20, backShin: 20 },
    caption: "Drive through the top foot without pushing off the floor.",
    arrow: "vertical",
  },
  "wall-sit": {
    kind: "side",
    start: { torso: 2, arm: 6, forearm: 4, thigh: 2, shin: -1 },
    end: { torso: 2, arm: 6, forearm: 4, thigh: 64, shin: -60 },
    caption: "Slide down until the thighs are near parallel and hold.",
    arrow: "vertical",
  },
  bridge: {
    kind: "side",
    start: { torso: 88, arm: 4, forearm: 2, thigh: 40, shin: -32 },
    end: { torso: 60, arm: 4, forearm: 2, thigh: 52, shin: -60 },
    caption: "Press through the heels and lift the hips.",
    arrow: "vertical",
  },
  thrust: {
    kind: "side",
    start: { torso: 32, arm: -6, forearm: -4, thigh: 52, shin: -48 },
    end: { torso: 68, arm: -6, forearm: -4, thigh: 62, shin: -62 },
    caption: "Drive the hips up to a straight torso-thigh line.",
    arrow: "vertical",
  },
  "leg-curl": {
    kind: "side",
    start: { torso: 88, arm: -6, forearm: -4, thigh: 0, shin: 0 },
    end: { torso: 88, arm: -6, forearm: -4, thigh: 0, shin: 58 },
    caption: "Curl the heel toward the glute with the hips down.",
    arrow: "rotate",
  },
  nordic: {
    kind: "side",
    start: { torso: 2, arm: 4, forearm: 3, thigh: -2, shin: 0 },
    end: { torso: 52, arm: 4, forearm: 3, thigh: -4, shin: 0 },
    caption: "Lower the torso slowly, resisting with the hamstrings.",
    arrow: "rotate",
  },
  "calf-raise": {
    kind: "side",
    start: { torso: 2, arm: 8, forearm: 6, thigh: 2, shin: 0 },
    end: { torso: 2, arm: 8, forearm: 6, thigh: 2, shin: 0 },
    caption: "Rise onto the balls of the feet, pause, then lower the heel.",
    arrow: "vertical",
  },
  crunch: {
    kind: "side",
    start: { torso: 84, arm: 42, forearm: 96, thigh: 42, shin: -36 },
    end: { torso: 54, arm: 42, forearm: 96, thigh: 42, shin: -36 },
    caption: "Curl the ribcage toward the pelvis, then lower slowly.",
    arrow: "rotate",
  },
  "reverse-crunch": {
    kind: "side",
    start: { torso: 86, arm: 4, forearm: 2, thigh: 46, shin: -44 },
    end: { torso: 80, arm: 4, forearm: 2, thigh: 78, shin: -70 },
    caption: "Curl the pelvis toward the ribcage.",
    arrow: "rotate",
  },
  plank: {
    kind: "side",
    start: { torso: 82, arm: 66, forearm: -68, thigh: -82, shin: -84 },
    end: { torso: 82, arm: 66, forearm: -68, thigh: -82, shin: -84 },
    caption: "Hold one line from ear to heel; breathe steadily.",
    arrow: "rotate",
  },
  "side-plank": {
    kind: "side",
    start: { torso: 74, arm: 76, forearm: -70, thigh: 24, shin: -8 },
    end: { torso: 74, arm: 76, forearm: -70, thigh: 24, shin: -8 },
    caption: "Press the forearm down and lift the hips.",
    arrow: "vertical",
  },
  deadbug: {
    kind: "side",
    start: { torso: 88, arm: 92, forearm: 92, thigh: 42, shin: -40 },
    end: { torso: 88, arm: 150, forearm: 150, thigh: 32, shin: -10 },
    caption: "Reach the opposite arm and leg away without arching the back.",
    arrow: "rotate",
  },
  "bird-dog": {
    kind: "side",
    start: { torso: 78, arm: 8, forearm: 4, thigh: 40, shin: -40 },
    end: { torso: 78, arm: 92, forearm: 94, thigh: -42, shin: -42 },
    caption: "Reach long without rotating the hips.",
    arrow: "horizontal",
  },
  pallof: {
    kind: "side",
    start: { torso: 4, arm: 46, forearm: 96, thigh: 3, shin: 0 },
    end: { torso: 4, arm: 90, forearm: 90, thigh: 3, shin: 0 },
    caption: "Press out and resist rotation.",
    arrow: "horizontal",
  },
  "lateral-walk": {
    kind: "front",
    start: { arm: 8, elbow: 6, stance: 16 },
    end: { arm: 22, elbow: 20, stance: 30 },
    caption: "Small sideways steps under continuous band tension.",
    arrow: "horizontal",
  },
  "glute-kick": {
    kind: "side",
    start: { torso: 6, arm: 6, forearm: 4, thigh: 4, shin: 0, backThigh: 0, backShin: 0 },
    end: { torso: 6, arm: 6, forearm: 4, thigh: 4, shin: 0, backThigh: -34, backShin: -30 },
    caption: "Extend the hip without arching the lower back.",
    arrow: "horizontal",
  },
  kickback_glute: {
    kind: "side",
    start: { torso: 6, arm: 6, forearm: 4, thigh: 4, shin: 0 },
    end: { torso: 6, arm: 6, forearm: 4, thigh: 4, shin: 0, backThigh: -32, backShin: -28 },
    caption: "Drive the leg back with control.",
    arrow: "horizontal",
  },
  carry: {
    kind: "side",
    start: { torso: 3, arm: 2, forearm: 1, thigh: 3, shin: -2, backThigh: -12, backShin: 10 },
    end: { torso: 3, arm: 2, forearm: 1, thigh: -10, shin: 4, backThigh: 6, backShin: -4 },
    caption: "Walk with a tall trunk and controlled steps.",
    arrow: "horizontal",
  },
  wrist: {
    kind: "side",
    start: { torso: 8, arm: 38, forearm: 70, thigh: 34, shin: -30 },
    end: { torso: 8, arm: 38, forearm: 88, thigh: 34, shin: -30 },
    caption: "Small wrist range with the forearms supported.",
    arrow: "rotate",
  },
  generic: {
    kind: "side",
    start: { torso: 4, arm: 8, forearm: 6, thigh: 3, shin: -1 },
    end: { torso: 12, arm: 40, forearm: 70, thigh: 16, shin: -12 },
    caption: "Move through a controlled range and return slowly.",
    arrow: "vertical",
  },
};

const ALIASES: Record<string, string> = {
  "glute-kickback": "kickback_glute",
  nordic: "nordic",
};

export function ExerciseThumb({ pattern, className }: { pattern: string; className?: string }) {
  const config = CONFIG[pattern] ?? CONFIG[ALIASES[pattern] ?? "generic"];
  const isFront = config.kind === "front";
  return (
    <div className={cn("overflow-hidden rounded-md border border-line bg-elevated", className)} aria-hidden="true">
      <svg viewBox="0 0 208 186" className="h-full w-full">
        {isFront ? (
          <FrontFigure pose={config.start as FrontPose} />
        ) : (
          <SideFigure pose={config.start as SidePose} />
        )}
      </svg>
    </div>
  );
}

export function MovementDiagram({
  pattern,
  className,
  startLabel = "Start",
  endLabel = "Working position",
}: {
  pattern: string;
  className?: string;
  startLabel?: string;
  endLabel?: string;
}) {
  const config = CONFIG[pattern] ?? CONFIG[ALIASES[pattern] ?? "generic"];
  const isFront = config.kind === "front";
  return (
    <figure className={cn("flex flex-col gap-3", className)}>
      <div className="grid grid-cols-2 gap-2">
        {[0, 1].map((frame) => {
          const pose = frame === 0 ? config.start : config.end;
          return (
            <div key={frame} className="relative overflow-hidden rounded-md border border-line bg-elevated">
              <span className="absolute left-2 top-2 z-10 rounded-sm bg-surface px-1.5 py-0.5 text-[11px] font-medium text-muted">
                {frame === 0 ? startLabel : endLabel}
              </span>
              <svg viewBox="0 0 208 186" role="img" aria-label={`${frame === 0 ? startLabel : endLabel} position schematic`} className="h-auto w-full">
                {isFront ? (
                  <FrontFigure
                    pose={pose as FrontPose}
                    ghostOf={frame === 1 ? (config.start as FrontPose) : undefined}
                  />
                ) : (
                  <SideFigure
                    pose={pose as SidePose}
                    ghostOf={frame === 1 ? (config.start as SidePose) : undefined}
                  />
                )}
              </svg>
            </div>
          );
        })}
      </div>
      <figcaption className="flex items-start gap-2 text-xs leading-relaxed text-muted">
        {config.arrow === "vertical" ? (
          <ArrowUp className="mt-0.5 size-3.5 shrink-0 text-accent" aria-hidden="true" />
        ) : (
          <ArrowDown className="mt-0.5 size-3.5 shrink-0 rotate-90 text-accent" aria-hidden="true" />
        )}
        <span>{config.caption}</span>
      </figcaption>
      <p className="text-[11px] text-muted-2">
        Original schematic illustration, side profile, not anatomical photography
      </p>
    </figure>
  );
}

/* ------------------------------------------------------------------ */
/* Schematic muscle map                                                */
/* ------------------------------------------------------------------ */

type Region =
  | "chest"
  | "shoulders"
  | "biceps"
  | "triceps"
  | "forearms"
  | "abs"
  | "obliques"
  | "quads"
  | "hams"
  | "glutes"
  | "calves"
  | "lats"
  | "midback"
  | "lowerback"
  | "traps";

const REGION_KEYWORDS: { key: Region; match: string[] }[] = [
  { key: "chest", match: ["chest", "pec"] },
  { key: "shoulders", match: ["delt", "shoulder", "rotator"] },
  { key: "biceps", match: ["bicep", "brachial"] },
  { key: "triceps", match: ["tricep"] },
  { key: "forearms", match: ["forearm", "grip", "wrist", "extensor", "flexor"] },
  { key: "abs", match: ["abdominal", "core", "hip flexor"] },
  { key: "obliques", match: ["oblique"] },
  { key: "quads", match: ["quad", "adductor", "leg"] },
  { key: "hams", match: ["hamstring"] },
  { key: "glutes", match: ["glute"] },
  { key: "calves", match: ["calf", "calves", "ankle"] },
  { key: "lats", match: ["lat"] },
  { key: "midback", match: ["mid back", "rhomboid"] },
  { key: "lowerback", match: ["lower back", "erector"] },
  { key: "traps", match: ["trap"] },
];

export function muscleRegions(muscles: string[]): Set<Region> {
  const regions = new Set<Region>();
  for (const muscle of muscles) {
    const value = muscle.toLowerCase();
    for (const rule of REGION_KEYWORDS) {
      if (rule.match.some((keyword) => value.includes(keyword))) regions.add(rule.key);
    }
  }
  return regions;
}

const REGION_LABEL: Record<Region, string> = {
  chest: "Chest",
  shoulders: "Shoulders",
  biceps: "Biceps",
  triceps: "Triceps",
  forearms: "Forearms",
  abs: "Abdominals",
  obliques: "Obliques",
  quads: "Quadriceps",
  hams: "Hamstrings",
  glutes: "Glutes",
  calves: "Calves",
  lats: "Lats",
  midback: "Mid back",
  lowerback: "Lower back",
  traps: "Traps",
};

function regionFill(key: Region, primary: Set<Region>, secondary: Set<Region>) {
  if (primary.has(key)) return "var(--accent)";
  if (secondary.has(key)) return "var(--data)";
  return "var(--surface-3)";
}

export function MuscleMap({
  primaryMuscles,
  secondaryMuscles,
  className,
}: {
  primaryMuscles: string[];
  secondaryMuscles: string[];
  className?: string;
}) {
  const primary = muscleRegions(primaryMuscles);
  const secondary = muscleRegions(secondaryMuscles);
  const front: Region[] = ["chest", "shoulders", "biceps", "forearms", "abs", "obliques", "quads", "calves"];
  const back: Region[] = ["traps", "lats", "midback", "lowerback", "triceps", "glutes", "hams", "calves"];
  const relevantFront = front.filter((r) => primary.has(r) || secondary.has(r));
  const relevantBack = back.filter((r) => primary.has(r) || secondary.has(r));

  return (
    <figure className={cn("flex flex-col gap-4", className)}>
      <div className="grid grid-cols-2 gap-3">
        <div className="rounded-md border border-line bg-elevated p-2">
          <p className="mb-1 text-center text-[11px] text-muted-2">Front</p>
          <svg viewBox="0 0 120 210" role="img" aria-label="Schematic front muscle map" className="h-auto w-full">
            <g stroke="var(--line-strong)" strokeWidth={1}>
              <circle cx={60} cy={20} r={11} fill="var(--surface-2)" />
              <path d="M45 34 Q60 30 75 34 L82 70 L74 104 L46 104 L38 70 Z" fill="var(--surface-2)" />
              <rect x={43} y={104} width={14} height={26} rx={5} fill="var(--surface-2)" />
              <rect x={63} y={104} width={14} height={26} rx={5} fill="var(--surface-2)" />
              <rect x={44} y={130} width={13} height={60} rx={5} fill="var(--surface-2)" />
              <rect x={63} y={130} width={13} height={60} rx={5} fill="var(--surface-2)" />
              <path d="M40 62 L26 92 L30 112 L36 104 L42 80 Z" fill="var(--surface-2)" />
              <path d="M80 62 L94 92 L90 112 L84 104 L78 80 Z" fill="var(--surface-2)" />
            </g>
            <ellipse cx={51} cy={56} rx={8.5} ry={7} fill={regionFill("chest", primary, secondary)} opacity={0.9} />
            <ellipse cx={69} cy={56} rx={8.5} ry={7} fill={regionFill("chest", primary, secondary)} opacity={0.9} />
            <circle cx={40} cy={44} r={6.5} fill={regionFill("shoulders", primary, secondary)} opacity={0.9} />
            <circle cx={80} cy={44} r={6.5} fill={regionFill("shoulders", primary, secondary)} opacity={0.9} />
            <ellipse cx={32} cy={78} rx={4.5} ry={10} fill={regionFill("biceps", primary, secondary)} opacity={0.9} />
            <ellipse cx={88} cy={78} rx={4.5} ry={10} fill={regionFill("biceps", primary, secondary)} opacity={0.9} />
            <ellipse cx={30} cy={100} rx={3.8} ry={9} fill={regionFill("forearms", primary, secondary)} opacity={0.9} />
            <ellipse cx={90} cy={100} rx={3.8} ry={9} fill={regionFill("forearms", primary, secondary)} opacity={0.9} />
            <rect x={54} y={66} width={12} height={32} rx={3} fill={regionFill("abs", primary, secondary)} opacity={0.9} />
            <rect x={45} y={70} width={6} height={26} rx={3} fill={regionFill("obliques", primary, secondary)} opacity={0.8} />
            <rect x={69} y={70} width={6} height={26} rx={3} fill={regionFill("obliques", primary, secondary)} opacity={0.8} />
            <ellipse cx={50} cy={148} rx={7} ry={20} fill={regionFill("quads", primary, secondary)} opacity={0.9} />
            <ellipse cx={70} cy={148} rx={7} ry={20} fill={regionFill("quads", primary, secondary)} opacity={0.9} />
            <ellipse cx={50} cy={192} rx={5} ry={9} fill={regionFill("calves", primary, secondary)} opacity={0.9} />
            <ellipse cx={70} cy={192} rx={5} ry={9} fill={regionFill("calves", primary, secondary)} opacity={0.9} />
          </svg>
        </div>
        <div className="rounded-md border border-line bg-elevated p-2">
          <p className="mb-1 text-center text-[11px] text-muted-2">Back</p>
          <svg viewBox="0 0 120 210" role="img" aria-label="Schematic back muscle map" className="h-auto w-full">
            <g stroke="var(--line-strong)" strokeWidth={1}>
              <circle cx={60} cy={20} r={11} fill="var(--surface-2)" />
              <path d="M45 34 Q60 30 75 34 L82 70 L74 104 L46 104 L38 70 Z" fill="var(--surface-2)" />
              <rect x={43} y={104} width={14} height={26} rx={5} fill="var(--surface-2)" />
              <rect x={63} y={104} width={14} height={26} rx={5} fill="var(--surface-2)" />
              <rect x={44} y={130} width={13} height={60} rx={5} fill="var(--surface-2)" />
              <rect x={63} y={130} width={13} height={60} rx={5} fill="var(--surface-2)" />
              <path d="M40 62 L26 92 L30 112 L36 104 L42 80 Z" fill="var(--surface-2)" />
              <path d="M80 62 L94 92 L90 112 L84 104 L78 80 Z" fill="var(--surface-2)" />
            </g>
            <path d="M46 36 Q60 32 74 36 L72 50 Q60 44 48 50 Z" fill={regionFill("traps", primary, secondary)} opacity={0.9} />
            <path d="M44 54 Q52 60 52 74 L46 94 L42 74 Z" fill={regionFill("lats", primary, secondary)} opacity={0.9} />
            <path d="M76 54 Q68 60 68 74 L74 94 L78 74 Z" fill={regionFill("lats", primary, secondary)} opacity={0.9} />
            <rect x={54} y={58} width={12} height={28} rx={3} fill={regionFill("midback", primary, secondary)} opacity={0.85} />
            <rect x={54} y={88} width={12} height={14} rx={3} fill={regionFill("lowerback", primary, secondary)} opacity={0.85} />
            <ellipse cx={31} cy={80} rx={4.5} ry={10} fill={regionFill("triceps", primary, secondary)} opacity={0.9} />
            <ellipse cx={89} cy={80} rx={4.5} ry={10} fill={regionFill("triceps", primary, secondary)} opacity={0.9} />
            <ellipse cx={30} cy={100} rx={3.8} ry={9} fill={regionFill("forearms", primary, secondary)} opacity={0.9} />
            <ellipse cx={90} cy={100} rx={3.8} ry={9} fill={regionFill("forearms", primary, secondary)} opacity={0.9} />
            <ellipse cx={52} cy={112} rx={7} ry={6} fill={regionFill("glutes", primary, secondary)} opacity={0.9} />
            <ellipse cx={68} cy={112} rx={7} ry={6} fill={regionFill("glutes", primary, secondary)} opacity={0.9} />
            <ellipse cx={50} cy={150} rx={7} ry={20} fill={regionFill("hams", primary, secondary)} opacity={0.9} />
            <ellipse cx={70} cy={150} rx={7} ry={20} fill={regionFill("hams", primary, secondary)} opacity={0.9} />
            <ellipse cx={50} cy={192} rx={5} ry={9} fill={regionFill("calves", primary, secondary)} opacity={0.9} />
            <ellipse cx={70} cy={192} rx={5} ry={9} fill={regionFill("calves", primary, secondary)} opacity={0.9} />
          </svg>
        </div>
      </div>
      <div className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-muted">
          <span className="flex items-center gap-1.5">
            <span className="size-2 rounded-full bg-accent" /> Primary
          </span>
          <span className="flex items-center gap-1.5">
            <span className="size-2 rounded-full bg-data" /> Secondary
          </span>
        </div>
        {(relevantFront.length > 0 || relevantBack.length > 0) && (
          <p className="text-xs leading-relaxed text-muted">
            <span className="text-foreground">Primary:</span> {primaryMuscles.join(", ") || "—"}
            {secondaryMuscles.length > 0 ? (
              <>
                <br />
                <span className="text-foreground">Secondary:</span> {secondaryMuscles.join(", ")}
              </>
            ) : null}
          </p>
        )}
        <p className="text-[11px] text-muted-2">
          Schematic region map, not a medical anatomical chart
        </p>
      </div>
    </figure>
  );
}

export function regionNames(regions: Set<Region>) {
  return Array.from(regions).map((r) => REGION_LABEL[r]);
}
