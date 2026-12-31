import { genericOAuth } from "better-auth/plugins";
import {
  CAL_AUTHORIZATION_URL,
  CAL_TOKEN_URL,
  DEFAULT_OAUTH_SCOPES,
  PROVIDER_ID,
} from "@/constants/oauth";
import { accountInfo, fetchCalProfile } from "@/lib/dal/calProfile";

export function calProvider(
  clientId: string,
  clientSecret: string,
  redirectURI: string,
  tokenUrl = CAL_TOKEN_URL,
) {
  return genericOAuth({
    config: [
      {
        providerId: PROVIDER_ID,
        clientId,
        clientSecret,
        redirectURI,
        tokenUrl,
        authorizationUrl: CAL_AUTHORIZATION_URL,
        scopes: DEFAULT_OAUTH_SCOPES,
        async getUserInfo(token) {
          return accountInfo(await fetchCalProfile(token.accessToken));
        },
      },
    ],
  });
}
