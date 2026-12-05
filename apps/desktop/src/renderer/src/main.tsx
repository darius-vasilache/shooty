import "@fontsource-variable/inter";
import "@fontsource/michroma/latin-400.css";
import "@fontsource/michroma/latin-ext-400.css";
import "@fontsource/tiny5/latin-400.css";
import "@fontsource/tiny5/latin-ext-400.css";
import { cssVariables } from "@shooty/design-tokens";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { loadDrawnParts } from "./character";
import { App } from "./App";
import { I18nProvider } from "./i18n";
import { PrefsProvider } from "./prefs";
import "./styles.css";

for (const [name, value] of Object.entries(cssVariables("dark"))) {
  document.documentElement.style.setProperty(name, value);
}
document.documentElement.dataset.platform = window.shooty.platform;

// The character's hand-drawn parts (PNG); until they're read, the drawing in code shows.
void loadDrawnParts().catch((error: unknown) => window.shooty.logError(`character parts: ${String(error)}`));

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <PrefsProvider>
      <I18nProvider>
        <App />
      </I18nProvider>
    </PrefsProvider>
  </StrictMode>,
);
