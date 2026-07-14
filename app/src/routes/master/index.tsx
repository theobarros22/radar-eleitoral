import { createFileRoute, Navigate } from "@tanstack/react-router";
function RedirectToCommand() { return <Navigate to="/command/" replace />; }
export const Route = createFileRoute("/master/")({ component: RedirectToCommand });
