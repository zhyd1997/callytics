import { TokenRefreshError } from "@/lib/auth/refresh-token";
import { CalBookingsApiError } from "@/lib/dal/calBookings";
import { CalRequestError } from "@/lib/dal/calProfile";

export function shouldLogDashboardFailure(error: unknown) {
  return !(error instanceof TokenRefreshError && error.recorded);
}

export function classifyDashboardLoadError(error: unknown) {
  const status =
    error instanceof CalRequestError ||
    error instanceof CalBookingsApiError ||
    error instanceof TokenRefreshError
      ? error.status
      : undefined;
  const reconnect =
    status === 401 ||
    status === 403 ||
    (error instanceof TokenRefreshError && (status === 400 || status === 404));

  return {
    status,
    reconnect,
    limited: status === 429,
    code:
      error instanceof CalRequestError ||
      error instanceof CalBookingsApiError ||
      error instanceof TokenRefreshError
        ? error.code
        : undefined,
  };
}
