import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./app/App";
import ErrorBoundary from "./components/ui/ErrorBoundary";
import "./index.css";

// On the live site, React's crash details stay out of the visitor's console.
const quiet = import.meta.env.PROD ? { onCaughtError() {}, onUncaughtError() {}, onRecoverableError() {} } : {};

createRoot(document.getElementById("root"), quiet).render(
  <StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </StrictMode>
);
