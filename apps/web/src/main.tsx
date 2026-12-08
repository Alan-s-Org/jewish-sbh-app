import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./app/App";
import "@fontsource/fraunces/600.css";
import "@fontsource/inter/400.css";
import "@fontsource/inter/500.css";
import "@fontsource/inter/600.css";
import "@fontsource/inter/700.css";
import "./i18n";
import "./index.css";
import { session } from "./lib/api";
import { webAppleSignIn } from "./lib/appleWeb";
import { native, registerNative } from "./lib/native";

// Pont natif (Lot I) : si src/native/index.ts existe, il appelle registerNative() à l'import.
import.meta.glob("./native/index.ts", { eager: true });

async function boot() {
  // Faux serveur (VITE_MOCK=1) : l'app tourne sans API. Retiré du build sinon.
  if (import.meta.env.VITE_MOCK === "1") {
    const { startMockWorker } = await import("./mocks/browser");
    await startMockWorker();
  }
  // Sign in with Apple sur le web, si l'app est construite avec un Services ID (sinon le bouton est caché).
  const serviceId = import.meta.env.VITE_APPLE_SERVICE_ID;
  if (serviceId && native().platform === "web" && !native().appleSignIn) {
    registerNative({ appleSignIn: webAppleSignIn(serviceId) });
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
