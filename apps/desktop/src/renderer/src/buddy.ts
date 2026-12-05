import { REST, type Pose } from "./avatar.js";

/**
 * What the pixel photographer does, as a small state machine.
 *
 * The app sets its mode; the machine keeps a looping base animation for that mode and plays
 * short one-off actions on top: some at random (a blink, a look around, a photo), some on
 * events (hovered: a wave; clicked: a hop and a photo). Left alone long enough it falls asleep;
 * a hover wakes it with a yawn. Poses are layered (one-off over loop over rest) so a blink can
 * happen while walking, and every pose is drawn from the character's own options.
 *
 *   mode        base loop    random one-offs (every few seconds)
 *   idle        breathe      blink · look · shoot · wave       → after a minute: sleep
 *   working     walk         blink · nod · shoot
 *   happy       breathe      cheer · wave · blink              (cheers on entering)
 */

export type BuddyMode = "idle" | "working" | "happy";
export type BuddyEvent = { type: "mode"; mode: BuddyMode } | { type: "hover" } | { type: "click" } | { type: "greet" };

export type Action = "breathe" | "walk" | "sleep" | "blink" | "look" | "shoot" | "wave" | "cheer" | "nod" | "hop" | "yawn";

type Keyframe = [pose: Partial<Pose>, ms: number];

const repeat = (frames: Keyframe[], times: number): Keyframe[] => Array.from({ length: times }, () => frames).flat();

/** The animations, as keyframes: a pose and how long it's held. */
export const ANIMATIONS: Record<Action, Keyframe[]> = {
  breathe: [
    [{ body: 0 }, 650],
    [{ body: 1 }, 650],
  ],
  walk: [
    [{ arms: "low", eyes: "down", legs: "stepL", body: 1 }, 260],
    [{ arms: "low", eyes: "down", legs: "stand", body: 0 }, 260],
    [{ arms: "low", eyes: "down", legs: "stepR", body: 1 }, 260],
    [{ arms: "low", eyes: "down", legs: "stand", body: 0 }, 260],
  ],
  sleep: [
    [{ eyes: "closed", body: 1, arms: "low", rec: false, z: 0 }, 800],
    [{ eyes: "closed", body: 1, arms: "low", rec: false, z: 1 }, 800],
    [{ eyes: "closed", body: 0, arms: "low", rec: false, z: 2 }, 800],
  ],
  blink: [[{ eyes: "closed" }, 140]],
  look: [
    [{ eyes: "left" }, 650],
    [{ eyes: "open" }, 200],
    [{ eyes: "right" }, 650],
    [{ eyes: "open" }, 150],
  ],
  shoot: [
    [{ arms: "raise" }, 320],
    [{ arms: "raise", flash: true }, 120],
    [{ arms: "raise" }, 320],
    [{ arms: "hold", mouth: "smile" }, 260],
  ],
  wave: repeat(
    [
      [{ arms: "wave1", mouth: "smile" }, 200],
      [{ arms: "wave2", mouth: "smile" }, 200],
    ],
    3,
  ),
  cheer: repeat(
    [
      [{ arms: "cheer", eyes: "happy", mouth: "smile", lift: 0 }, 140],
      [{ arms: "cheer", eyes: "happy", mouth: "smile", lift: 2 }, 120],
      [{ arms: "cheer", eyes: "happy", mouth: "smile", lift: 3 }, 120],
      [{ arms: "cheer", eyes: "happy", mouth: "smile", lift: 1 }, 110],
    ],
    2,
  ).concat([[{ arms: "cheer", eyes: "happy", mouth: "smile" }, 300]]),
  nod: [
    [{ eyes: "happy", mouth: "smile", body: 1 }, 260],
    [{ eyes: "happy", mouth: "smile", body: 0 }, 260],
  ],
  hop: [
    [{ lift: 2 }, 90],
    [{ lift: 3 }, 80],
    [{ lift: 1 }, 90],
  ],
  yawn: [
    [{ eyes: "closed", mouth: "open", body: 1 }, 700],
    [{ eyes: "closed", mouth: "open", body: 0 }, 300],
    [{ eyes: "open" }, 150],
  ],
};

const BASE: Record<BuddyMode, Action> = { idle: "breathe", working: "walk", happy: "breathe" };
const IDLE_ACTIONS: Record<BuddyMode, Array<[Action, number]>> = {
  idle: [
    ["blink", 0.45],
    ["look", 0.25],
    ["shoot", 0.2],
    ["wave", 0.1],
  ],
  working: [
    ["blink", 0.5],
    ["nod", 0.3],
    ["shoot", 0.2],
  ],
  happy: [
    ["cheer", 0.5],
    ["wave", 0.3],
    ["blink", 0.2],
  ],
};

