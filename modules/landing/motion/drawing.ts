export type Context = CanvasRenderingContext2D

export const buffer = (width: number, height: number) => {
  const canvas = document.createElement("canvas")
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext("2d")
  if (!ctx) throw new Error("Canvas unavailable")
  return ctx
}

export const clamp = (value: number) => Math.min(1, Math.max(0, value))
export const smooth = (value: number) => {
  const x = clamp(value)
  return x * x * (3 - 2 * x)
}

export type Sequence = {
  duration: number
  paint: (elapsed: number) => void
}
