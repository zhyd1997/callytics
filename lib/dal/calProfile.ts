import { CAL_PROFILE_ENDPOINT } from "@/constants/oauth";
import { profilePayload, type CalProfile } from "@/lib/types/cal";

export class CalRequestError extends Error {
  constructor(readonly status: number) {
    super("Cal.com request failed");
  }
}

export async function getCalJson(
  url: string,
  accessToken: string,
  fetchImpl: typeof fetch,
  version?: string,
) {
  const response = await fetchImpl(url, {
    headers: {
      Authorization: `Bearer ${accessToken}`,
      Accept: "application/json",
      ...(version && { "cal-api-version": version }),
    },
    signal: AbortSignal.timeout(15000),
    cache: "no-store",
    redirect: "error",
  });
  if (!response.ok) throw new CalRequestError(response.status);
  return response.json() as Promise<unknown>;
}

export async function fetchCalProfile(accessToken?: string, fetchImpl = fetch) {
  if (!accessToken) throw new CalRequestError(401);
  const result = profilePayload.safeParse(
    await getCalJson(CAL_PROFILE_ENDPOINT, accessToken, fetchImpl),
  );
  if (!result.success) throw new CalRequestError(502);
  return result.data.data;
}

export const accountInfo = (profile: CalProfile) => ({
  id: String(profile.id),
  name: profile.name || profile.username || undefined,
  email: profile.email ?? undefined,
  image: profile.avatarUrl || undefined,
  emailVerified: true,
});
