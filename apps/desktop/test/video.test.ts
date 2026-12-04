import { describe, expect, it } from "vitest";
import { parseProbe } from "../src/main/video.js";

describe("parseProbe", () => {
  it("reads a 10-bit HLG iPhone clip", () => {
    const out = `  Duration: 00:00:12.48, start: 0.000000, bitrate: 50000 kb/s
  Stream #0:0[0x1](und): Video: hevc (Main 10) (hvc1 / 0x31637668), yuv420p10le(tv, bt2020nc/bt2020/arib-std-b67), 3840x2160, 49000 kb/s, 30 fps`;
    expect(parseProbe(out)).toEqual({ durationSec: 12.48, bitDepth: 10, transfer: "arib-std-b67" });
  });

  it("reads a 10-bit 4:2:2 Canon clip with no colour tags", () => {
    const out = `  Duration: 00:01:02.00, start: 0.000000
  Stream #0:0[0x1](eng): Video: hevc (Main 4:2:2 10) (hvc1 / 0x31637668), yuv422p10le(tv, progressive), 3840x2160, 170000 kb/s`;
    expect(parseProbe(out)).toEqual({ durationSec: 62, bitDepth: 10 });
  });

  it("reads an 8-bit H.264 clip", () => {
    const out = `  Duration: 00:00:03.00, start: 0.000000
  Stream #0:0(und): Video: h264 (High) (avc1 / 0x31637661), yuv420p(tv, bt709, progressive), 1920x1080`;
    expect(parseProbe(out)).toEqual({ durationSec: 3, bitDepth: 8, transfer: "bt709" });
  });

  it("reads ProRes 4:2:2 HQ (Apple Log on iPhone)", () => {
    const out = `  Duration: 00:00:05.10, start: 0.000000
  Stream #0:0[0x1](und): Video: prores (HQ) (apch / 0x68637061), yuv422p10le(bt2020nc/bt2020/unknown, progressive), 3840x2160`;
    expect(parseProbe(out)).toEqual({ durationSec: 5.1, bitDepth: 10 });
  });
});
