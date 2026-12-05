import { AVATAR_H, AVATAR_TOP, AVATAR_W, createBuddy, drawAvatar, REST, type AvatarCode, type BuddyMode, type Pose } from "@shooty/core";
import { useEffect, useMemo, useRef, useState } from "react";
import { AccessibilityInfo, Pressable } from "react-native";
import Svg, { Rect } from "react-native-svg";

/**
 * The same pixel photographer as on the computer, from the same code (core/avatar.ts) and the
 * same state machine (core/buddy.ts): breathes, blinks, takes pictures; tap it to make it hop.
 */
export function Character({ avatar, scale = 6, mode = "idle", label }: { avatar: AvatarCode; scale?: number; mode?: BuddyMode; label: string }) {
  const buddy = useMemo(() => createBuddy(), []);
  const [pose, setPose] = useState<Pose>(REST);
  const still = useRef(false);

  useEffect(() => {
    void AccessibilityInfo.isReduceMotionEnabled().then((v) => (still.current = v));
  }, []);
  useEffect(() => buddy.send({ type: "mode", mode }), [buddy, mode]);
  useEffect(() => {
    let frame = 0;
    let last = Date.now();
    let shown = JSON.stringify(REST);
    const loop = () => {
      const now = Date.now();
      const next = buddy.tick(now - last);
      last = now;
      const key = JSON.stringify(next);
      if (!still.current && key !== shown) {
        shown = key;
        setPose(next);
      }
      frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(frame);
  }, [buddy]);

  const pixels = useMemo(() => drawAvatar(avatar, pose), [avatar, pose]);
  const h = AVATAR_H + AVATAR_TOP;
  return (
    <Pressable accessibilityRole="image" accessibilityLabel={label} onPress={() => buddy.send({ type: "click" })}>
      <Svg width={AVATAR_W * scale} height={h * scale} viewBox={`0 0 ${AVATAR_W} ${h}`}>
        {pixels.map(([x, y, c], i) => (
          <Rect key={i} x={x} y={y + AVATAR_TOP} width={1.02} height={1.02} fill={c} />
        ))}
      </Svg>
    </Pressable>
  );
}
