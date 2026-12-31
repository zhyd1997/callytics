import Link from "next/link"
import { ArrowRight, ArrowUpRight } from "lucide-react"

import type { Access } from "./App"
import { LandingArtwork } from "./LandingArtwork"
import styles from "./hero.module.css"
import type { SceneState } from "./motion/useScene"
import { defaultCopy, type LandingTheme } from "./themes"

type HeroProps = {
  theme: LandingTheme
  scene: SceneState
  access: Access
}

export function Hero({ theme, scene, access }: HeroProps) {
  const { headline, description, arrow } = { ...defaultCopy, ...theme.copy }
  const Arrow = arrow === "right" ? ArrowRight : ArrowUpRight

  return (
    <main id="content" className={styles.hero}>
      <div className={styles.copy}>
        <h1>
          <span>{headline[0]}</span> <span>{headline[1]}</span>
        </h1>
        <p>
          {description[0]} <br />
          {description[1]}
        </p>
        <div className={styles.action} data-arrow={arrow}>
          {access.signedIn ? (
            <Link className={styles.cta} href="/dashboard">
              Open dashboard <Arrow aria-hidden />
            </Link>
          ) : (
            <button
              className={styles.cta}
              disabled={access.pending || access.connecting}
              aria-busy={access.connecting}
              onClick={access.connect}
            >
              {access.connecting ? "Connecting…" : "Connect Cal.com"} <Arrow aria-hidden />
            </button>
          )}
        </div>
      </div>
      <LandingArtwork {...scene} />
    </main>
  )
}
