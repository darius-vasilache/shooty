import { describe, expect, it } from "vitest";
import { ACCESSORIES, AVATAR_H, AVATAR_TOP, AVATAR_W, CAMERAS, decodeAvatar, DEFAULT_AVATAR, drawAvatar, encodeAvatar, HAIR_STYLES, randomAvatar, type Pose } from "../src/renderer/src/avatar.js";
import { ANIMATIONS, createBuddy, SLEEP_AFTER } from "../src/renderer/src/buddy.js";

describe("pixel character", () => {
  it("round-trips through the phone code", () => {
    for (let i = 0; i < 50; i++) {
      const a = randomAvatar();
      expect(decodeAvatar(encodeAvatar(a))).toEqual(a);
    }
    expect(encodeAvatar(DEFAULT_AVATAR)).toBe("s1h0c1t0p0k0x0");
    expect(decodeAvatar("s9h0c0t0p0k0x0")).toBeNull();
  });

  it("draws every pose of every animation inside its grid, whatever the look", () => {
    const poses = Object.values(ANIMATIONS).flatMap((frames) => frames.map(([pose]) => pose as Partial<Pose>));
    for (const hair of HAIR_STYLES)
      for (const camera of CAMERAS)
        for (const accessory of ACCESSORIES)
          for (const pose of poses)
            for (const [x, y] of drawAvatar({ ...DEFAULT_AVATAR, hair, camera, accessory }, pose)) {
              expect(x).toBeGreaterThanOrEqual(0);
              expect(x).toBeLessThan(AVATAR_W);
              expect(y).toBeGreaterThanOrEqual(-AVATAR_TOP);
              expect(y).toBeLessThan(AVATAR_H);
            }
  });

  it("moves with the look: a cap rises with a jump", () => {
    const capped = { ...DEFAULT_AVATAR, accessory: "cap" as const, top: 3 };
    const capTop = (pose: Partial<Pose>) => Math.min(...drawAvatar(capped, pose).filter(([, , c]) => c === "#3e63dd").map(([, y]) => y));
    expect(capTop({ lift: 3 })).toBe(capTop({}) - 3);
  });
});

describe("the character's state machine", () => {
  // No chance: every random pick is the first (a blink), every 3 s.
  const quiet = () => createBuddy(() => 0);
  const run = (b: ReturnType<typeof createBuddy>, ms: number, step = 20) => {
    let pose = b.tick(0);
    for (let t = 0; t < ms; t += step) pose = b.tick(step);
    return pose;
  };

  it("breathes when idle and walks while working", () => {
    const b = quiet();
    const seen = new Set<number>();
    for (let t = 0; t < 1400; t += 50) seen.add(b.tick(50).body);
    expect([...seen].sort()).toEqual([0, 1]);
    b.send({ type: "mode", mode: "working" });
    const legs = new Set<string>();
    for (let t = 0; t < 1200; t += 50) legs.add(b.tick(50).legs);
    expect(legs).toEqual(new Set(["stand", "stepL", "stepR"]));
  });

  it("hops and takes a picture when clicked, then goes back", () => {
    const b = quiet();
    b.send({ type: "click" });
    const poses: Pose[] = [];
    for (let t = 0; t < 1400; t += 20) poses.push(b.tick(20));
    expect(poses.some((p) => p.lift > 0)).toBe(true);
    expect(poses.some((p) => p.flash && p.arms === "raise")).toBe(true);
    expect(b.state.queue).toEqual([]);
  });

  it("waves when hovered, but not every time", () => {
    const b = quiet();
    b.tick(10_000);
    b.send({ type: "hover" });
    expect(b.state.queue).toContain("wave");
    run(b, 1500);
    b.send({ type: "hover" });
    expect(b.state.queue).not.toContain("wave");
  });

  it("falls asleep when left alone, and a hover wakes it with a yawn", () => {
    const b = quiet();
    let pose = run(b, SLEEP_AFTER + 3_000, 100);
    expect(b.state.asleep).toBe(true);
    expect(pose.eyes).toBe("closed");
    expect(pose.z).toBeGreaterThanOrEqual(0);
    b.send({ type: "hover" });
    expect(b.state.asleep).toBe(false);
    expect(b.state.queue[0]).toBe("yawn");
    pose = b.tick(100);
    expect(pose.mouth).toBe("open");
  });

  it("cheers when its work is done", () => {
    const b = quiet();
    b.send({ type: "mode", mode: "working" });
    b.send({ type: "mode", mode: "happy" });
    const pose = run(b, 200);
    expect(pose.arms).toBe("cheer");
  });
});
