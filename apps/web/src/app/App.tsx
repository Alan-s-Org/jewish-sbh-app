import { QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { RouterProvider } from "react-router";
import { queryClient } from "./query";
import { createAppRouter } from "./router";
import { SessionProvider } from "./session";

export function AppProviders({
  client = queryClient,
  children,
}: {
  client?: typeof queryClient;
  children: ReactNode;
}) {
  return (
    <QueryClientProvider client={client}>
      <SessionProvider>{children}</SessionProvider>
    </QueryClientProvider>
  );
}

const router = createAppRouter();

export function App() {
  return (
    <AppProviders>
      <RouterProvider router={router} />
    </AppProviders>
  );
}
