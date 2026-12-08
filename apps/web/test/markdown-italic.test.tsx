import { render } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { expect, it } from "vitest";
import { Markdown } from "../src/app/ui/Markdown";

it("affiche en italique le texte entre soulignés, sans toucher aux mots qui en contiennent", () => {
  const { container } = render(
    <MemoryRouter>
      <Markdown source={"Béni sois-Tu.\n\n_Texte à relire par le Rav._ et snake_case_reste"} />
    </MemoryRouter>,
  );
  expect(container.querySelector("em")?.textContent).toBe("Texte à relire par le Rav.");
  expect(container.textContent).toContain("snake_case_reste");
});
