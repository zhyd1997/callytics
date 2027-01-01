import "server-only";
import { cache } from "react";
import { createRequestId, getRequestContext, runWithRequestContext } from "@/lib/logger/server";

export const getDashboardRequestId = cache(() => createRequestId());
export const getDashboardNow = cache(() => Date.now());

export function withDashboardRequest<T>(fn: () => Promise<T>) {
  const requestId = getRequestContext()?.requestId ?? getDashboardRequestId();
  return runWithRequestContext({ requestId }, fn);
}
