import { buffer, clamp, smooth, type Context, type Sequence } from "./drawing"

const goat = `M256 449 Q255 428 274 419 L312 361 Q315 352 326 353 Q354 351 360 330
Q360 301 370 288 Q342 309 335 296 L353 294 Q328 294 321 275 L336 284 Q317 265 326 253 L335 270 Q325 251 343 241 Q337 264 353 270 Q369 280 386 262 Q412 236 460 239 Q537 246 567 205 L545 218 Q584 197 574 157 Q546 169 526 152 Q546 147 561 132
C463 104 513 198 440 181 C379 152 459 37 555 76 Q580 83 596 110 Q614 102 625 116 Q638 119 660 121 Q676 123 668 134 Q680 152 654 155 Q647 175 669 191 L659 188 Q672 200 664 213 Q659 199 648 196 Q627 191 636 164 Q611 173 646 226 L629 215 L646 242 L636 235 Q648 254 636 276 L673 267 Q694 264 695 289 Q703 339 667 352 Q649 370 627 371 Q627 346 644 344 Q662 320 663 299 Q657 294 625 316 Q597 334 584 324 Q554 350 480 345 Q449 409 389 402 L379 386 Q351 386 311 459 L288 458 Q289 442 305 438 Q328 411 339 377 Q325 374 287 424 Q278 444 256 449Z
M435 152 C443 110 507 85 558 107 Q482 88 472 153 C475 184 435 179 435 152Z
M672 302 L685 296 Q685 321 672 334Z`

const panels = {
  back: "M155 444 Q148 334 170 128 Q174 91 211 98 L525 154 L852 103 Q897 98 884 151 L837 474 L164 491Z",
  rear: "M166 485 Q194 291 327 360 Q382 317 439 388 Q520 368 577 420 Q699 326 721 439 Q797 423 820 500 L194 625Z",
  clouds:
    "M137 468 C148 362 241 392 257 421 Q238 485 301 471 Q356 420 431 487 Q432 432 485 434 Q522 353 602 417 Q655 405 667 456 Q719 444 739 482 Q777 474 801 514 L733 577 H221Z",
  front: "M56 681 L123 466 L374 495 C375 568 495 572 507 501 L824 495 L779 729Z",
  base: "M123 466 L838 471 L879 662 L708 663 L687 610 L191 555Z",
}

const branches = [
  {
    path: "M167 424 Q143 294 270 289 M175 321 Q211 279 217 233 Q290 204 325 204 L379 165 M234 231 Q260 206 270 176 M264 289 L305 306",
    flowers: [
      [215, 236, 32],
      [264, 288, 25],
      [270, 176, 26],
      [325, 201, 25],
    ],
  },
  {
    path: "M697 466 Q746 390 790 344 Q827 312 822 272 M740 389 L805 386",
    flowers: [
      [736, 378, 28],
      [789, 336, 26],
    ],
  },
]

const envelope = (mobile: boolean) =>
  mobile ? "M35 482 L68 329 L229 343 C231 397 304 402 316 346 L515 347 L487 510Z" : panels.front

type Layer = {
  canvas: HTMLCanvasElement
  x: number
  y: number
  pivot: number
  start: number
  duration: number
}

