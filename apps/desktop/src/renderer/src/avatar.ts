/**
 * The character's drawing and its parts live in core, shared with the phone app; the desktop
 * adds the PNG parts drawn by hand (character.ts) on top.
 */
export {
  ACCESSORIES,
  AVATAR_H,
  AVATAR_TOP,
  AVATAR_W,
  CAMERAS,
  decodeAvatar,
  DEFAULT_AVATAR,
  drawAvatar,
  encodeAvatar,
  HAIR_COLORS,
  HAIR_STYLES,
  KEY,
  PANTS,
  PARTS,
  partsFor,
  randomAvatar,
  REST,
  SKINS,
  TOPS,
  useDrawnParts,
  type Pose,
} from "@shooty/core";
