export type TrainingMode = {
  key: "standard" | "heavy_duty" | "blood_and_guts";
  name: string;
  tagline: string;
  volume: string;
  bestFor: string;
  principles: { title: string; body: string }[];
  cautions: string[];
};

export const TRAINING_MODES: TrainingMode[] = [
  {
    key: "standard",
    name: "Evidence-Based Standard",
    tagline: "Default mode. Moderate volume, repeatable effort, measurable progress.",
    volume: "2–4 working sets per exercise · 2–3 sessions per muscle group per week · RIR 1–3",
    bestFor:
      "The default for this program. It tolerates imperfect sleep, a 47-year-old recovery profile, and a limited home gym where load jumps are coarse.",
    principles: [
      {
        title: "Volume is a tool, not a badge",
        body: "Roughly 10–20 hard sets per muscle group per week is a useful range for most trained lifters. Start at the low end, add sets only when recovery and performance support it.",
      },
      {
        title: "Effort close to failure, not always at failure",
        body: "Most working sets should finish with 1–3 reps in reserve. Leaving a rep or two in the tank preserves technique and recovery while still providing a strong hypertrophy stimulus.",
      },
      {
        title: "Progressive overload with more than one lever",
        body: "When 12 lb is your heaviest dumbbell, load progression stalls quickly. Add reps, sets, tempo, range of motion, or band tension instead, one variable at a time.",
      },
      {
        title: "Recovery is part of the program",
        body: "Sleep, steps, soreness and session performance decide whether planned volume happens. The app slows progression when recovery data says to.",
      },
    ],
    cautions: [
      "Not every exercise needs the same effort. Isolations tolerate higher RIR than compound lifts.",
      "Do not convert every session into a test of maximum effort.",
    ],
  },
  {
    key: "heavy_duty",
    name: "Heavy Duty (Mentzer)",
    tagline: "Low volume, high quality, long recovery. A philosophy to borrow from, not a routine to copy.",
    volume: "1–2 working sets per exercise · brief, infrequent sessions · high effort",
    bestFor:
      "Experienced trainees who can generate genuine intensity, tolerate low frequency, and are honest about recovery.",
    principles: [
      {
        title: "Minimum effective volume",
        body: "Mentzer argued that a single, maximally productive set could replace multiple submaximal ones. The useful takeaway is that junk volume is wasted recovery, not that one set is always optimal.",
      },
      {
        title: "Quality over quantity",
        body: "Perfect control, a full range, and genuine proximity to failure matter more than adding another set. Rest long enough that the next set is not compromised.",
      },
      {
        title: "Recovery drives frequency",
        body: "Heavy Duty used infrequent, abbreviated sessions. If you cannot beat last session's numbers, you are not recovered enough to add work.",
      },
      {
        title: "Progressive overload is the whole point",
        body: "If the load or reps do not move over weeks, the routine is not working regardless of how hard it felt.",
      },
    ],
    cautions: [
      "Training to failure on every set is not required for hypertrophy and is a poor fit for a healing arm.",
      "Forced reps and negatives are contraindicated while rehabilitation is incomplete.",
      "Low volume leaves little margin for error; it suits experienced trainees better than beginners.",
    ],
  },
  {
    key: "blood_and_guts",
    name: "Blood & Guts (Yates)",
    tagline: "Discipline, strict execution, deliberate sequencing, relentless tracking.",
    volume: "2–3 working sets per exercise · moderate frequency · one all-out set per movement",
    bestFor:
      "Trainees who respond to structure and can keep technique strict when effort rises.",
    principles: [
      {
        title: "Strict execution under load",
        body: "Yates' training was built on controlled negatives and no wasted movement. Momentum is not intensity.",
      },
      {
        title: "Deliberate exercise sequencing",
        body: "Compound movements first, isolation afterwards, with the hardest work done while you are freshest.",
      },
      {
        title: "One quality peak set",
        body: "Work up to a genuinely hard top set per exercise, then stop. This is an efficient way to manage volume at home.",
      },
      {
        title: "Log everything",
        body: "Performance tracking is the discipline. If it is not written down, it did not happen and cannot be progressed.",
      },
    ],
    cautions: [
      "The original routines assume pharmacological recovery and years of adaptation. Volume here is scaled to a natural trainee.",
      "Intensity techniques from that era are not appropriate during rehabilitation.",
    ],
  },
];

export type AdvancedTechnique = {
  key: string;
  name: string;
  what: string;
  how: string;
  cost: string;
  safeUse: string;
  requiresClearance: boolean;
};

export const ADVANCED_TECHNIQUES: AdvancedTechnique[] = [
  {
    key: "drop_set",
    name: "Drop Sets",
    what: "Taking a set to near-failure then immediately reducing the load and continuing with more reps.",
    how: "Perform the working set to RIR 0–1, reduce load by roughly 20–30%, and continue for 4–8 more reps.",
    cost: "High local fatigue for modest extra stimulus; it can compromise the next exercise.",
    safeUse: "Educational only. With fixed 12 lb dumbbells you cannot drop load safely, so use band or bodyweight variations if you ever choose to apply it.",
    requiresClearance: true,
  },
  {
    key: "rest_pause",
    name: "Rest-Pause",
    what: "Extending a set with brief 10–20 second rests to accumulate more reps at a given load.",
    how: "Take the set to RIR 0, rest 10–20 seconds, then perform 1–3 more reps, repeating once or twice.",
    cost: "Very high fatigue and technique breakdown risk.",
    safeUse: "Not while any restriction is active. Requires stable technique and accurate logging.",
    requiresClearance: true,
  },
  {
    key: "forced_reps",
    name: "Forced Repetitions",
    what: "A partner assists the concentric portion after you reach failure.",
    how: "Your training partner provides just enough help to complete 1–3 extra reps.",
    cost: "Highest injury risk of the common intensity techniques, especially for shoulders.",
    safeUse: "Explicitly disabled in this app while medical restrictions are active. Not recommended for a home trainee training alone.",
    requiresClearance: true,
  },
  {
    key: "negative_reps",
    name: "Negative (Eccentric) Repetitions",
    what: "Emphasising or extending the lowering phase, sometimes with assistance to return to the top.",
    how: "Lower over 4–6 seconds; use a partner or a safe setup to return the weight.",
    cost: "High muscle damage and prolonged soreness; not appropriate for a rehabilitating limb.",
    safeUse: "Slow eccentrics within normal sets are fine. Assisted negatives are not appropriate during rehabilitation.",
    requiresClearance: true,
  },
  {
    key: "pre_exhaustion",
    name: "Pre-Exhaustion",
    what: "Fatiguing a target muscle with an isolation movement before a compound movement.",
    how: "Perform 1–2 sets of an isolation for the target muscle, then move straight into the compound.",
    cost: "Reduces load on the compound and can degrade technique.",
    safeUse: "Optional and low priority. Never use it to push a restricted joint harder.",
    requiresClearance: false,
  },
];

export const PHILOSOPHY_DISCLAIMER =
  "These are summaries of training philosophies for education, adapted for a natural recreational trainee using home equipment. They are not endorsements of the original routines, and no advanced intensity technique is activated without your explicit permission and medical clearance.";
