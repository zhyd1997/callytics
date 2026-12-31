import { z } from "zod";
import { bookingQuery } from "./bookings";

export type { Booking } from "./bookings";
export const overviewQuery = bookingQuery
  .pick({ afterStart: true, beforeEnd: true, status: true })
  .required({ afterStart: true, beforeEnd: true });
export type OverviewQuery = z.infer<typeof overviewQuery>;
