import QRCode from "qrcode";
import { useMemo, type ReactNode } from "react";
import Svg, { Path, Rect } from "react-native-svg";

/** A QR code drawn as one path: black on white with a quiet zone, readable by any camera. */
export function QrCode({ text, size, level = "M", fallback = null }: { text: string; size: number; level?: "L" | "M"; fallback?: ReactNode }) {
  const drawn = useMemo(() => {
    let qr: ReturnType<typeof QRCode.create>;
    try {
      qr = QRCode.create(text, { errorCorrectionLevel: level });
    } catch {
      // Too much text for one code: the caller says what to do instead.
      return null;
    }
    const count = qr.modules.size;
    let d = "";
    for (let y = 0; y < count; y++) for (let x = 0; x < count; x++) if (qr.modules.get(x, y)) d += `M${x + 4} ${y + 4}h1v1h-1z`;
    return { path: d, n: count + 8 };
  }, [text, level]);
  if (!drawn) return <>{fallback}</>;
  const { path, n } = drawn;
  return (
    <Svg width={size} height={size} viewBox={`0 0 ${n} ${n}`}>
      <Rect width={n} height={n} fill="#fff" />
      <Path d={path} fill="#000" />
    </Svg>
  );
}
