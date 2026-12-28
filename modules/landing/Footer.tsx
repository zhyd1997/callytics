import { ArrowUpRight } from "lucide-react"
import Link from "next/link"

import { SITE_CONFIG } from "@/constants/site"

import styles from "./landing.module.css"

const { githubUrl, links, name } = SITE_CONFIG

export function Footer({ year }: { year?: string }) {
  return (
    <footer className={styles.footer}>
      <nav aria-label="Footer">
        <a href={githubUrl} target="_blank" rel="noopener noreferrer">
          GitHub <ArrowUpRight aria-hidden />
        </a>
        <Link href={links.privacy}>Privacy</Link>
        <Link href={links.terms}>Terms</Link>
        <a href={links.contact} target="_blank" rel="noopener noreferrer">
          Contact <ArrowUpRight aria-hidden />
        </a>
      </nav>
      <small>
        © {year} {name}
      </small>
    </footer>
  )
}
