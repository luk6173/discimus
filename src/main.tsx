import { createRoot } from "react-dom/client";
import { App } from "./App";
import "./styles.css";
import { unlockAudio } from "./util";

// Erster Tipp irgendwo schaltet die Sprachausgabe auf dem Handy frei
for (const ev of ["pointerdown", "touchend", "keydown"]) document.addEventListener(ev, unlockAudio, { capture: true });

createRoot(document.getElementById("root")!).render(<App />);
