import Link from "next/link"

import { SITE_CONFIG } from "@/constants/site"

export const metadata = { title: "Privacy" }

export default function Privacy() {
  return (
    <article className="mx-auto max-w-2xl space-y-6 px-6 py-16 leading-relaxed">
      <p className="text-sm text-muted-foreground">
        <Link href="/" className="underline underline-offset-4">
          Home
        </Link>
      </p>
      <h1 className="font-serif text-4xl tracking-[-0.04em]">Privacy</h1>
      <p>
        When you connect Cal.com, the authorization page asks you to allow Callytics to view your
        personal info, bookings, event types, availability, and user insights. Callytics uses that
        read access to show meeting activity, booking trends, time patterns, and schedule
        utilization.
      </p>
      <p>
        Personal info can include your name, username, email address, avatar, time zone, week start,
        and clock format. Bookings can include titles, times, status, event types, meeting links,
        and attendee email addresses and time zones. Event types, insights, and your default
        schedule provide labels, booking totals, duration averages, and working hours.
      </p>
      <p>
        Callytics stores account information and OAuth tokens to keep your connection active.
        Session records can include your IP address and browser information. A cookie identifies
        your session.
      </p>
      <p>
        Your browser stores your appearance preference. The homepage uses your device’s date for its
        calendar. The site uses Vercel Web Analytics to measure visits.
      </p>
      <p>
        Sign out from the dashboard to end your session. For questions, use the{" "}
        <a className="underline underline-offset-4" href={SITE_CONFIG.links.contact}>
          project issue tracker
        </a>
        . Issues are public. Keep booking details and account information private.
      </p>
    </article>
  )
}
