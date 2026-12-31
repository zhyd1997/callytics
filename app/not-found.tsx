import Link from "next/link"

export default function NotFound() {
  return (
    <div className="mx-auto flex min-h-[calc(100svh-4rem)] max-w-lg flex-col justify-center gap-6 px-6 py-16">
      <h1 className="font-serif text-4xl tracking-[-0.04em]">Page not found</h1>
      <p className="text-muted-foreground">
        That address is not part of Callytics. Return home or open the demo dashboard.
      </p>
      <div className="flex flex-wrap gap-4">
        <Link href="/" className="inline-flex min-h-11 items-center font-semibold underline underline-offset-4">
          Home
        </Link>
        <Link href="/demo" className="inline-flex min-h-11 items-center font-semibold underline underline-offset-4">
          Demo
        </Link>
      </div>
    </div>
  )
}
