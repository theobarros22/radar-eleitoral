import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { RouterProvider, createRouter } from "@tanstack/react-router";
import { routeTree } from "./routeTree.gen";
import { AuthProvider } from "./auth/AuthProvider";
import { RouteErrorFallback } from "./components/RouteErrorFallback";

const nativeFetch = window.fetch.bind(window);
function sanitizeHeaderValue(value: unknown): string {
  return String(value ?? "").replace(/[^\x20-\x7E]/g, "");
}

function toSafeHeaders(headers: RequestInit["headers"] | undefined): Headers | undefined {
  if (!headers) return undefined;
  const safe = new Headers();

  if (headers instanceof Headers) {
    headers.forEach((value, key) => {
      safe.set(sanitizeHeaderValue(key), sanitizeHeaderValue(value));
    });
    return safe;
  }

  if (Array.isArray(headers)) {
    headers.forEach(([key, value]) => {
      safe.set(sanitizeHeaderValue(key), sanitizeHeaderValue(value));
    });
    return safe;
  }

  for (const [key, value] of Object.entries(headers as Record<string, string>)) {
    safe.set(sanitizeHeaderValue(key), sanitizeHeaderValue(value));
  }

  return safe;
}

window.fetch = ((input: RequestInfo | URL, init?: RequestInit) => {
  const safeHeaders = toSafeHeaders(init?.headers);
  if (safeHeaders) {
    return nativeFetch(input, { ...init, headers: safeHeaders });
  }
  return nativeFetch(input, init);
}) as typeof window.fetch;

const router = createRouter({
  routeTree,
  trailingSlash: 'always',
  defaultErrorComponent: RouteErrorFallback,
});

declare module "@tanstack/react-router" {
  interface Register {
    router: typeof router;
  }
}

const rootElement = document.getElementById("root")!;

createRoot(rootElement).render(
  <StrictMode>
    <AuthProvider>
      <RouterProvider router={router} />
    </AuthProvider>
  </StrictMode>,
);
