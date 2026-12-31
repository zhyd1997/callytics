import { CAL_REFRESH_TOKEN_URL, PROVIDER_ID } from "@/constants/oauth";
import prisma from "@/lib/prisma";
import { z } from "zod";
import { ErrorCode, type ErrorCode as ErrorCodeName } from "@/lib/errors";
import { createLogger } from "@/lib/logger/server";

/**
 * Buffer time before token expiry to trigger refresh (5 minutes in milliseconds)
 */
const TOKEN_EXPIRY_BUFFER_MS = 5 * 60 * 1000;

/**
 * Default token expiry time if not provided by Cal.com (30 minutes in seconds)
 * @see https://cal.com/help/apps-and-integrations/oauth#refresh-token-request
 */
const DEFAULT_TOKEN_EXPIRY_SECONDS = 30 * 60;

const REFRESH_TIMEOUT_MS = 15000;

/**
 * Zod schema for validating Cal.com refresh token response
 */
const refreshTokenResponseSchema = z.object({
  access_token: z.string(),
  refresh_token: z.string().optional(),
  expires_in: z.number().optional(),
  token_type: z.string().optional(),
});

/**
 * Response from Cal.com refresh token endpoint
 */
export type RefreshTokenResponse = z.infer<typeof refreshTokenResponseSchema>;

const authLogger = createLogger({ module: "auth", provider: "calcom" });

/**
 * Error thrown when token refresh fails
 */
export class TokenRefreshError extends Error {
  readonly status?: number;
  readonly details?: unknown;
  readonly code: ErrorCodeName;
  readonly durationMs?: number;
  readonly upstreamStatus?: number;
  recorded = false;

  constructor(
    message: string,
    status?: number,
    details?: unknown,
    code: ErrorCodeName = ErrorCode.OAUTH_REFRESH_FAILED,
    durationMs?: number,
    upstreamStatus?: number,
  ) {
    super(message);
    this.name = "TokenRefreshError";
    this.status = status;
    this.details = details;
    this.code = code;
    this.durationMs = durationMs;
    this.upstreamStatus = upstreamStatus;
  }
}

const logRefreshFailure = (error: TokenRefreshError): void => {
  error.recorded = true;
  authLogger.error({
    event: "auth.token.refresh.failed",
    code: error.code,
    ...(typeof error.status === "number" && { status: error.status }),
    ...(typeof error.upstreamStatus === "number" && { upstreamStatus: error.upstreamStatus }),
    ...(typeof error.durationMs === "number" && { durationMs: error.durationMs }),
    errorClass: error.name,
  });

  if (
    error.code === ErrorCode.OAUTH_ACCOUNT_NOT_FOUND ||
    error.code === ErrorCode.OAUTH_ACCESS_TOKEN_MISSING ||
    error.code === ErrorCode.OAUTH_REFRESH_TOKEN_MISSING ||
    error.code === ErrorCode.OAUTH_REFRESH_TOKEN_EXPIRED
  ) {
    authLogger.warn({
      event: "auth.reauthentication.required",
      code: error.code,
      ...(typeof error.status === "number" && { status: error.status }),
    });
  }
};

/**
 * Refreshes the Cal.com access token using the refresh token
 *
 * Calls Cal.com's refresh token endpoint and updates the database with new tokens.
 * This is typically called automatically by `getValidAccessToken()`, but can be
 * called directly if you need to force a token refresh.
 *
 * @example
 * ```typescript
 * try {
 *   await refreshCalAccessToken(userId);
 * } catch (error) {
 *   if (error instanceof TokenRefreshError) {
 *     // Handle refresh error (e.g., prompt user to re-authenticate)
 *   }
 * }
 * ```
 *
 * @param userId - The user ID to refresh the token for
 * @returns The new access token and optionally a new refresh token
 * @throws TokenRefreshError if the refresh fails
 */
