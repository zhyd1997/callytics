"use client"

import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import { ArrowUpRight, Github, LayoutDashboard, LogOut, Menu, Moon, Sun, X } from "lucide-react"
import { useState, type ReactNode } from "react"
import { toast } from "sonner"

import { BrandMark } from "@/components/BrandMark"
import { ModeToggle } from "@/components/mode-toggle"
import { SITE_CONFIG } from "@/constants/site"
import { authClient } from "@/lib/auth-client"
import { signOut } from "@/lib/auth/sign-out"

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname()
  if (pathname === "/" || pathname === "/dashboard" || pathname === "/demo") return children

  return (
    <div className="min-h-svh bg-background text-foreground">
      <AppHeader />
      <main id="content">{children}</main>
    </div>
  )
}

export function AppHeader() {
  const pathname = usePathname()
  const router = useRouter()
  const { data: session, isPending, error } = authClient.useSession()
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)

  const isDashboardRoute = pathname?.startsWith("/dashboard")
  const isDemoRoute = pathname?.startsWith("/demo")
  const showLogout = isDashboardRoute && session && !isPending && !error
  const showDashboardLink = !showLogout && session && !isPending && !error

  const handleLogout = async () => {
    try {
      await signOut(() => router.push("/"))
    } catch {
      toast.error("Couldn’t sign out. Please try again.")
    }
  }

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-background">
      <div className="mx-auto flex h-16 w-[min(93.2%,1500px)] items-center justify-between gap-3">
        <Link
          href="/"
          className="flex shrink-0 items-center gap-[0.27em] text-[clamp(24px,2vw,32px)] font-extrabold tracking-[-0.045em]"
          onClick={() => setMobileMenuOpen(false)}
        >
          <BrandMark />
          {SITE_CONFIG.name}
        </Link>

        <div className="hidden items-center gap-3 md:flex">
          <ModeToggle>
            <button
              type="button"
              className="relative inline-flex h-11 w-11 items-center justify-center"
              aria-label="Toggle theme"
            >
              <Moon className="h-5 w-5 dark:hidden" aria-hidden />
              <Sun className="hidden h-5 w-5 dark:block" aria-hidden />
            </button>
          </ModeToggle>
          <a
            href={SITE_CONFIG.githubUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-11 items-center gap-2 px-2 text-sm font-medium"
          >
            <Github className="h-4 w-4" aria-hidden />
            GitHub
          </a>
          {showDashboardLink && (
            <Link href="/dashboard" className="inline-flex min-h-11 items-center gap-2 px-2 text-sm font-semibold">
              <LayoutDashboard className="h-4 w-4" aria-hidden />
              Dashboard
            </Link>
          )}
          {showLogout && (
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex min-h-11 items-center gap-2 px-2 text-sm font-semibold"
            >
              <LogOut className="h-4 w-4" aria-hidden />
              Sign out
            </button>
          )}
          {!showLogout && !showDashboardLink && (
            <Link
              href={isDemoRoute ? "/" : "/demo"}
              className="inline-flex min-h-11 items-center gap-2 px-2 text-sm font-semibold"
            >
              {isDemoRoute ? "Home" : "Live demo"}
              <ArrowUpRight className="h-4 w-4" aria-hidden />
            </Link>
          )}
        </div>

        <div className="flex items-center gap-2 md:hidden">
          <ModeToggle>
            <button
              type="button"
              className="relative inline-flex h-11 w-11 items-center justify-center"
              aria-label="Toggle theme"
            >
              <Moon className="h-5 w-5 dark:hidden" aria-hidden />
              <Sun className="hidden h-5 w-5 dark:block" aria-hidden />
            </button>
          </ModeToggle>
          <button
            type="button"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="inline-flex h-11 w-11 items-center justify-center"
            aria-label="Toggle menu"
            aria-expanded={mobileMenuOpen}
            aria-controls="mobile-menu-panel"
          >
            {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {mobileMenuOpen && (
        <div id="mobile-menu-panel" className="border-t border-border md:hidden">
          <div className="mx-auto w-[min(calc(100%-32px),650px)] space-y-1 py-3">
            <a
              href={SITE_CONFIG.githubUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex min-h-11 items-center gap-2 px-2 text-sm font-medium"
              onClick={() => setMobileMenuOpen(false)}
            >
              <Github className="h-4 w-4" aria-hidden />
              GitHub
            </a>
            {showDashboardLink && (
              <Link
                href="/dashboard"
                onClick={() => setMobileMenuOpen(false)}
                className="flex min-h-11 items-center gap-2 px-2 text-sm font-semibold"
              >
                <LayoutDashboard className="h-4 w-4" aria-hidden />
                Dashboard
              </Link>
            )}
            {showLogout && (
              <button
                type="button"
                onClick={() => {
                  handleLogout()
                  setMobileMenuOpen(false)
                }}
                className="flex min-h-11 w-full items-center gap-2 px-2 text-left text-sm font-semibold"
              >
                <LogOut className="h-4 w-4" aria-hidden />
                Sign out
              </button>
            )}
            {!showLogout && !showDashboardLink && (
              <Link
                href={isDemoRoute ? "/" : "/demo"}
                onClick={() => setMobileMenuOpen(false)}
                className="flex min-h-11 items-center gap-2 px-2 text-sm font-semibold"
              >
                {isDemoRoute ? "Home" : "Live demo"}
                <ArrowUpRight className="h-4 w-4" aria-hidden />
              </Link>
            )}
          </div>
        </div>
      )}
    </header>
  )
}
