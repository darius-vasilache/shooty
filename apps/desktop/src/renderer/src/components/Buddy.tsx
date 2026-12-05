import { useEffect, useRef, useState } from "react";
import type { AvatarOptions } from "../../../shared/types";
import { AVATAR_H, AVATAR_W, drawAvatar, type Frame } from "../avatar";
import { useReducedMotion } from "../ui";

/**
 * The pixel photographer, alive: breathes, blinks, and now and then takes a picture (flash,
 * red light). A click makes it hop and shoot. Still when motion is reduced.
 */
export function Buddy({ avatar, scale = 8, hint, label }: { avatar: AvatarOptions; scale?: number; hint?: string; label: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const reduced = useReducedMotion();
  const [frame, setFrame] = useState<Frame>({ bob: 0, blink: false, flash: false, rec: true });
  const [hop, setHop] = useState(0);
  const shootNow = useRef<() => void>(() => {});

  // The clock: a beat every 600 ms for breathing; blinks and shots at loose intervals.
  useEffect(() => {
    if (reduced) {
      setFrame({ bob: 0, blink: false, flash: false, rec: true });
      return;
    }
    let tick = 0;
    let nextBlink = 5 + Math.floor(Math.random() * 4);
    let nextShot = 10 + Math.floor(Math.random() * 6);
    const timers = new Set<number>();
    const later = (fn: () => void, ms: number) => {
      const id = window.setTimeout(() => {
        timers.delete(id);
        fn();
      }, ms);
      timers.add(id);
    };
    const shoot = () => {
      setFrame((f) => ({ ...f, flash: true }));
      later(() => setFrame((f) => ({ ...f, flash: false })), 140);
    };
    shootNow.current = shoot;
    const beat = window.setInterval(() => {
      tick++;
      const blink = tick === nextBlink;
      if (blink) {
        nextBlink = tick + 5 + Math.floor(Math.random() * 5);
        later(() => setFrame((f) => ({ ...f, blink: false })), 150);
      }
      if (tick === nextShot) {
        nextShot = tick + 12 + Math.floor(Math.random() * 10);
        later(shoot, 200);
      }
      setFrame((f) => ({ ...f, bob: tick % 2, blink: blink || f.blink, rec: tick % 4 !== 3 }));
    }, 600);
    return () => {
      window.clearInterval(beat);
      for (const id of timers) window.clearTimeout(id);
    };
  }, [reduced]);

  // Draw the frame.
  useEffect(() => {
    const c = canvas.current;
    const ctx = c?.getContext("2d");
    if (!c || !ctx) return;
    ctx.clearRect(0, 0, c.width, c.height);
    for (const [x, y, color] of drawAvatar(avatar, frame)) {
      ctx.fillStyle = color;
      ctx.fillRect(x * scale, (y - hop) * scale + scale, scale, scale);
    }
  }, [avatar, frame, hop, scale]);

  const click = () => {
    if (reduced) return;
    setHop(2);
    window.setTimeout(() => setHop(1), 90);
    window.setTimeout(() => setHop(0), 200);
    window.setTimeout(() => shootNow.current(), 120);
  };

  return (
    <figure className="buddy">
      <button type="button" className="buddy-button" onClick={click} aria-label={label}>
        <canvas ref={canvas} width={AVATAR_W * scale} height={(AVATAR_H + 2) * scale} />
      </button>
      {hint && (
        <figcaption className="buddy-hint label" aria-live="polite">
          {hint}
        </figcaption>
      )}
    </figure>
  );
}
