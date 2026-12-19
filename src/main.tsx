import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import "./index.css";
import { captureAppException, initErrorMonitoring } from "./lib/errorMonitoring";
import { initPostHog } from "./lib/posthog";
import { registerServiceWorker } from "./lib/push";

initErrorMonitoring();
initPostHog();
document.addEventListener("DOMContentLoaded", () => {
  void registerServiceWorker().catch((error) => {
    captureAppException(error, { source: "service_worker_registration" });
  });
});

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
