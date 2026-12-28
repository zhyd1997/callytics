import { ArrowUpRight, Moon, Sun } from "lucide-react"
import Image from "next/image"
import Link from "next/link"

import { ModeToggle } from "@/components/mode-toggle"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { SITE_CONFIG } from "@/constants/site"

import type { Access } from "./App"
import styles from "./landing.module.css"

const { githubUrl, links, name } = SITE_CONFIG

function MobileMenu() {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button className={styles.mobile} aria-label="Navigation menu">
          <svg viewBox="0 0 24 24" stroke="currentColor" strokeLinecap="round" aria-hidden>
            <path d="M2 8h20M2 16h20" />
          </svg>
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        className="min-w-44 motion-reduce:animate-none [&_[role=menuitem]]:min-h-11"
      >
        <DropdownMenuItem asChild>
          <Link href={links.overview}>Overview</Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link href={links.privacy}>Privacy</Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link href={links.terms}>Terms</Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <a href={links.contact} target="_blank" rel="noopener noreferrer">
            Contact <ArrowUpRight aria-hidden />
          </a>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

export function LandingHeader({ access }: { access: Access }) {
  return (
    <header className={styles.header}>
      <Link href="/" className={styles.brand}>
        <span className={styles.logo}>
          <Image
            src="/logo/callytics-logo-light.png"
            width={80}
            height={80}
            alt=""
            className="dark:hidden"
          />
          <Image
            src="/logo/callytics-logo-dark.png"
            width={80}
            height={80}
            alt=""
            className="hidden dark:block"
          />
        </span>
        {name}
      </Link>
      <nav aria-label="Main">
        <Link href={links.overview} className={styles.desktop}>
          Overview
        </Link>
        <a
          className={styles.github}
          href={githubUrl}
          aria-label="GitHub"
          target="_blank"
          rel="noopener noreferrer"
        >
          <svg viewBox="0 0 16 16" fill="currentColor" aria-hidden>
            <path d="M8 0a8 8 0 0 0-2.53 15.59c.4.07.55-.17.55-.38v-1.49c-2.23.49-2.7-.95-2.7-.95-.36-.93-.89-1.17-.89-1.17-.73-.5.05-.49.05-.49.8.06 1.23.83 1.23.83.71 1.22 1.87.87 2.33.67.07-.52.28-.87.51-1.07-1.78-.2-3.65-.89-3.65-3.96 0-.87.31-1.59.82-2.15-.08-.2-.35-1.02.08-2.12 0 0 .67-.21 2.2.82a7.65 7.65 0 0 1 4 0c1.53-1.03 2.2-.82 2.2-.82.43 1.1.16 1.92.08 2.12.51.56.82 1.28.82 2.15 0 3.08-1.88 3.75-3.66 3.95.29.25.54.74.54 1.49v2.19c0 .21.15.46.55.38A8 8 0 0 0 8 0Z" />
          </svg>
          <span className={styles.desktop}>GitHub</span>
        </a>
        <ModeToggle>
          <button className={styles.toggle} aria-label="Toggle theme">
            <Moon className="dark:hidden" aria-hidden />
            <Sun className="hidden dark:block" aria-hidden />
          </button>
        </ModeToggle>
        <span className={styles.divider} />
        {access.signedIn ? (
          <Link href="/dashboard">
            Dashboard <ArrowUpRight aria-hidden />
          </Link>
        ) : (
          <button
            disabled={access.pending || access.connecting}
            aria-busy={access.connecting}
            onClick={access.connect}
          >
            Sign in <ArrowUpRight aria-hidden />
          </button>
        )}
        <MobileMenu />
      </nav>
    </header>
  )
}
