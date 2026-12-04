import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { prepareZXingModule, readBarcodes } from "zxing-wasm/reader";
import type { QrDecoder } from "./sync.js";

let prepared = false;

/**
 * QR decoder backed by ZXing compiled to WebAssembly. The .wasm file is loaded
 * from disk: by default the library would fetch it from a CDN, which an
 * offline, privacy-first app must never do.
 */
export function createQrDecoder(): QrDecoder {
  if (!prepared) {
    const require = createRequire(import.meta.url);
    const wasm = readFileSync(require.resolve("zxing-wasm/reader/zxing_reader.wasm"));
    prepareZXingModule({
      overrides: {
        wasmBinary: wasm.buffer.slice(wasm.byteOffset, wasm.byteOffset + wasm.byteLength) as ArrayBuffer,
        // Emscripten still asks for a path; with wasmBinary set it never fetches it.
        locateFile: (path: string) => path,
      },
      fireImmediately: true,
    });
    prepared = true;
  }
  return async (image) => {
    const results = await readBarcodes(image, { formats: ["QRCode"], tryHarder: true, maxNumberOfSymbols: 4 });
    return results.filter((r) => r.isValid).map((r) => r.text);
  };
}
