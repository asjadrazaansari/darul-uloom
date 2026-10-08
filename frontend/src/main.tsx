import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import App from "./App";
import ErrorBoundary from "./ErrorBoundary";
import { Toaster } from "./portal/ui";
import { registerSW } from "./pwa";

registerSW();

// Last line of defence: errors outside React's render (event handlers, timers, promises) are logged, not silently lost.
window.addEventListener("error", (e) => {
  console.error("[uncaught error]", e.error ?? e.message);
});
window.addEventListener("unhandledrejection", (e) => {
  console.error("[unhandled promise rejection]", e.reason);
});

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <ErrorBoundary>
      <App />
      {/* one message area for the whole app: the website forms and the staff portal both use it */}
      <Toaster />
    </ErrorBoundary>
  </StrictMode>
);
