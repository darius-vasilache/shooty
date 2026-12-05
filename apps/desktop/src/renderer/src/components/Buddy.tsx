import { useEffect, useRef } from "react";
import type { AvatarOptions } from "../../../shared/types";
import { AVATAR_H, AVATAR_TOP, AVATAR_W, drawAvatar, REST, type Pose } from "../avatar";
import { createBuddy, type BuddyMode } from "../buddy";
import { useReducedMotion } from "../ui";

/**
 * The pixel photographer, alive: a state machine (see buddy.ts) picks what it does from the
 * app's mode and from you (hover: it waves; click: it hops and takes a picture), and every
 * pose is drawn from your character's options. Still when motion is reduced.
 */
export function Buddy({
  avatar,
  scale = 8,
  hint,
  label,
  mode = "idle",
  greet = false,
}: {
  avatar: AvatarOptions;
  scale?: number;
  hint?: string;
  label: string;
  mode?: BuddyMode;
  /** Wave once when it appears (welcome screens). */
  greet?: boolean;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const reduced = useReducedMotion();
  const machine = useRef(createBuddy());
  const look = useRef(avatar);
  look.current = avatar;
  const lastDrawn = useRef("");

  const draw = (pose: Pose) => {
    const key = JSON.stringify(pose) + JSON.stringify(look.current);
    if (key === lastDrawn.current) return;
    lastDrawn.current = key;
    const c = canvas.current;
    const ctx = c?.getContext("2d");
    if (!c || !ctx) return;
    ctx.clearRect(0, 0, c.width, c.height);
    for (const [x, y, color] of drawAvatar(look.current, pose)) {
      ctx.fillStyle = color;
      ctx.fillRect(x * scale, (y + AVATAR_TOP) * scale, scale, scale);
    }
  };

  useEffect(() => {
    machine.current.send({ type: "mode", mode });
  }, [mode]);

  useEffect(() => {
    if (greet) machine.current.send({ type: "greet" });
  }, [greet]);

  // The clock: the machine moves on every frame; drawing only happens when the pose changes.
  useEffect(() => {
    if (reduced) {
      draw(REST);
      return;
    }
    let raf = 0;
    let last = performance.now();
    const frame = (now: number) => {
      draw(machine.current.tick(Math.min(100, now - last)));
      last = now;
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reduced, scale]);

  // A new look shows at once, even while still.
  useEffect(() => {
    lastDrawn.current = "";
    draw(reduced ? REST : machine.current.tick(0));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [avatar]);

  return (
    <figure className="buddy">
      <button
        type="button"
        className="buddy-button"
        aria-label={label}
        onPointerEnter={() => machine.current.send({ type: "hover" })}
        onClick={() => machine.current.send({ type: "click" })}
      >
        <canvas ref={canvas} width={AVATAR_W * scale} height={(AVATAR_H + AVATAR_TOP) * scale} />
      </button>
      {hint && (
        <figcaption className="buddy-hint label" aria-live="polite">
          {hint}
        </figcaption>
      )}
    </figure>
  );
}