/** Left alone this long (ms), on the idle screen, it falls asleep. */
export const SLEEP_AFTER = 60_000;
const WAVE_COOLDOWN = 8_000;

const length = (frames: Keyframe[]) => frames.reduce((sum, [, ms]) => sum + ms, 0);

/** The keyframe showing `t` ms into an animation (looping or held at its end). */
function frameAt(frames: Keyframe[], t: number, loop: boolean): Partial<Pose> {
  const total = length(frames);
  let at = loop ? t % total : Math.min(t, total - 1);
  for (const [pose, ms] of frames) {
    if (at < ms) return pose;
    at -= ms;
  }
  return frames[frames.length - 1]![0];
}

export interface BuddyState {
  mode: BuddyMode;
  asleep: boolean;
  /** Time in the current base loop. */
  baseT: number;
  /** One-off actions waiting to play, the first playing now. */
  queue: Action[];
  actionT: number;
  /** When the next random one-off starts (ms from now). */
  nextIdle: number;
  /** Since the last hover, click or mode change. */
  quiet: number;
  sinceWave: number;
}

export function createBuddy(random: () => number = Math.random) {
  const gap = () => 3_000 + random() * 5_000;
  const state: BuddyState = { mode: "idle", asleep: false, baseT: 0, queue: [], actionT: 0, nextIdle: gap(), quiet: 0, sinceWave: WAVE_COOLDOWN };

  const play = (...actions: Action[]) => {
    if (!state.queue.length) state.actionT = 0;
    state.queue.push(...actions);
  };
  const wake = () => {
    state.quiet = 0;
    if (!state.asleep) return false;
    state.asleep = false;
    state.baseT = 0;
    state.queue = [];
    play("yawn", "wave");
    state.sinceWave = 0;
    return true;
  };

  const pick = (): Action => {
    let r = random();
    for (const [action, weight] of IDLE_ACTIONS[state.mode]) {
      if ((r -= weight) <= 0) return action;
    }
    return "blink";
  };

  return {
    get state(): Readonly<BuddyState> {
      return state;
    },

    send(event: BuddyEvent): void {
      switch (event.type) {
        case "mode":
          if (event.mode === state.mode) return;
          state.mode = event.mode;
          state.baseT = 0;
          state.quiet = 0;
          state.asleep = false;
          state.queue = [];
          if (event.mode === "happy") play("cheer");
          return;
        case "greet":
          wake();
          play("wave");
          state.sinceWave = 0;
          return;
        case "hover":
          if (wake()) return;
          // After whatever little thing it's doing (a blink), not instead of it.
          if (state.sinceWave >= WAVE_COOLDOWN && !state.queue.includes("wave")) {
            play("wave");
            state.sinceWave = 0;
          }
          return;
        case "click":
          if (wake()) return;
          state.queue = [];
          play("hop", "shoot");
          return;
      }
    },

    /** Moves time on and returns the pose to draw. */
    tick(ms: number): Pose {
      state.baseT += ms;
      state.quiet += ms;
      state.sinceWave += ms;

      // The current one-off: finished ones give way to the next.
      if (state.queue.length) {
        state.actionT += ms;
        while (state.queue.length && state.actionT >= length(ANIMATIONS[state.queue[0]!])) {
          state.actionT -= length(ANIMATIONS[state.queue[0]!]);
          state.queue.shift();
        }
        if (!state.queue.length) state.actionT = 0;
      }

      if (state.mode === "idle" && !state.asleep && state.quiet >= SLEEP_AFTER && !state.queue.length) {
        state.asleep = true;
        state.baseT = 0;
      }

      // Random one-offs, now and then (not while asleep).
      if (!state.asleep && !state.queue.length) {
        state.nextIdle -= ms;
        if (state.nextIdle <= 0) {
          state.nextIdle = gap();
          play(pick());
        }
      }

      const base = state.asleep ? "sleep" : BASE[state.mode];
      const pose: Pose = { ...REST, ...frameAt(ANIMATIONS[base], state.baseT, true) };
      const current = state.queue[0];
      if (current) Object.assign(pose, frameAt(ANIMATIONS[current], state.actionT, false));
      // The red light blinks slowly while recording, unless asleep.
      if (!state.asleep && Math.floor(state.baseT / 900) % 4 === 3) pose.rec = false;
      return pose;
    },
  };
}

export type Buddy = ReturnType<typeof createBuddy>;