export async function refreshCalAccessToken(
  userId: string
): Promise<RefreshTokenResponse> {
  const started = Date.now();
  authLogger.info({
    event: "auth.token.refresh.started",
    operation: "token.refresh",
    method: "POST",
    endpoint: "oauth.refresh",
  });

  try {
    // Get the user's account with the refresh token
    const account = await prisma.account.findFirst({
      where: {
        userId,
        providerId: PROVIDER_ID,
      },
      select: {
        id: true,
        refreshToken: true,
        refreshTokenExpiresAt: true,
      },
    });

    if (!account) {
      throw new TokenRefreshError(
        "No Cal.com account found for user",
        404,
        undefined,
        ErrorCode.OAUTH_ACCOUNT_NOT_FOUND,
        Date.now() - started,
      );
    }

    if (!account.refreshToken) {
      throw new TokenRefreshError(
        "No refresh token available for user",
        400,
        undefined,
        ErrorCode.OAUTH_REFRESH_TOKEN_MISSING,
        Date.now() - started,
      );
    }

    // Check if refresh token is expired
    if (account.refreshTokenExpiresAt && account.refreshTokenExpiresAt < new Date()) {
      throw new TokenRefreshError(
        "Refresh token has expired",
        401,
        undefined,
        ErrorCode.OAUTH_REFRESH_TOKEN_EXPIRED,
        Date.now() - started,
      );
    }

    // Get client credentials from environment
    const clientId = process.env.CAL_COM_CLIENT_ID;
    const clientSecret = process.env.CAL_COM_CLIENT_SECRET;

    if (!clientId || !clientSecret) {
      throw new TokenRefreshError(
        "Cal.com OAuth credentials not configured",
        500,
        undefined,
        ErrorCode.OAUTH_CONFIGURATION_ERROR,
        Date.now() - started,
      );
    }

    // Call Cal.com refresh token endpoint
    const params = new URLSearchParams({
      client_id: clientId,
      client_secret: clientSecret,
      grant_type: "refresh_token",
    });

    let response: Response;
    try {
      response = await fetch(CAL_REFRESH_TOKEN_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded",
          "Authorization": `Bearer ${account.refreshToken}`,
        },
        body: params.toString(),
        signal: AbortSignal.timeout(REFRESH_TIMEOUT_MS),
      });
    } catch {
      throw new TokenRefreshError(
        "Failed to refresh access token",
        502,
        undefined,
        ErrorCode.OAUTH_REFRESH_FAILED,
        Date.now() - started,
      );
    }

    if (!response.ok) {
      throw new TokenRefreshError(
        "Failed to refresh access token",
        response.status,
        undefined,
        ErrorCode.OAUTH_REFRESH_FAILED,
        Date.now() - started,
        response.status,
      );
    }

    // Parse and validate the response
    let rawData: unknown;
    try {
      rawData = await response.json();
    } catch (error) {
      throw new TokenRefreshError(
        error instanceof SyntaxError
          ? "Invalid refresh token response format"
          : "Failed to refresh access token",
        error instanceof SyntaxError ? 500 : 502,
        undefined,
        error instanceof SyntaxError
          ? ErrorCode.OAUTH_REFRESH_INVALID_RESPONSE
          : ErrorCode.OAUTH_REFRESH_FAILED,
        Date.now() - started,
        response.status,
      );
    }

    const parseResult = refreshTokenResponseSchema.safeParse(rawData);

    if (!parseResult.success) {
      throw new TokenRefreshError(
        "Invalid refresh token response format",
        500,
        undefined,
        ErrorCode.OAUTH_REFRESH_INVALID_RESPONSE,
        Date.now() - started,
        response.status,
      );
    }

    const data = parseResult.data;

    // Update the account with new tokens
    // Use default expiry of 30 minutes if not provided by Cal.com
    if (typeof data.expires_in !== "number") {
      authLogger.info({
        event: "auth.token.expiry.fallback_used",
        operation: "token.refresh",
        reason: "expires_in_omitted",
      });
    }

    const expiresInSeconds = data.expires_in ?? DEFAULT_TOKEN_EXPIRY_SECONDS;
    const expiresAt = new Date(Date.now() + expiresInSeconds * 1000);

    try {
      await prisma.account.update({
        where: {
          id: account.id,
        },
        data: {
          accessToken: data.access_token,
          accessTokenExpiresAt: expiresAt,
          // Update refresh token if a new one is provided
          ...(data.refresh_token && { refreshToken: data.refresh_token }),
        },
      });
    } catch {
      throw new TokenRefreshError(
        "Failed to persist refreshed tokens",
        500,
        undefined,
        ErrorCode.OAUTH_TOKEN_PERSIST_FAILED,
        Date.now() - started,
      );
    }

    authLogger.info({
      event: "auth.token.refresh.succeeded",
      operation: "token.refresh",
      durationMs: Date.now() - started,
    });

    return data;
  } catch (error) {
    if (error instanceof TokenRefreshError) {
      logRefreshFailure(error);
      throw error;
    }
    const wrapped = new TokenRefreshError(
      "Unexpected error during token refresh",
      500,
      undefined,
      ErrorCode.OAUTH_REFRESH_FAILED,
      Date.now() - started,
    );
    logRefreshFailure(wrapped);
    throw wrapped;
  }
}

/**
 * Gets a valid access token for the user, refreshing if necessary
 *
 * This function automatically handles token expiration by:
 * 1. Checking if the current token is expired or will expire within 5 minutes
 * 2. Refreshing the token if needed using the refresh token
 * 3. Updating the database with new tokens
 * 4. Returning a valid access token
 *
 * @example
 * ```typescript
 * // In a server action
 * const accessToken = await getValidAccessToken(userId);
 * const response = await fetch('https://api.cal.com/v2/bookings', {
 *   headers: { Authorization: `Bearer ${accessToken}` }
 * });
 * ```
 *
 * @param userId - The user ID to get the access token for
 * @returns The valid access token
 * @throws TokenRefreshError if unable to get a valid token
 */
export async function getValidAccessToken(
  userId: string
): Promise<string> {
  // Get the user's account
  const account = await prisma.account.findFirst({
    where: {
      userId,
      providerId: PROVIDER_ID,
    },
    select: {
      accessToken: true,
      accessTokenExpiresAt: true,
    },
  });

  if (!account) {
    const error = new TokenRefreshError(
      "No Cal.com account found for user",
      404,
      undefined,
      ErrorCode.OAUTH_ACCOUNT_NOT_FOUND,
    );
    authLogger.warn({
      event: "auth.reauthentication.required",
      code: error.code,
      status: 404,
    });
    throw error;
  }

  if (!account.accessToken) {
    const error = new TokenRefreshError(
      "No access token available for user",
      400,
      undefined,
      ErrorCode.OAUTH_ACCESS_TOKEN_MISSING,
    );
    authLogger.warn({
      event: "auth.reauthentication.required",
      code: error.code,
      status: 400,
    });
    throw error;
  }

  // Check if token is expired or will expire soon
  // Cal.com defaults to 30-minute expiry if not specified, which we set during refresh
  const isExpired = account.accessTokenExpiresAt
    ? account.accessTokenExpiresAt.getTime() - Date.now() < TOKEN_EXPIRY_BUFFER_MS
    : true;

  if (isExpired) {
    // Token is expired or about to expire, refresh it
    const refreshResult = await refreshCalAccessToken(userId);
    return refreshResult.access_token;
  }

  return account.accessToken;
}
