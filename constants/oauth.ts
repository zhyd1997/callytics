/**
 * Cal.com OAuth and API Configuration
 * Centralized constants for Cal.com integration
 */

// Provider identification
export const PROVIDER_ID = "calcom"

// Base URLs. CAL_API_BASE_URL may be overridden in isolated test environments.
export const CAL_API_BASE_URL = (process.env.CAL_API_BASE_URL ?? "https://api.cal.com/v2").replace(/\/$/, "")
export const CAL_APP_BASE_URL = (process.env.CAL_APP_BASE_URL ?? "https://app.cal.com").replace(/\/$/, "")

// API versioning
export const BOOKINGS_VERSION = "2026-05-01"
export const EVENT_TYPES_VERSION = "2026-06-12"
export const BOOKING_DETAIL_VERSION = "2026-02-25"
export const SCHEDULES_VERSION = "2024-06-11"
export const CAL_SCHEDULES_ENDPOINT = `${CAL_API_BASE_URL}/schedules`
export const CAL_API_VERSION = "2024-08-13"

// OAuth endpoints
export const CAL_AUTHORIZATION_URL = `${CAL_APP_BASE_URL}/auth/oauth2/authorize`
export const CAL_TOKEN_URL = `${CAL_APP_BASE_URL}/api/auth/oauth/token`
export const CAL_REFRESH_TOKEN_URL = `${CAL_APP_BASE_URL}/api/auth/oauth/refreshToken`

// API endpoints
export const CAL_PROFILE_ENDPOINT = `${CAL_API_BASE_URL}/me`
export const CAL_BOOKINGS_ENDPOINT = "/bookings"
export const CAL_EVENT_TYPES_ENDPOINT = `${CAL_API_BASE_URL}/event-types`
export const CAL_INSIGHTS_KPI_ENDPOINT = `${CAL_API_BASE_URL}/insights/bookings/kpi-stats`
export const CAL_INSIGHTS_TRENDS_ENDPOINT = `${CAL_API_BASE_URL}/insights/bookings/event-trends`
export const CAL_INSIGHTS_DURATION_ENDPOINT = `${CAL_API_BASE_URL}/insights/bookings/average-duration`

// OAuth configuration
export const OAUTH_CALLBACK_PATH = "/api/cal/oauth/callback"
export const DEFAULT_OAUTH_SCOPES = ["BOOKING_READ", "PROFILE_READ", "EVENT_TYPE_READ", "INSIGHTS_READ", "SCHEDULE_READ"]
