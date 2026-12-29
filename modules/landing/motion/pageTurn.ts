import { buffer, clamp, smooth, type Context, type Sequence } from "./drawing"
import type { Paper } from "./geometry"

const printImage = async (svg: SVGSVGElement, width: number, height: number) => {
  const copy = svg.cloneNode(true) as SVGSVGElement
  copy.setAttribute("width", String(width))
  copy.setAttribute("height", String(height))
  copy.style.fontFamily = "Helvetica Neue, Arial, sans-serif"
  const label = copy.querySelector("text[lang]")
  if (label) {
    label.setAttribute("font-family", "Kaiti SC, STKaiti, KaiTi, Songti SC, serif")
    label.setAttribute("font-weight", "700")
  }
  const image = new Image()
  image.src =
    "data:image/svg+xml;charset=utf-8," +
    encodeURIComponent(new XMLSerializer().serializeToString(copy))
  await image.decode()
  return image
}

// Unproject the sloping photograph into paper coordinates before bending it.
const textures = (image: HTMLImageElement, ink: HTMLImageElement, p: Paper) => {
  const { left, right, top, bottom, drift, slope, growth } = p
  const width = right - left
  const height = bottom - top
  const face = buffer(image.naturalWidth, image.naturalHeight)
  face.drawImage(image, 0, 0)
  for (const x of p.rings) {
    face.drawImage(image, x - 26, top + 60, 56, 56, x - 26, top, 56, 56)
  }
  if (!p.foil)
    face.drawImage(image, left + 20, bottom - 55, 40, 45, left + drift, bottom - 37, 40, 45)
  const sheet = buffer(width, height)
  const sample = () => {
    sheet.resetTransform()
    for (let row = 0; row < height; row++) {
      const f = row / height
      const w = width + growth * f
      sheet.save()
      sheet.beginPath()
      sheet.rect(0, row, width, 1)
      sheet.clip()
      sheet.setTransform(width / w, (-slope * f) / w, 0, 1, 0, row)
      sheet.drawImage(face.canvas, -(left + drift * f), -(top + row))
      sheet.restore()
    }
  }
  sample()
  const reverse = buffer(width, height)
  reverse.drawImage(sheet.canvas, 0, 0)
  face.drawImage(ink, 0, 0)
  sample()
  return { front: sheet.canvas, back: reverse.canvas, width, height }
}

const restoreRings = (ctx: Context, image: HTMLImageElement, p: Paper) => {
  for (const x of p.rings) {
    ctx.save()
    ctx.translate(x, p.top + 31 * p.radius)
    ctx.scale(p.radius, p.radius)
    const loop = new Path2D(
      "M-10 3C-22 -27 -11 -74 5 -84Q19 -94 32 -79C11 -88 -5 -51 5 -10Q15 3 5 9Q-6 14 -10 3"
    )
    ctx.clip(loop)
    ctx.scale(1 / p.radius, 1 / p.radius)
    ctx.drawImage(image, -x, -p.top - 31 * p.radius)
    ctx.restore()
  }
}

export const pageTurn = async (
  ctx: Context,
  image: HTMLImageElement,
  paper: Paper,
  svg: SVGSVGElement,
  mobile: boolean
): Promise<Sequence> => {
  const ink = await printImage(svg, image.naturalWidth, image.naturalHeight)
  const { front, back, width, height } = textures(image, ink, paper)
  const { left, top, drift, slope, growth } = paper
  const pivot = 31 * paper.radius
  const strips = 80
  const step = (height - pivot) / strips
  const margin = ctx.canvas.height - image.naturalHeight
  const duration = 1260
  const lit = buffer(width, height)
  return {
    duration,
    paint(elapsed) {
      const t = clamp(elapsed / duration)
      const bend = Math.sin(Math.PI * smooth(t / 0.88))
      const rotation = Math.PI * smooth((t - 0.08) / 0.8)
      const lift = smooth(t / 0.42)
      const reverse = rotation > Math.PI * 0.51
      lit.drawImage(reverse ? back : front, 0, 0)
      const lighting = lit.createLinearGradient(0, 0, 0, height)
      lighting.addColorStop(0, `rgba(80,49,25,${bend * 0.26})`)
      lighting.addColorStop(0.68, `rgba(80,49,25,${bend * 0.06})`)
      lighting.addColorStop(1, `rgba(255,250,230,${lift * 0.32})`)
      lit.fillStyle = lighting
      lit.fillRect(0, 0, width, height)
      const settle = smooth((t - 0.72) / 0.14)
      ctx.resetTransform()
      ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height)
      ctx.translate(0, margin)
      ctx.save()
      ctx.beginPath()
      ctx.moveTo(left, top)
      ctx.lineTo(left + width, top)
      ctx.lineTo(left + width + drift + growth, top + height + slope)
      ctx.lineTo(left + drift, top + height)
      ctx.closePath()
      ctx.clip()
      const shade = ctx.createLinearGradient(0, top, 0, top + height)
      shade.addColorStop(0, `rgba(49,24,12,${bend * 0.3})`)
      shade.addColorStop(1, `rgba(49,24,12,${bend * 0.09})`)
      ctx.fillStyle = shade
      ctx.fillRect(0, top, image.naturalWidth, height + slope)
      ctx.restore()

      const backFold = smooth((t - 0.56) / 0.38)
      const hinge = top + pivot - 45 * paper.radius * smooth((t - 0.33) / 0.36)
      const center = left + width / 2 + (drift * pivot) / height
      const start = -pivot / step
      const scaleY = 1 - (mobile ? 0.74 : 0.58) * smooth((t - 0.415) / 0.22)
      let y = start * step * Math.cos(rotation)
      let z = 0
      for (let i = start; i < strips; i++) {
        const f = Math.max(i / strips, 0)
        const row = pivot + i * step
        const angle = rotation + bend * (0.95 * f * f - 0.1)
        const dy = step * Math.cos(angle)
        const dz = step * Math.sin(angle)
        const perspective = 1 + (0.18 * z) / height - 0.12 * backFold * f
        const projected = hinge + y * scaleY + backFold * f * height * 0.85
        const h = dy * scaleY + backFold * step * 0.85
        if (backFold > 0 && projected > top + 2) break
        const w = (width + (growth * row) / height) * perspective
        const x = center - (width * perspective) / 2 + (drift * y) / height + z * 0.06
        const tilt = (slope * (pivot + y)) / height
        ctx.setTransform(
          w / width,
          tilt / width,
          ((drift * dy) / height + dz * 0.06) / step,
          h / step,
          x,
          projected + margin
        )
        const blank = Math.cos(angle) < 0 && !reverse
        const overlap = Math.min(3, 1.1 / Math.max(Math.abs(h / step), 0.25))
        ctx.drawImage(
          blank ? back : lit.canvas,
          0,
          row,
          width,
          step + overlap,
          0,
          0,
          width,
          step + overlap
        )
        y += dy
        z += dz
      }
      ctx.setTransform(1, 0, 0, 1, 0, margin)
      restoreRings(ctx, image, paper)
      ctx.canvas.style.opacity = String(1 - settle)
    },
  }
}
