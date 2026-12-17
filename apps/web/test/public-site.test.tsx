import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { ALBUMS, imageUrl } from "../src/features/photos/albums";
import { renderApp, signInAs } from "./render";

/** Le site jewishsbh.com est remplacé par l'app : son contenu se lit sans compte. */
describe("pages publiques, sans compte", () => {
  it("les infos s'ouvrent sans connexion, avec le bouton pour se connecter", async () => {
    renderApp("/info");
    expect((await screen.findByRole("link", { name: "WhatsApp" })).getAttribute("href")).toBe(
      "https://wa.me/590690712137",
    );
    expect(screen.getByRole("link", { name: "Facebook" }).getAttribute("href")).toBe(
      "https://www.facebook.com/Jewishstbarth",
    );
    expect(screen.getByRole("link", { name: "Écrire" }).getAttribute("href")).toBe(
      "mailto:info@jewishsbh.com",
    );
    expect(screen.getByRole("link", { name: "Se connecter" }).getAttribute("href")).toBe("/");
    // Pas de barre d'onglets pour un visiteur.
    expect(screen.queryByRole("navigation")).toBeNull();
  });

  it("la connexion propose de lire les infos du centre", async () => {
    renderApp("/");
    const link = await screen.findByRole("link", { name: "Infos du centre, photos et calendrier" });
    expect(link.getAttribute("href")).toBe("/info");
  });

  it("une page privée demande toujours de se connecter", async () => {
    renderApp("/events");
    expect(await screen.findByText("Connexion de test")).toBeTruthy();
  });

  it("les albums de photos s'ouvrent et se parcourent", async () => {
    const user = userEvent.setup();
    renderApp("/photos");
    await user.click(await screen.findByRole("link", { name: /Dernières photos/ }));
    const album = ALBUMS.find((a) => a.slug === "latest");
    expect(album?.photos).toHaveLength(6);
    await user.click(await screen.findByRole("button", { name: "Agrandir la photo 1" }));
    const dialog = await screen.findByRole("dialog");
    expect(dialog.querySelector("img")?.getAttribute("src")).toBe(imageUrl(album?.photos[0]?.[0] ?? ""));
    await user.click(screen.getByRole("button", { name: "Photo suivante" }));
    expect(screen.getByText("Photo 2 sur 6")).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "Fermer" }));
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("les albums reprennent les 75 photos du site", () => {
    expect(ALBUMS.map((a) => [a.slug, a.photos.length])).toEqual([
      ["events", 9],
      ["kliger-torah", 60],
      ["latest", 6],
    ]);
  });

  it("le calendrier montre les prochains Shabbats et les fêtes", async () => {
    renderApp("/calendar");
    expect(await screen.findByRole("heading", { name: "Prochains Shabbats" })).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Fêtes à venir" })).toBeTruthy();
    expect(screen.getAllByText(/Bougies/).length).toBeGreaterThan(3);
  });

  it("un membre connecté garde la barre d'onglets sur les mêmes pages", async () => {
    await signInAs("david", "David");
    renderApp("/photos");
    expect(await screen.findByRole("link", { name: /Événements passés/ })).toBeTruthy();
    expect(screen.queryByRole("link", { name: "Se connecter" })).toBeNull();
  });
});

describe("Markdown des pages", () => {
  it("un titre collé au paragraphe suivant reste un titre", async () => {
    const { Markdown } = await import("../src/app/ui/Markdown");
    const { render } = await import("@testing-library/react");
    const { container } = render(
      <Markdown source={"Intro\n## La philosophie\nTexte du paragraphe.\n\n### Détail\nSuite."} />,
    );
    expect(container.querySelectorAll("h3")).toHaveLength(2);
    expect(container.textContent).not.toContain("##");
    expect(container.textContent).toContain("Texte du paragraphe.");
  });
});
