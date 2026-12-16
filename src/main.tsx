import { StrictMode } from "react";
import { createRoot } from "react-dom/client";

import App from "@/App.tsx";
import { parseShareQuery } from "@/state/shareUrl";
import { useStore } from "@/state/store";

import "@/styles/global.css";

// Before the first render, so the scene mounts already on the shared view. The query is then
// dropped: the address bar does not follow later changes, so it would go stale.
if (window.location.search) {
  useStore.setState(parseShareQuery(window.location.search));
  history.replaceState(history.state, "", window.location.pathname + window.location.hash);
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
