import Link from "next/link"

import { SITE_CONFIG } from "@/constants/site"

export const metadata = { title: "Terms" }

export default function Terms() {
  return (
    <article className="mx-auto max-w-2xl space-y-6 px-6 py-16 leading-relaxed">
      <p className="text-sm text-muted-foreground">
        <Link href="/" className="underline underline-offset-4">
          Home
        </Link>
      </p>
      <h1 className="font-serif text-4xl tracking-[-0.04em]">Terms of use</h1>
      <p>
        Connect only a Cal.com account you have permission to use. Keep meeting links and attendee
        information private when sharing reports.
      </p>
      <p>
        The demo uses sample bookings. The connected dashboard summarizes bookings returned by
        Cal.com. Filters, time zones and the number of bookings available can affect totals. Check
        Cal.com for the latest schedule and individual booking details.
      </p>
      <p>
        You can report a problem on the{" "}
        <a className="underline underline-offset-4" href={SITE_CONFIG.links.contact}>
          project issue tracker
        </a>
        . Please remove personal details from screenshots before posting.
      </p>
    </article>
  )
}
