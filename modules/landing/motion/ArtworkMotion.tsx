import { useEffect, useMemo, useRef, useState, type ReactNode } from "react"

import styles from "./artworkMotion.module.css"
import { paperGeometry, paperOutline, polygon } from "./geometry"
import { Details } from "./Details"
import type { Scene } from "./useScene"
import type { Sequence } from "./drawing"

type Props = {
  scene: Scene
  off: boolean
  children: ReactNode
}

export function ArtworkMotion({ scene, off, children }: Props) {
  const {
    theme: { artwork },
    surface,
    image,
  } = scene
  const mobile = surface === artwork.mobile
  const paper = useMemo(
    () => (artwork.type === "calendar" ? paperGeometry(mobile, !!artwork.lunarDates) : null),
    [artwork, mobile]
  )
  const { width, height } = surface
  const outline = paper
    ? paperOutline(paper)
    : mobile
    ? [
        [35, 480],
        [94, 90],
        [210, 110],
        [285, 40],
        [360, 48],
        [422, 110],
        [550, 90],
        [490, 510],
      ]
    : [
        [57, 680],
        [170, 100],
        [346, 125],
        [445, 37],
        [562, 36],
        [691, 131],
        [890, 103],
        [777, 728],
      ]
  const clipPath = polygon(width, height, outline)
  const root = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const [playing, setPlaying] = useState(scene.play)
  const [visible, setVisible] = useState(true)
  const drag = useRef<{ x: number; y: number } | null>(null)
  const busy = playing && !off

  useEffect(() => {
    const node = root.current
    if (!node) return
    let inView = true
    const update = () => {
      const show = inView && !document.hidden
      setVisible(show)
      if (!show) setPlaying(false)
    }
    const observer = new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting
      update()
    })
    observer.observe(node)
    document.addEventListener("visibilitychange", update)
    return () => {
      observer.disconnect()
      document.removeEventListener("visibilitychange", update)
    }
  }, [off])

  useEffect(() => {
    const node = root.current
    if (!playing) return
    if (off || !node) {
      const cancel = window.setTimeout(() => setPlaying(false), 0)
      return () => clearTimeout(cancel)
    }
    let frame = 0
    let stopped = false
    const finish = () => {
      if (!stopped) setPlaying(false)
    }
    const run = async () => {
      const ctx = canvas.current?.getContext("2d")
      if (!ctx || off || document.hidden) return finish()
      let sequence: Sequence
      if (paper) {
        const svg = node.querySelector("svg")
        if (!svg) return finish()
        const { pageTurn } = await import("./pageTurn")
        if (stopped) return
        sequence = await pageTurn(ctx, image, paper, svg, mobile)
      } else {
        const { unfold } = await import("./paperCut")
        if (stopped) return
        sequence = unfold(ctx, image, mobile)
      }
      if (stopped) return
      node.dataset.ready = "true"
      const start = performance.now() + (artwork.type === "calendar" ? 150 : 0)
      const tick = (now: number) => {
        if (stopped) return
        try {
          const elapsed = Math.max(0, now - start)
          if (elapsed >= sequence.duration) return finish()
          sequence.paint(elapsed)
          frame = requestAnimationFrame(tick)
        } catch {
          finish()
        }
      }
      tick(start)
    }
    void run().catch(finish)
    const fallback = window.setTimeout(finish, 4000)
    return () => {
      stopped = true
      delete node.dataset.ready
      cancelAnimationFrame(frame)
      window.clearTimeout(fallback)
    }
  }, [artwork, image, mobile, playing, off, paper])

  if (off) return null
  const margin = paper ? Math.ceil(height * 0.24) : 0
  return (
    <div
      className={styles.mechanism}
      ref={root}
      data-running={busy || undefined}
      data-visible={visible}
    >
      {busy && (
        <>
          <div className={styles.template} aria-hidden>
            {children}
          </div>
          <canvas
            aria-hidden
            ref={canvas}
            width={width}
            height={height + margin}
            style={{ height: `${(100 * (height + margin)) / height}%` }}
          />
        </>
      )}
      <Details scene={scene} paper={paper} />
      <button
        type="button"
        aria-label={paper ? "Replay calendar page turn" : "Replay pop-up card"}
        aria-disabled={busy}
        className={styles.replay}
        style={{ clipPath }}
        onPointerMove={(e) => {
          if (
            busy ||
            e.pointerType !== "mouse" ||
            !window.matchMedia("(hover: hover) and (pointer: fine)").matches
          )
            return
          const x = e.nativeEvent.offsetX / e.currentTarget.clientWidth
          const y = e.nativeEvent.offsetY / e.currentTarget.clientHeight
          const el = root.current
          if (!el) return
          if (paper) {
            const distance = Math.hypot(
              x * width - (paper.right + paper.drift + paper.growth),
              y * height - paper.bottom - paper.slope
            )
            el.style.setProperty("--curl", String(Math.max(0, 1 - distance / 140)))
          } else {
            el.style.setProperty("--shine", `${(1 - x) * 100}%`)
          }
        }}
        onPointerLeave={() => root.current?.style.removeProperty("--curl")}
        onPointerDown={(e) => {
          drag.current = { x: e.clientX, y: e.clientY }
        }}
        onPointerCancel={() => {
          drag.current = null
        }}
        onClick={(e) => {
          const start = drag.current
          if (e.detail && (!start || Math.hypot(start.x - e.clientX, start.y - e.clientY) > 10))
            return
          if (!busy) setPlaying(true)
        }}
      />
    </div>
  )
}
