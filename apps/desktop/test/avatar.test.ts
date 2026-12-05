import { describe, expect, it } from "vitest";
import { ACCESSORIES, AVATAR_H, AVATAR_W, CAMERAS, decodeAvatar, DEFAULT_AVATAR, drawAvatar, encodeAvatar, HAIR_STYLES, randomAvatar } from "../src/renderer/src/avatar.js";

describe("pixel character", () => {
  it("round-trips through the phone code", () => {
    for (let i = 0; i < 50; i++) {
      const a = randomAvatar();
      expect(decodeAvatar(encodeAvatar(a))).toEqual(a);
    }
    expect(encodeAvatar(DEFAULT_AVATAR)).toBe("s1h0c1t0p0k0x0");
    expect(decodeAvatar("s9h0c0t0p0k0x0")).toBeNull();
  });

  it("stays inside its grid in every combination and frame", () => {
    for (const hair of HAIR_STYLES)
      for (const camera of CAMERAS)
        for (const accessory of ACCESSORIES)
          for (const bob of [0, 1])
            for (const pixel of drawAvatar({ ...DEFAULT_AVATAR, hair, camera, accessory }, { bob, blink: true, flash: true, rec: true })) {
              expect(pixel[0]).toBeGreaterThanOrEqual(0);
              expect(pixel[0]).toBeLessThan(AVATAR_W);
              expect(pixel[1]).toBeGreaterThanOrEqual(0);
              expect(pixel[1]).toBeLessThan(AVATAR_H + 1);
            }
  });
});
