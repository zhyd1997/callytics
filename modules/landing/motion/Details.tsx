import { useEffect, useRef } from "react"

import styles from "./artworkMotion.module.css"
import type { Paper } from "./geometry"
import type { Scene } from "./useScene"

type Props = { scene: Scene; paper: Paper | null }

export function Details({ scene, paper }: Props) {
  const foil = useRef<HTMLCanvasElement>(null)
  const {
    surface: { width, height },
    image,
  } = scene
  const mobile = scene.surface === scene.theme.artwork.mobile

  useEffect(() => {
    const ctx = foil.current?.getContext("2d", { willReadFrequently: true })
    if (!ctx || (paper && !paper.foil)) return
    const [x, y, w, h] = paper?.foil ?? (mobile ? [48, 348, 454, 153] : [78, 482, 719, 235])
    ctx.drawImage(image, x, y, w, h, 0, 0, w, h)
    const mask = ctx.getImageData(0, 0, w, h)
    const pixels = mask.data
    for (let i = 0; i < pixels.length; i += 4) {
      const gold = pixels[i + 1] - Math.max(90, pixels[i + 2])
      pixels[i + 3] = Math.max(0, gold - 12) * 4
      pixels[i] = 255
      pixels[i + 1] = 252
      pixels[i + 2] = 218
    }
    ctx.clearRect(0, 0, width, height)
    ctx.putImageData(mask, x, y)
  }, [image, width, height, mobile, paper])

  const cornerX = paper && paper.right + paper.drift + paper.growth
  const cornerY = paper && paper.bottom + paper.slope
  return (
    <>
      {(!paper || paper.foil) && (
        <canvas ref={foil} aria-hidden width={width} height={height} className={styles.foil} />
      )}
      {paper && (
        <svg aria-hidden viewBox={`0 0 ${width} ${height}`}>
          <defs>
            <linearGradient id="fold" x1="15%" x2="90%" y1="30%" y2="92%">
              <stop stopColor="#f2e4d2" />
              <stop offset=".48" stopColor="#fffaf3" />
              <stop offset="1" stopColor="#ad9074" />
            </linearGradient>
            <linearGradient id="bud" x2="75%" y2="95%">
              <stop stopColor="#ff9275" />
              <stop offset=".5" stopColor="#cb241d" />
              <stop offset="1" stopColor="#7d0604" />
            </linearGradient>
          </defs>
          {paper.rings.map((x) => (
            <g
              key={x}
              transform={`translate(${x},${paper.top + 31 * paper.radius}) scale(${paper.radius})`}
            >
              <path
                className={styles.glint}
                d="M-5 0C-23 -37 0 -100 23 -81"
                stroke="#fff6d9"
                strokeWidth="4"
                strokeLinecap="round"
                fill="none"
              />
            </g>
          ))}
          <g transform={`translate(${cornerX},${cornerY})`}>
            <g className={styles.corner}>
              <path d="M-58 -2 Q0 -1 6 -66 Q-54 -20 -58 -2" fill="#6a3929" opacity=".22" />
              <path d="M-58 -2 Q-11 -9 6 -66 Q-6 -38 -22 -36 Q-47 -31 -58 -2" fill="url(#fold)" />
            </g>
          </g>
          {paper.blossoms?.map(([x, y]) => (
            <g key={x} transform={`translate(${x} ${y})`}>
              <path
                className={styles.petal}
                fill="url(#bud)"
                d="M0 0Q-19 -6 -10 -15 Q-3 -20 0 -15 Q8 -13 0 0Z"
              />
            </g>
          ))}
        </svg>
      )}
    </>
  )
}
