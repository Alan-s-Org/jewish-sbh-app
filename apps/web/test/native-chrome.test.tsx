import { act, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { type NativeChrome, native, registerNative } from "../src/lib/native";
import { applyLayout } from "../src/native/chrome";
import { renderApp, signInAs } from "./render";

function fakeChrome() {
  let tab: ((i: number) => void) | null = null;
  let back: (() => void) | null = null;
  const chrome = {
    setTabs: vi.fn(),
    setTitleBar: vi.fn(),
    onTab: vi.fn((cb: (i: number) => void) => {
      tab = cb;
      return () => {
        tab = null;
      };
    }),
    onBack: vi.fn((cb: () => void) => {
      back = cb;
      return () => {
        back = null;
      };
    }),
  } satisfies NativeChrome;
  return { chrome, tap: (i: number) => tab?.(i), back: () => back?.() };
}

const initial = native();
afterEach(() => registerNative({ ...initial, chrome: undefined }));

describe("barres natives iOS (Lot I)", () => {
  it("remplace la barre d'onglets web et suit l'onglet actif", async () => {
    const f = fakeChrome();
    registerNative({ chrome: f.chrome });
    await signInAs("david");
    const { router } = renderApp("/texts");
    await screen.findByRole("heading", { name: "Textes" });
    expect(screen.queryByRole("navigation")).toBeNull();
    await waitFor(() =>
      expect(f.chrome.setTabs).toHaveBeenLastCalledWith(
        expect.objectContaining({ selected: 4, visible: true, labels: expect.arrayContaining(["Accueil"]) }),
      ),
    );
    expect(f.chrome.setTitleBar).toHaveBeenLastCalledWith({
      title: "Textes",
      back: "Retour",
      compact: false,
      visible: true,
    });

    act(() => f.tap(0));
    await waitFor(() => expect(router.state.location.pathname).toBe("/"));
    expect(f.chrome.setTabs).toHaveBeenLastCalledWith(expect.objectContaining({ selected: 0 }));
    // Écran sans barre de titre web : la barre native reste vide et sans retour.
    expect(f.chrome.setTitleBar).toHaveBeenLastCalledWith({
      title: "",
      back: null,
      compact: false,
      visible: true,
    });
  });

  it("le retour natif revient à l'écran précédent", async () => {
    const f = fakeChrome();
    registerNative({ chrome: f.chrome });
    await signInAs("david");
    const { router } = renderApp("/more");
    await screen.findByRole("heading", { name: "Plus" });
    await act(() => router.navigate("/texts"));
    await screen.findByRole("heading", { name: "Textes" });
    act(() => f.back());
    await waitFor(() => expect(router.state.location.pathname).toBe("/more"));
  });

  it("donne aux pages les hauteurs des barres", () => {
    const root = document.createElement("div");
    applyLayout({ top: 103, bottom: 83 }, root);
    expect(root.style.getPropertyValue("--chrome-top")).toBe("103px");
    expect(root.style.getPropertyValue("--chrome-bottom")).toBe("83px");
  });
});
