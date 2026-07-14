import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/adm/")({
  beforeLoad: () => {
    throw redirect({ to: "/master/" });
  },
  component: () => null,
});
