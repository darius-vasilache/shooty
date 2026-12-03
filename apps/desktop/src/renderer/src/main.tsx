import "@fontsource-variable/inter";
import { cssVariables } from "@shooty/design-tokens";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";
import { I18nProvider } from "./i18n";
import "./styles.css";

for (const [name, value] of Object.entries(cssVariables("dark"))) {
  document.documentElement.style.setProperty(name, value);
}
document.documentElement.dataset.platform = window.shooty.platform;

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <I18nProvider>
      <App />
    </I18nProvider>
  </StrictMode>,
);
