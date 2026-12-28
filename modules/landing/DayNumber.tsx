// Outlines in paper coordinates keep the high-contrast, slanted numerals
// consistent even on devices without a matching serif typeface.
const digits = [
  "M58 0C113 0 98 148 34 148C-22 148 -1 0 58 0ZM58 5C24 5 1 143 34 143C71 143 92 5 58 5Z",
  "M13 143L14 140C35 139 36 136 38 124L55 23Q57 15 47 17L30 20L30 17Q55 10 72 0L75 1L54 125Q51 140 74 140L73 144Z",
  "M1 141L42 99C68 73 78 56 77 37C76 5 35 0 18 34L15 33C32 -13 96 -10 93 34C92 58 71 77 48 99L20 125L66 127Q81 128 89 112L92 113L81 144L1 142Z",
  "M11 33C32 -13 95 -10 89 31Q85 56 51 69C81 68 93 86 83 111C71 148 12 161 2 134C-1 121 13 119 18 131C29 153 63 142 67 107C71 79 53 73 30 75L31 71C52 67 70 52 72 31C74 5 33 1 14 35Z",
  "M51 144L57 106H0L1 100L84 0H89L74 94H96L94 106H72L66 144ZM59 94L70 25L13 94Z",
  "M24 5L69 6Q78 7 81 0L84 1L76 21L27 20L19 51C80 36 99 105 55 138C31 157 -5 148 -5 128C-5 117 8 116 10 126C17 157 62 142 62 95C62 68 38 55 10 61Z",
  "M110 0L111 3C71 10 38 40 25 78C58 43 104 56 99 100C95 153 20 168 4 118C-12 65 45 6 110 0ZM23 86C8 145 54 164 74 119C95 65 54 52 23 86Z",
  "M13 4H101L100 8L23 148H11L87 20H34Q16 20 9 37L6 36Z",
  "M59 0C98 0 104 46 61 66C114 107 75 148 39 148C-7 148 -15 102 31 80C-8 46 20 0 59 0ZM57 63C91 44 85 4 58 5C32 6 23 39 57 63ZM35 83C5 101 7 143 40 143C72 143 83 113 35 83Z",
  "M-9 149L-10 146C30 139 63 109 76 71C43 106 -3 93 2 49C6 -4 81 -19 97 31C113 84 56 143 -9 149ZM78 63C93 4 47 -15 27 30C6 84 47 97 78 63Z",
]

export function DayNumber({ day, festive }: { day: number; festive: boolean }) {
  const value = String(day)
  const x = value.length === 1 ? -49 : -98

  return (
    <g
      fill={festive ? "#ac1011" : "#810c07"}
      fillRule="evenodd"
      transform={festive ? "translate(-25 24) scale(1.12)" : "translate(-19 45)"}
    >
      {Array.from(value, (digit, index) => (
        <path key={index} d={digits[Number(digit)]} transform={`translate(${x + index * 106} 0)`} />
      ))}
    </g>
  )
}
