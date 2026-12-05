import { Component, type ReactNode } from "react";
import { Pressable, Text, View } from "react-native";

/**
 * If a screen fails, say so and offer to go back, instead of closing the app. What's being
 * recorded is safe either way: it's saved on every change.
 */
export class Crash extends Component<{ children: ReactNode; title: string; back: string; onBack(): void }, { error: string | null }> {
  state = { error: null as string | null };
  static getDerivedStateFromError(error: unknown) {
    return { error: error instanceof Error ? error.message : String(error) };
  }
  render() {
    if (!this.state.error) return this.props.children;
    return (
      <View style={{ flex: 1, backgroundColor: "#000", padding: 24, justifyContent: "center", gap: 16 }}>
        <Text style={{ color: "#fff", fontSize: 22 }}>{this.props.title}</Text>
        <Text selectable style={{ color: "#A3A3A3", fontSize: 14 }}>
          {this.state.error}
        </Text>
        <Pressable
          accessibilityRole="button"
          onPress={() => {
            this.setState({ error: null });
            this.props.onBack();
          }}
          style={{ backgroundColor: "#FF453A", padding: 16, borderRadius: 12 }}
        >
          <Text style={{ color: "#000", fontSize: 17 }}>{this.props.back}</Text>
        </Pressable>
      </View>
    );
  }
}
