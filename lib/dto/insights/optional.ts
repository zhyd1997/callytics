import "server-only";
import { CalRequestError } from "@/lib/dal/calProfile";
import { createLogger } from "@/lib/logger/server";

const insightsLogger = createLogger({ module: "insights", provider: "calcom" });

export function logOptional<A extends unknown[], T>(label: string, load: (...args: A) => Promise<T>) {
  return async (...args: A) => {
    try {
      return await load(...args);
    } catch (error) {
      const status = error instanceof CalRequestError ? error.status : undefined;
      if (status === 401 || status === 403 || status === 404) {
        insightsLogger.warn({
          event: "insights.endpoint.unavailable",
          operation: label,
          endpoint: label.split(".")[0],
          status,
          reason: "permission-or-missing",
        });
      } else {
        insightsLogger.warn({
          event: "insights.endpoint.failed",
          operation: label,
          endpoint: label.split(".")[0],
          ...(typeof status === "number" && { status }),
          reason: "fallback",
        });
      }
      throw error;
    }
  };
}
