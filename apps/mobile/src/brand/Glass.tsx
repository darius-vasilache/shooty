import { requireOptionalNativeModule } from "expo";
import { GlassView, isLiquidGlassAvailable } from "expo-glass-effect";
import type { ReactNode } from "react";
import { Platform, View, type StyleProp, type ViewStyle } from "react-native";

/** Apple's Liquid Glass (iOS 26 and later); elsewhere a solid panel with an edge, so it still reads as a control. */
const glass = Platform.OS === "ios" && !!requireOptionalNativeModule("ExpoGlassEffect") && (() => {
  try {
    return isLiquidGlassAvailable();
  } catch {
    return false;
  }
})();

export function Glass({ children, style, tint, fallback, interactive = true }: { children: ReactNode; style?: StyleProp<ViewStyle>; tint?: string; fallback: StyleProp<ViewStyle>; interactive?: boolean }) {
  if (glass) {
    return (
      <GlassView style={style} glassEffectStyle="regular" isInteractive={interactive} colorScheme="dark" {...(tint ? { tintColor: tint } : {})}>
        {children}
      </GlassView>
    );
  }
  return <View style={[style, fallback]}>{children}</View>;
}

export const hasGlass = glass;
