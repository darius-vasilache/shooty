import { Button, HStack, Image, Spacer, Text, VStack } from "@expo/ui/swift-ui";
import { bold, buttonStyle, font, foregroundStyle, monospacedDigit, padding, tint } from "@expo/ui/swift-ui/modifiers";
import { addUserInteractionListener, createLiveActivity } from "expo-widgets";

/**
 * The session on the Lock Screen and in the Dynamic Island while recording: REC, the event,
 * the running time, how many places / markers; and two buttons that work without opening the
 * app: Marker and This place. Drawn by iOS from this description (SwiftUI through Expo UI).
 * Only in a real build (not Expo Go), iOS 16.2 and later; buttons from iOS 17.
 */
export interface SessionActivity {
  event: string;
  /** Session start, ms. */
  since: number;
  places: number;
  markers: number;
  placeLabel: string;
  markerLabel: string;
}

const SessionLayout = (props: SessionActivity) => {
  "widget";
  const since = new Date(props.since);
  const red = "#FF453A";
  return {
    banner: (
      <VStack modifiers={[padding({ all: 14 })]}>
        <HStack>
          <Image systemName="record.circle.fill" color={red} />
          <Text modifiers={[font({ weight: "bold" }), foregroundStyle(red)]}>REC</Text>
          <Text modifiers={[font({ weight: "semibold" })]}>{props.event}</Text>
          <Spacer />
          <Text date={since} dateStyle="timer" modifiers={[monospacedDigit(), font({ size: 22, weight: "semibold" })]} />
        </HStack>
        <HStack>
          <Image systemName="mappin" color="#A3A3A3" />
          <Text modifiers={[foregroundStyle("#A3A3A3"), monospacedDigit()]}>{String(props.places)}</Text>
          <Image systemName="flag" color="#A3A3A3" />
          <Text modifiers={[foregroundStyle("#A3A3A3"), monospacedDigit()]}>{String(props.markers)}</Text>
          <Spacer />
          <Button target="place" label={props.placeLabel} modifiers={[buttonStyle("glass")]} />
          <Button target="marker" label={props.markerLabel} modifiers={[buttonStyle("glassProminent"), tint(red)]} />
        </HStack>
      </VStack>
    ),
    compactLeading: <Image systemName="record.circle.fill" color={red} />,
    compactTrailing: <Text date={since} dateStyle="timer" modifiers={[monospacedDigit(), foregroundStyle(red)]} />,
    minimal: <Image systemName="record.circle.fill" color={red} />,
    expandedLeading: (
      <HStack>
        <Image systemName="record.circle.fill" color={red} />
        <Text modifiers={[bold(), foregroundStyle(red)]}>REC</Text>
      </HStack>
    ),
    expandedTrailing: <Text date={since} dateStyle="timer" modifiers={[monospacedDigit(), font({ weight: "semibold" })]} />,
    expandedCenter: <Text modifiers={[font({ weight: "semibold" })]}>{props.event}</Text>,
    expandedBottom: (
      <HStack>
        <Button target="place" label={props.placeLabel} modifiers={[buttonStyle("glass")]} />
        <Spacer />
        <Text modifiers={[foregroundStyle("#A3A3A3"), monospacedDigit()]}>{`${props.places} · ${props.markers}`}</Text>
        <Spacer />
        <Button target="marker" label={props.markerLabel} modifiers={[buttonStyle("glassProminent"), tint(red)]} />
      </HStack>
    ),
  };
};

export const SessionLive = createLiveActivity<SessionActivity>("ShootySession", SessionLayout);
export const onLiveButton = (listener: (target: string) => void) => addUserInteractionListener((e) => listener(e.target));