const layers = (image: HTMLImageElement, mobile: boolean) => {
  const { naturalWidth: width, naturalHeight: height } = image
  const stack: Layer[] = []
  const sx = mobile ? 0.64 : 1
  const sy = mobile ? 0.665 : 1
  const tx = mobile ? -17 : 0
  const ty = mobile ? 20 : 0
  const make = (pivot: number, start: number, duration: number, native = false) => {
    const ctx = buffer(width, height)
    if (!native) ctx.setTransform(sx, 0, 0, sy, tx, ty)
    stack.push({
      canvas: ctx.canvas,
      x: 0,
      y: 0,
      pivot: native ? pivot : pivot * sy + ty,
      start,
      duration,
    })
    return ctx
  }
  const photo = (ctx: Context, path: Path2D) => {
    ctx.save()
    ctx.clip(path, "evenodd")
    ctx.resetTransform()
    ctx.drawImage(image, 0, 0)
    ctx.restore()
  }
  // Mirror the grain at the boundaries to keep the reconstructed folds seamless.
  const texture = (x: number, y: number, w: number, h: number) => {
    const tile = buffer(2 * w, 2 * h)
    for (const dx of [-1, 1])
      for (const dy of [-1, 1]) {
        tile.setTransform(dx, 0, 0, dy, w, h)
        tile.drawImage(image, tx + x * sx, ty + y * sy, w * sx, h * sy, 0, 0, w, h)
      }
    return tile.createPattern(tile.canvas, "repeat")
  }
  const stock = texture(383, 184, 30, 38)
  const fabric = texture(188, 130, 36, 47)
  const red = (ctx: Context, path: Path2D) => {
    ctx.save()
    ctx.clip(path)
    ctx.fillStyle = "#bc1613"
    ctx.fillRect(0, 0, 930, 720)
    ctx.globalAlpha = 0.52
    ctx.fillStyle = fabric ?? "#b51510"
    ctx.fillRect(0, 0, 930, 720)
    ctx.globalAlpha = 1
    const shade = ctx.createLinearGradient(138, 130, 455, 555)
    shade.addColorStop(0, "#65040011")
    shade.addColorStop(1, "#30000099")
    ctx.fillStyle = shade
    ctx.fillRect(0, 0, 930, 720)
    ctx.restore()
  }

  const foot = make(0, 0, 0, true)
  const shadow = new Path2D(
    mobile
      ? "M28 481 L484 506 L493 451 L543 454 L603 372 V577 H0 V475Z"
      : "M43 681 L777 725 L789 652 L876 660 L913 460 H1034 V761 H0 V666Z"
  )
  photo(foot, shadow)
  const base = new Path2D(mobile ? "M67 329 L524 330 L550 460 L387 454 L154 420Z" : panels.base)
  foot.fillStyle = "#590400"
  foot.fill(base)
  photo(
    foot,
    new Path2D(
      mobile ? "M515 347 L524 330 L549 460 L495 457Z" : "M824 495 L838 471 L879 662 L790 657Z"
    )
  )

  const back = make(470, 190, 660)
  red(back, new Path2D(panels.back))

  const disc = make(460, 535, 700)
  const circle = new Path2D()
  circle.ellipse(523, 232, 204, 203, 0, 0, Math.PI * 2)
  disc.save()
  disc.clip(circle)
  const foil = disc.createLinearGradient(360, 60, 560, 422)
  foil.addColorStop(0, "#ffe194")
  foil.addColorStop(0.5, "#db912c")
  foil.addColorStop(1, "#783805")
  disc.fillStyle = foil
  disc.fill(circle)
  disc.globalCompositeOperation = "soft-light"
  disc.globalAlpha = 0.58
  if (stock) disc.fillStyle = stock
  disc.fill(circle)
  disc.restore()

  const rear = make(497, 430, 605)
  const clouds = new Path2D(panels.rear)
  red(rear, clouds)
  rear.strokeStyle = "#ffc675"
  rear.lineWidth = 6
  rear.stroke(clouds)

  const animal = make(457, 775, 690)
  photo(animal, new Path2D(goat))

  for (const { path, flowers } of branches) {
    const branch = make(456, 1050, 510)
    branch.lineCap = "round"
    branch.lineWidth = 12
    branch.strokeStyle = "#ffd391"
    branch.stroke(new Path2D(path))
    branch.strokeStyle = "#ac130c"
    branch.lineWidth = 9
    branch.stroke(new Path2D(path))
    for (const [i, [x, y, r]] of flowers.entries()) {
      const ox = Math.floor((x - r - 5) * sx + tx)
      const oy = Math.floor((y - r - 5) * sy + ty)
      const flower = buffer(Math.ceil((2 * r + 10) * sx), Math.ceil((2 * r + 10) * sy))
      flower.setTransform(sx, 0, 0, sy, tx - ox, ty - oy)
      stack.push({
        canvas: flower.canvas,
        x: ox,
        y: oy,
        pivot: (y + r) * sy + ty,
        start: 1230 + i * 75,
        duration: 320,
      })
      const petals = new Path2D()
      for (let j = 0; j < 5; j++) {
        const a = (j * 2 * Math.PI) / 5 - Math.PI / 2
        const cx = x + Math.cos(a) * r * 0.59,
          cy = y + Math.sin(a) * r * 0.59
        petals.moveTo(cx + r * 0.48, cy)
        petals.arc(cx, cy, r * 0.48, 0, Math.PI * 2)
      }
      flower.save()
      flower.clip(petals)
      flower.resetTransform()
      flower.drawImage(image, -ox, -oy)
      flower.restore()
    }
  }
  const front = make(509, 905, 625)
  const foreground = new Path2D(panels.clouds)
  red(front, foreground)
  front.save()
  front.clip(foreground)
  photo(
    front,
    new Path2D(
      "M137 467 C148 363 254 383 258 420 Q238 463 293 469 L317 458 Q367 431 409 477 Q424 463 435 473 Q432 432 485 434 Q522 353 602 417 Q655 405 667 456 Q719 444 739 482 Q777 474 788 495 L508 502 Q474 590 373 498Z"
    )
  )
  front.restore()
  photo(make(0, 0, 0, true), new Path2D(envelope(mobile)))
  for (const layer of [disc, rear, animal, front]) {
    const shadow = buffer(width, height)
    shadow.shadowColor = "rgba(44,8,0,0.4)"
    shadow.shadowOffsetX = 6 * sx
    shadow.shadowOffsetY = 10 * sy
    shadow.shadowBlur = 11 * sx
    shadow.drawImage(layer.canvas, 0, 0)
    layer.save()
    layer.resetTransform()
    layer.clearRect(0, 0, width, height)
    layer.drawImage(shadow.canvas, 0, 0)
    layer.restore()
    shadow.canvas.width = 0
  }
  return stack
}

const project = (ctx: Context, layer: Layer, time: number) => {
  const { canvas, pivot, start, duration } = layer
  if (!duration) return ctx.drawImage(canvas, 0, 0)
  const t = clamp((time - start) / duration)
  if (!t) return

  const angle = (1 - t) ** 2 * Math.PI * 0.485
  const lift = Math.cos(angle)
  const depth = Math.sin(angle)
  const { width } = ctx.canvas
  ctx.save()
  ctx.globalAlpha *= smooth(t * 5)
  ctx.translate(width / 2, pivot)
  ctx.transform(1, 0, -depth * 0.09, lift, 0, 0)
  ctx.drawImage(canvas, layer.x - width / 2, layer.y - pivot)
  ctx.restore()
}

export function unfold(ctx: Context, image: HTMLImageElement, mobile: boolean): Sequence {
  const stack = layers(image, mobile)
  const { naturalWidth: width, naturalHeight: height } = image
  return {
    duration: 2200,
    paint(time) {
      ctx.clearRect(0, 0, width, height)
      if (time >= 1775) {
        ctx.drawImage(image, 0, 0)
        return
      }
      ctx.globalAlpha = smooth(time / 235)
      for (const layer of stack) project(ctx, layer, time)
      ctx.globalAlpha = smooth((time - 1450) / 325)
      ctx.drawImage(image, 0, 0)
      ctx.globalAlpha = 1
    },
  }
}
