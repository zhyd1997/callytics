import { useEffect, useRef } from "react"
import { ArrowUpRight } from "lucide-react"
import Link from "next/link"

import { SITE_CONFIG } from "@/constants/site"

import styles from "./landing.module.css"

const { githubUrl, links, name } = SITE_CONFIG

export function Footer({ year }: { year?: string }) {
  const footer = useRef<HTMLElement>(null)

  useEffect(() => {
    const node = footer.current
    if (!node || !("IntersectionObserver" in window)) return

    // Ignore fractional pixels at the fold, including WebKit's initial observation.
    const threshold = 0.01
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting || entry.intersectionRatio < threshold) return
        observer.disconnect()
        node.dataset.reveal = "visible"
      },
      { threshold }
    )
    observer.observe(node)
    node.dataset.reveal = "waiting"
    return () => observer.disconnect()
  }, [])

  return (
    <footer className={styles.footer} ref={footer}>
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
