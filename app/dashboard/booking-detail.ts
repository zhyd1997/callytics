"use server";

import { headers } from "next/headers";
import { unstable_rethrow } from "next/navigation";
import { auth } from "@/lib/auth";
import { getValidAccessToken } from "@/lib/auth/refresh-token";
import { bookingUid, fetchBookingDetail } from "@/lib/dal/bookingDetail";
import { fetchCalProfile } from "@/lib/dal/calProfile";
import { createLogger } from "@/lib/logger/server";

const logger = createLogger({ module: "dashboard", provider: "calcom" });

export async function bookingDetail(uid: string) {
  if (!bookingUid.safeParse(uid).success) return null;
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return null;
  try {
    const token = await getValidAccessToken(session.session.userId);
    const profile = await fetchCalProfile(token);
    return await fetchBookingDetail(token, uid, profile.id);
  } catch (error) {
    unstable_rethrow(error);
    logger.warn({ event: "dashboard.detail.unavailable", operation: "booking.get" });
    return null;
  }
}
