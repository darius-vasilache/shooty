import Svg, { Circle, Path, Rect } from "react-native-svg";

/** Shooty's own line icons (24 × 24), used by every theme. */
export type IconName = "shoot" | "places" | "cameras" | "sync" | "reports" | "you" | "chevron" | "check" | "plus" | "flag" | "pin" | "qr" | "stop" | "back" | "close" | "pause" | "menu" | "share" | "trash";

export function Icon({ name, size = 22, color }: { name: IconName; size?: number; color: string }) {
  const p = { stroke: color, strokeWidth: 1.8, fill: "none", strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      {name === "shoot" && (
        <>
          <Circle cx={12} cy={12} r={8} {...p} />
          <Circle cx={12} cy={12} r={3.2} fill={color} />
        </>
      )}
      {name === "places" && (
        <>
          <Path d="M12 21s-6.5-6-6.5-11a6.5 6.5 0 0 1 13 0c0 5-6.5 11-6.5 11z" {...p} />
          <Circle cx={12} cy={10} r={2.3} {...p} />
        </>
      )}
      {name === "pin" && <Path d="M12 21s-6.5-6-6.5-11a6.5 6.5 0 0 1 13 0c0 5-6.5 11-6.5 11z" {...p} />}
      {name === "cameras" && (
        <>
          <Path d="M4 8h3l1.5-2h7L17 8h3v11H4z" {...p} />
          <Circle cx={12} cy={13.5} r={3.5} {...p} />
        </>
      )}
      {name === "sync" && (
        <>
          <Path d="M5 9a7 7 0 0 1 12-3l2 2M19 15a7 7 0 0 1-12 3l-2-2" {...p} />
          <Path d="M19 4v4h-4M5 20v-4h4" {...p} />
        </>
      )}
      {name === "reports" && (
        <>
          <Path d="M7 3h7l4 4v14H7z" {...p} />
          <Path d="M14 3v4h4M10 12h5M10 16h5" {...p} />
        </>
      )}
      {name === "you" && (
        <>
          <Circle cx={12} cy={8} r={3.6} {...p} />
          <Path d="M5 20c1.3-3.6 4-5.2 7-5.2s5.7 1.6 7 5.2" {...p} />
        </>
      )}
      {name === "chevron" && <Path d="M9 5l7 7-7 7" {...p} />}
      {name === "back" && <Path d="M15 5l-7 7 7 7" {...p} />}
      {name === "check" && <Path d="M5 12.5l4.5 4.5L19 7" {...p} />}
      {name === "plus" && <Path d="M12 5v14M5 12h14" {...p} />}
      {name === "flag" && <Path d="M6 21V4M6 4h11l-2.5 4L17 12H6" {...p} />}
      {name === "qr" && (
        <>
          <Rect x={4} y={4} width={6} height={6} {...p} />
          <Rect x={14} y={4} width={6} height={6} {...p} />
          <Rect x={4} y={14} width={6} height={6} {...p} />
          <Path d="M14 14h2v2h-2zM18 18h2v2h-2zM18 14h2M14 18v2" {...p} />
        </>
      )}
      {name === "stop" && <Rect x={6} y={6} width={12} height={12} fill={color} />}
      {name === "close" && <Path d="M6 6l12 12M18 6L6 18" {...p} />}
      {name === "pause" && (
        <>
          <Rect x={7} y={6} width={3.5} height={12} fill={color} />
          <Rect x={13.5} y={6} width={3.5} height={12} fill={color} />
        </>
      )}
      {name === "menu" && <Path d="M4 7h16M4 12h16M4 17h16" {...p} />}
      {name === "share" && <Path d="M12 15V3M8 7l4-4 4 4M5 12v8h14v-8" {...p} />}
      {name === "trash" && <Path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13" {...p} />}
    </Svg>
  );
}
