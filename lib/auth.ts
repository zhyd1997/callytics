import { calProvider } from "@/lib/auth/cal-provider";
import { OAUTH_CALLBACK_PATH } from "@/constants/oauth";
import prisma from "@/lib/prisma";
import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { nextCookies } from "better-auth/next-js";
import { buildAppUrl } from "@/lib/env";

// OAuth configuration with environment variable overrides
const DEFAULT_REDIRECT_URI = buildAppUrl(OAUTH_CALLBACK_PATH);

// Environment variables
const CLIENT_ID = process.env.CAL_COM_CLIENT_ID;
const CLIENT_SECRET = process.env.CAL_COM_CLIENT_SECRET;
const TOKEN_URL = process.env.CAL_OAUTH_TOKEN_ENDPOINT;
const REDIRECT_URI =
  process.env.CAL_OAUTH_REDIRECT_URI ?? DEFAULT_REDIRECT_URI;

if (!CLIENT_ID || !CLIENT_SECRET) {
  throw new Error(
    "`CAL_COM_CLIENT_ID` and `CAL_COM_CLIENT_SECRET` must be configured.",
  );
}

/**
 * @see https://www.better-auth.com/docs/concepts/oauth
 * @see https://cal.com/help/apps-and-integrations/oauth
 */
export const auth = betterAuth({
  database: prismaAdapter(prisma, {
    provider: "postgresql",
  }),
  plugins: [
    calProvider(CLIENT_ID, CLIENT_SECRET, REDIRECT_URI, TOKEN_URL),
    nextCookies(), // make sure this is the last plugin in the array
  ],
});
