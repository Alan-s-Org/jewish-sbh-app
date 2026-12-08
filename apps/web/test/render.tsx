import { QueryClient } from "@tanstack/react-query";
import { render } from "@testing-library/react";
import { RouterProvider } from "react-router";
import { AppProviders } from "../src/app/App";
import type { FeatureModule } from "../src/app/features";
import { createTestRouter } from "../src/app/router";
import { session } from "../src/lib/api";
import { ids, mockDb } from "../src/mocks/db";
import { mockToken } from "../src/mocks/handlers";

/**
 * Outils de test partagés (lots F, G, H).
 *
 *   await signInAs("david");           // membre d'exemple de src/mocks/db.ts
 *   const { router } = renderApp("/calls/…");
 *   await screen.findByText("…");
 */

export function testQueryClient() {
  return new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
}

export function renderApp(path = "/", modules?: FeatureModule[]) {
  const router = createTestRouter(path, modules);
  const client = testQueryClient();
  const utils = render(
    <AppProviders client={client}>
      <RouterProvider router={router} />
    </AppProviders>,
  );
  return { ...utils, router, client };
}

const ROLES = { rav: "rav", admin: "admin" } as const;

/** Ouvre une session sur un membre d'exemple (voir `ids` dans src/mocks/db.ts). */
export async function signInAs(who: keyof typeof ids, name?: string) {
  const role = ROLES[who as keyof typeof ROLES] ?? "member";
  name ??= mockDb().users.find((u) => u.id === ids[who])?.name ?? who;
  await session.set(mockToken({ id: ids[who], name, role }));
}
