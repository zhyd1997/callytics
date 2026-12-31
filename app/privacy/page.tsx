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
        When you connect Cal.com, Callytics reads your profile and bookings to show meeting
        activity. Booking details can include attendee names and email addresses, event types, times
        and meeting links.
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
