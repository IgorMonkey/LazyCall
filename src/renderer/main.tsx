import { createRoot } from "react-dom/client";
import { App } from "./App";
import { Compact } from "./Compact";
import "@fontsource/scada/cyrillic-400.css";
import "@fontsource/scada/latin-400.css";
import "@fontsource/scada/cyrillic-700.css";
import "@fontsource/scada/latin-700.css";
import "./style.css";
import "./interaction.css";
import "./theme.css";
import "./workspace-layout.css";
import "./dialog-layout.css";
import { applyTheme, cachedTheme } from "./theme";
import { I18nProvider } from "./i18n";

// Chromium can restore :focus-visible to the trigger after a pointer dismissal.
document.addEventListener("pointerdown", () => { document.documentElement.dataset.pointer = ""; }, true);
document.addEventListener("keydown", event => {
  // Typing in a clicked text field should not switch its focus treatment.
  if (event.target instanceof HTMLTextAreaElement || (event.target instanceof HTMLInputElement && event.target.type !== "checkbox")) {
    if (event.key !== "Tab" && event.key !== "Escape") return;
  }
  if (!["Shift", "Control", "Alt", "Meta"].includes(event.key)) delete document.documentElement.dataset.pointer;
}, true);

applyTheme(cachedTheme());
createRoot(document.getElementById("root")!).render(<I18nProvider>{location.hash === "#compact" ? <Compact /> : <App />}</I18nProvider>);
