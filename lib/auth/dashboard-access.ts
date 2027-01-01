import "server-only";
import { cache } from "react";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { getValidAccessToken } from "@/lib/auth/refresh-token";
import { withDashboardRequest } from "./dashboard-request";

export { getDashboardNow, getDashboardRequestId, withDashboardRequest } from "./dashboard-request";

export const requireDashboardSession = cache(async () =>
  withDashboardRequest(async () => {
    const session = await auth.api.getSession({ headers: await headers() });
    if (!session) redirect("/");
    return session;
  }),
);

export const getDashboardToken = cache(async () =>
  withDashboardRequest(async () => {
    const session = await requireDashboardSession();
    return getValidAccessToken(session.session.userId);
  }),
);
