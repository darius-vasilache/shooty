import { File, Paths } from "expo-file-system";
import { Platform } from "react-native";

/**
 * Small text files in the app's documents folder. The web preview (used to look at the screens
 * on a computer) has no such folder: it keeps them in the browser instead.
 */
const web = Platform.OS === "web";

export function readText(name: string): string | null {
  if (web) return globalThis.localStorage?.getItem(`shooty:${name}`) ?? null;
  const file = new File(Paths.document, name);
  return file.exists ? file.textSync() : null;
}

export function writeText(name: string, text: string): string {
  if (web) {
    globalThis.localStorage?.setItem(`shooty:${name}`, text);
    return name;
  }
  const file = new File(Paths.document, name);
  if (!file.exists) file.create();
  file.writeSync(text);
  return file.uri;
}

export function removeText(name: string): void {
  if (web) return globalThis.localStorage?.removeItem(`shooty:${name}`);
  const file = new File(Paths.document, name);
  if (file.exists) file.delete();
}

/** Where a file is, to share it; null on the web preview. */
export function fileUri(name: string): string | null {
  if (web) return null;
  const file = new File(Paths.document, name);
  return file.exists ? file.uri : null;
}
