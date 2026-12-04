import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import ffmpegStatic from "ffmpeg-static";

/** The bundled ffmpeg; inside a packaged app it lives next to the asar, not in it. */
export function ffmpegPath(): string | null {
  const bundled = ffmpegStatic as unknown as string | null;
  const path = typeof bundled === "string" ? bundled.replace(/app\.asar([\\/])/, "app.asar.unpacked$1") : null;
  return path && existsSync(path) ? path : null;
}

export interface VideoProbe {
  durationSec: number | null;
  /** 8, 10 or 12, from the pixel format. */
  bitDepth: number;
  /** ffmpeg's name for the transfer curve: "bt709", "arib-std-b67" (HLG), "smpte2084" (PQ)… */
  transfer?: string;
}

/**
 * Reads what `ffmpeg -i` prints about a file, e.g.
 * `Duration: 00:00:12.48, …` and
 * `Stream #0:0[0x1](und): Video: hevc (Main 4:2:2 10) (hvc1 / 0x31637668), yuv422p10le(tv, bt709/bt709/arib-std-b67, progressive), 3840x2160, …`
 */
export function parseProbe(output: string): VideoProbe {
  const d = /Duration:\s*(\d+):(\d{2}):(\d{2}(?:\.\d+)?)/.exec(output);
  const durationSec = d ? Number(d[1]) * 3600 + Number(d[2]) * 60 + Number(d[3]) : null;
  const line = output.split(/\r?\n/).find((l) => /Stream #\d+:\d+.*: Video:/.test(l)) ?? "";
  const pix = /,\s*((?:yuv|yuvj|gbr|rgb|bgr|nv|p0|gray|x2rgb|ayuv|y2)\w*)(?:\(([^)]*)\))?/.exec(line);
  const format = pix?.[1] ?? "";
  const bitDepth = /12(?:le|be)?$|p12/.test(format) ? 12 : /10(?:le|be)?$|p10|p210|p010|x2rgb10/.test(format) ? 10 : 8;
  // "(tv, bt709/bt709/arib-std-b67, progressive)" or "(tv, bt709, progressive)": space/primaries/transfer.
  const color = (pix?.[2] ?? "").split(",").map((s) => s.trim()).find((s) => /^(bt|smpte|arib|iec|linear|log|unknown)/.test(s));
  const transfer = color ? (color.split("/")[2] ?? color.split("/")[0]) : undefined;
  return { durationSec, bitDepth, ...(transfer && transfer !== "unknown" ? { transfer } : {}) };
}

function run(args: string[], timeoutMs: number): Promise<{ stdout: Buffer; stderr: string; code: number | null }> {
  const bin = ffmpegPath();
  if (!bin) return Promise.reject(new Error("ffmpeg is missing"));
  return new Promise((resolvePromise, reject) => {
    const child = spawn(bin, args, { windowsHide: true, stdio: ["ignore", "pipe", "pipe"] });
    const out: Buffer[] = [];
    let err = "";
    const timer = setTimeout(() => child.kill("SIGKILL"), timeoutMs);
    child.stdout.on("data", (chunk: Buffer) => out.push(chunk));
    child.stderr.on("data", (chunk: Buffer) => {
      if (err.length < 64_000) err += chunk.toString("utf8");
    });
    child.on("error", (e) => {
      clearTimeout(timer);
      reject(e);
    });
    child.on("close", (code) => {
      clearTimeout(timer);
      resolvePromise({ stdout: Buffer.concat(out), stderr: err, code });
    });
  });
}

/**
 * One frame as PNG, `width` px wide, taken `atSec` into the clip (seeking, not decoding up to it),
 * plus what ffmpeg says about the stream (bit depth, transfer curve) from the same run.
 */
export async function videoFrame(path: string, atSec: number, width = 360): Promise<{ png: Buffer; probe: VideoProbe } | null> {
  const { stdout, stderr, code } = await run(
    [
      "-hide_banner",
      "-nostdin",
      "-nostats",
      // Take the keyframe at or before `atSec` instead of decoding up to the exact moment:
      // less to read over a network share and less to decode for 4K long-GOP footage.
      "-noaccurate_seek",
      "-ss",
      atSec.toFixed(2),
      "-threads",
      "2",
      "-i",
      path,
      "-frames:v",
      "1",
      "-vf",
      `scale=${width}:-2:flags=bilinear,format=rgb24`,
      "-f",
      "image2pipe",
      "-vcodec",
      "png",
      "pipe:1",
    ],
    45_000,
  );
  return code === 0 && stdout.length > 0 ? { png: stdout, probe: parseProbe(stderr) } : null;
}

/** Where to take the cover frame: a tenth in, so it isn't the black first frame. */
export const coverTime = (durationSec: number | null) => (durationSec && durationSec > 0.5 ? Math.min(durationSec * 0.1, 5) : 0);
