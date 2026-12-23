import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import "../assets/fonts/noto-serif-sc/index.css";
import "../assets/fonts/zcool-xiaowei/400.css";
import "../assets/fonts/cinzel/400.css";
import "./styles.css";
import "./theme-sts.css";
import "./safe-area.css";
import "./theme-inscryption.css";
import "./theme-polish.css";
import "./pwa";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
