import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./app/App";
import "./i18n";
import "./index.css";
import { session } from "./lib/api";

// Pont natif (Lot I) : si src/native/index.ts existe, il appelle registerNative() à l'import.
import.meta.glob("./native/index.ts", { eager: true });

async function boot() {
  // Faux serveur (VITE_MOCK=1) : l'app tourne sans API. Retiré du build sinon.
  if (import.meta.env.VITE_MOCK === "1") {
    const { startMockWorker } = await import("./mocks/browser");
    await startMockWorker();
  }
  await session.load();
  const root = document.getElementById("root");
  if (root) {
    createRoot(root).render(
      <StrictMode>
        <App />
      </StrictMode>,
    );
  }
}

void boot();
