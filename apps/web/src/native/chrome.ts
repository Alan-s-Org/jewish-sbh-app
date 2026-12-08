import { registerPlugin } from "@capacitor/core";
import type { NativeChrome } from "../lib/native";

interface Layout {
  top: number;
  bottom: number;
}

interface NativeChromePlugin {
  setTabs(o: { labels: string[]; selected: number; visible: boolean }): Promise<Layout>;
  setTitleBar(o: { title: string; back?: string; compact: boolean; visible: boolean }): Promise<Layout>;
  getLayout(): Promise<Layout>;
  addListener(event: "layout", cb: (l: Layout) => void): Promise<{ remove: () => Promise<void> }>;
  addListener(event: "tab", cb: (e: { index: number }) => void): Promise<{ remove: () => Promise<void> }>;
  addListener(event: "back", cb: () => void): Promise<{ remove: () => Promise<void> }>;
}

/** Module Swift de l'app (ios/App/App/NativeChrome.swift). */
const Plugin = registerPlugin<NativeChromePlugin>("NativeChrome");

/** Hauteurs des barres natives, en marges CSS : --chrome-top et --chrome-bottom. */
export function applyLayout(l: Partial<Layout> | undefined, root = document.documentElement) {
  if (typeof l?.top === "number") root.style.setProperty("--chrome-top", `${l.top}px`);
  if (typeof l?.bottom === "number") root.style.setProperty("--chrome-bottom", `${l.bottom}px`);
}

function listen<T>(event: "tab" | "back", cb: (e: T) => void) {
  let remove: (() => Promise<void>) | null = null;
  let stopped = false;
  Plugin.addListener(event as "tab", cb as never).then(
    (h) => {
      if (stopped) void h.remove();
      else remove = h.remove;
    },
    () => undefined,
  );
  return () => {
    stopped = true;
    void remove?.();
  };
}

export function nativeChrome(): NativeChrome {
  Plugin.addListener("layout", (l) => applyLayout(l)).catch(() => undefined);
  void Plugin.getLayout()
    .then(applyLayout)
    .catch(() => undefined);
  return {
    setTabs: (state) => {
      void Plugin.setTabs(state).then(applyLayout, () => undefined);
    },
    setTitleBar: ({ title, back, compact, visible }) => {
      void Plugin.setTitleBar({ title, back: back ?? undefined, compact, visible }).then(
        applyLayout,
        () => undefined,
      );
    },
    onTab: (cb) => listen<{ index: number }>("tab", (e) => cb(e.index)),
    onBack: (cb) => listen("back", () => cb()),
  };
}
