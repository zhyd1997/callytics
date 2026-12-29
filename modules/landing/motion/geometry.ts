export type Paper = {
  left: number
  right: number
  top: number
  bottom: number
  drift: number
  slope: number
  growth: number
  rings: [number, number]
  radius: number
  foil?: [number, number, number, number]
  blossoms?: [number, number][]
}

export const paperGeometry = (mobile: boolean, lunar: boolean): Paper => {
  if (lunar)
    return mobile
      ? {
          left: 177,
          right: 461,
          top: 79,
          bottom: 394,
          drift: -60,
          slope: 8,
          growth: 20,
          rings: [230, 395],
          radius: 0.8,
          foil: [111, 478, 59, 40],
          blossoms: [
            [298, 433],
            [378, 468],
          ],
        }
      : {
          left: 310,
          right: 680,
          top: 131,
          bottom: 533,
          drift: -70,
          slope: 11,
          growth: 26,
          rings: [376, 601],
          radius: 1,
          foil: [178, 630, 77, 50],
          blossoms: [
            [463, 580],
            [570, 620],
          ],
        }
  return mobile
    ? {
        left: 166,
        right: 461,
        top: 95,
        bottom: 451,
        drift: -52,
        slope: 17,
        growth: 17,
        rings: [226, 396],
        radius: 0.79,
      }
    : {
        left: 253,
        right: 594,
        top: 157,
        bottom: 566,
        drift: -53,
        slope: 19,
        growth: 14,
        rings: [322, 526],
        radius: 0.87,
      }
}

export const polygon = (width: number, height: number, points: number[][]) =>
  `polygon(${points.map(([x, y]) => `${(100 * x) / width}% ${(100 * y) / height}%`).join(",")})`

export const paperOutline = (paper: Paper) => {
  const { left, right, top, bottom, drift, growth, slope } = paper
  return [
    [left, top],
    [right, top],
    [right + drift + growth, bottom + slope],
    [left + drift, bottom],
  ]
}
