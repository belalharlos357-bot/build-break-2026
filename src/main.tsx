import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { ConvexProvider, ConvexReactClient } from "convex/react";
import { initSentry, Sentry } from "./lib/sentry";
import App from "./App";
import "./index.css";

initSentry();

const convexUrl =
  import.meta.env.VITE_CONVEX_URL || "https://vivid-crow-624.convex.cloud";
const convex = new ConvexReactClient(convexUrl);

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <Sentry.ErrorBoundary
      fallback={
        <div className="min-h-screen bg-[#090b10] text-slate-200 flex items-center justify-center p-6">
          <div className="max-w-md border border-rose-500/40 bg-[#111520] rounded-xl p-6">
            <h1 className="text-lg font-semibold text-rose-400">
              WarRoom UI Error Captured
            </h1>
            <p className="text-sm text-slate-400 mt-2">
              The exception has been reported to Sentry. Reload the page to
              reconnect to Convex.
            </p>
          </div>
        </div>
      }
    >
      <ConvexProvider client={convex}>
        <App />
      </ConvexProvider>
    </Sentry.ErrorBoundary>
  </StrictMode>
);
