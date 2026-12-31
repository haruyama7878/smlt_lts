import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./styles/globals.css";
import "./styles/game-map.css";
import "./styles/mobile.css";
import MobileShell from "./mobile/MobileShell";
import SmartLotusApp from "./components/smart-lotus-app";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <MobileShell>
      <SmartLotusApp />
    </MobileShell>
  </StrictMode>,
);

