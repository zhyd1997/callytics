import "server-only";
import { cache } from "react";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { getValidAccessToken } from "@/lib/auth/refresh-token";
import { createRequestId, runWithRequestContext } from "@/lib/logger/server";

export const getDashboardRequestId = cache(() => createRequestId());

export const requireDashboardSession = cache(async () => {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) redirect("/");
  return session;
});

export const getDashboardToken = cache(async () => {
  const session = await requireDashboardSession();
  return getValidAccessToken(session.session.userId);
});

export function withDashboardRequest<T>(fn: () => Promise<T>) {
  return runWithRequestContext({ requestId: getDashboardRequestId() }, fn);
}
