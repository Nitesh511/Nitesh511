// Draws the pictures in README.md from public GitHub contribution data.
// Run: node mountains/draw.mjs   (Node 18 or newer, no packages needed)
import { readFileSync, writeFileSync } from 'node:fs'

const USER = 'Nitesh511'
const YEARS = 6 // number of ranges, one per 52 weeks
const FLAGS = ['React', 'Next.js', 'TypeScript', 'NestJS', 'Python', 'FastAPI', '.NET', 'PostgreSQL']
const SIGNS = [
  ['30-days', '30 Days', 'Android habit app with a paper calendar', '2026'],
  ['interview-board', 'Interview Board', 'Practise interviews with animated answers', '2026'],
  ['ipl', 'IPL Predictor', 'Cricket winner prediction in Python', '2025'],
  ['movie-booking', 'Movie Booking', 'Ticket booking on the MERN stack', '2023'],
  ['shopwisely', 'ShopWisely', 'Electronics store app in Dart and Node.js', '2023'],
  ['calculator', 'Calculator', 'Where the trail started, in Python', '2021'],
]

const here = new URL('.', import.meta.url)
const font = f => readFileSync(new URL(`fonts/${f}.woff2`, here)).toString('base64')
const FONTS = `@font-face{font-family:Yatra;src:url(data:font/woff2;base64,${font('YatraOne')})}@font-face{font-family:Khand;src:url(data:font/woff2;base64,${font('Khand')})}`
const DAY = 864e5
const iso = t => new Date(t).toISOString().slice(0, 10)
const n = v => +v.toFixed(1)
const pts = a => a.map(p => `${n(p[0])},${n(p[1])}`).join(' ')

async function days(year) {
  const res = await fetch(`https://github.com/users/${USER}/contributions?from=${year}-01-01&to=${year}-12-31`)
  if (!res.ok) throw new Error(`GitHub answered ${res.status} for ${year}`)
  const html = await res.text()
  const date = {}, out = {}
  for (const td of html.match(/<td[^>]*data-date[^>]*>/g) ?? [])
    date[td.match(/ id="([^"]+)"/)[1]] = td.match(/data-date="([^"]+)"/)[1]
  for (const [, id, text] of html.matchAll(/<tool-tip[^>]*for="([^"]+)"[^>]*>([^<]*)</g))
    if (date[id]) out[date[id]] = parseInt(text.replace(/,/g, '')) || 0
  // Stop here if GitHub changes its page, so the last good picture stays up.
  if (Object.keys(out).length < 300) throw new Error(`Could not read the ${year} calendar`)
  return out
}

function random(seed) {
  return () => ((seed = (seed * 16807) % 2147483647) / 2147483647)
}

const W = 1000, H = 560
const TODAY_X = 935 // the newest week, with a slope down to the right of it

function ridge(weeks, base, scale, seed) {
  const r = random(seed)
  // Every week keeps its true height. Quiet weeks next to a busy one become its slope.
  const h = weeks.map((v, i) => Math.max(v, 0.68 * Math.max(weeks[i - 1] ?? 0, weeks[i + 1] ?? 0), 0.38 * Math.max(weeks[i - 2] ?? 0, weeks[i + 2] ?? 0)))
  const step = TODAY_X / (weeks.length - 1)
  const line = []
  h.forEach((v, i) => {
    line.push([i * step, base - v * scale])
    if (i < h.length - 1) {
      const next = h[i + 1], mid = (v + next) / 2
      line.push([(i + 0.35 + r() * 0.3) * step, base - (mid + (r() - 0.6) * Math.min(6, mid * 0.25)) * scale])
    }
  })
  const v = h.at(-1) * scale
  line.push([TODAY_X + 16, base - v * 0.66], [TODAY_X + 30, base - v * 0.55], [W, base - v * 0.2])
  return line
}

// Shaded right-hand faces, one under each local summit.
function faces(line, base, seed) {
  const r = random(seed), out = []
  for (let i = 1; i < line.length - 1; i++) {
    const [x, y] = line[i]
    if (y > line[i - 1][1] || y >= line[i + 1][1] || base - y < 14) continue
    let j = i + 1
    while (j < line.length - 1 && line[j + 1][1] >= line[j][1]) j++
    const deep = base - y, back = []
    for (let k = 1; k <= 5; k++) back.push([x + (k % 2 ? 1 : -1) * (3 + r() * 7) + k * 1.5, y + (deep * k) / 5.4])
    out.push([...line.slice(i, j + 1), [line[j][0] + deep * 0.12, base], ...back.reverse()])
  }
  return out
}

function snowEdge(level, seed) {
  const r = random(seed), out = []
  for (let x = 0, k = 0; x <= W + 12; x += 7 + r() * 9, k++) out.push([x, level + (k % 2 ? 1 : -1) * (5 + r() * 15)])
  return out
}

const THEMES = {
  day: { sky: '#BFE0EC', disc: '#FFF6D6', name: '#17324D', text: '#17324D', snow: '#FFFFFF', snowShade: '#C4D8E8',
    rock: ['#5E7F9C', '#4C7F78', '#3C7060', '#2D5F4C', '#214E3C', '#163C2D'], shade: ['#48678A', '#3F6E69', '#316152', '#255240', '#1A4232', '#163C2D'], rope: '#17324D', onFront: '#E9F4EA' },
  night: { sky: '#17204A', disc: '#F3EBCB', name: '#F5EFD9', text: '#DCE3F7', snow: '#D5DEF6', snowShade: '#8F9FD0',
    rock: ['#4A5A98', '#35508A', '#2B4377', '#223763', '#192B4F', '#101E3B'], shade: ['#38477F', '#2C4478', '#233867', '#1B2D54', '#142443', '#101E3B'], rope: '#DCE3F7', onFront: '#DCE3F7' },
}
const CLOTH = [['#1E5AA8', '#fff'], ['#F7F4EC', '#1B2430'], ['#C3263A', '#fff'], ['#1F7A4A', '#fff'], ['#F4B92E', '#1B2430']]

function scene(ranges, today, theme) {
  const t = THEMES[theme]
  const top = Math.max(...ranges[0])
  const scale = 330 / Math.max(top, 20)
  const base = i => 462 + i * 13
  const lines = ranges.map((w, i) => ridge(w, base(i), Math.min(scale, 130 / Math.max(...(i ? w : [1]), 1)), 77 + i * 13))
  const path = skyline(lines)
  // The flags are tied to the highest summit in the middle of the picture.
  const middle = ranges[0].slice(27, 42), high = Math.max(...middle)
  const peak = [((27 + middle.indexOf(high)) * TODAY_X) / 51, base(0) - high * scale]
  const knot = [peak[0], Math.min(peak[1] - 10, 230)]
  const total = ranges[0].reduce((a, b) => a + b, 0)

  let s = `<rect width="${W}" height="${H}" fill="${t.sky}"/>`
  if (theme === 'night') {
    const r = random(4242)
    for (let i = 0; i < 90; i++) s += `<circle cx="${n(r() * W)}" cy="${n(r() * 330)}" r="${n(0.5 + r() * 1.1)}" fill="#F3EBCB" opacity="${n(0.3 + r() * 0.7)}"/>`
  }
  s += `<circle cx="800" cy="84" r="${theme === 'day' ? 40 : 30}" fill="${t.disc}"/>`
  if (theme === 'night') s += `<circle cx="787" cy="76" r="27" fill="${t.sky}"/>`

  lines.forEach((line, i) => {
    const floor = i === lines.length - 1 ? H : base(i) + 40
    const body = pts([...line, [W, floor], [0, floor]])
    const shade = faces(line, base(i), 31 + i).map(f => `<polygon points="${pts(f)}"/>`).join('')
    s += `<polygon points="${body}" fill="${t.rock[i]}"/><g fill="${t.shade[i]}">${shade}</g>`
    if (i === 0) {
      const level = base(0) - top * scale * 0.44
      s += `<clipPath id="snow"><polygon points="0,0 ${W},0 ${pts(snowEdge(level, 9).reverse())}"/></clipPath>`
      s += `<g clip-path="url(#snow)"><polygon points="${body}" fill="${t.snow}"/><g fill="${t.snowShade}">${shade}</g></g>`
    }
  })

  s += walker(path, t)

  // Prayer flags across the open sky, from the left edge to that summit.
  const a = [-10, 196], b = knot, sag = 74
  const at = u => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u + sag * 4 * u * (1 - u)]
  const rope = Array.from({ length: 41 }, (_, i) => at(i / 40))
  s += `<path d="M${n(peak[0])} ${n(peak[1] + 6)}V${n(knot[1] - 3)}" stroke="${t.rope}" stroke-width="3" stroke-linecap="round"/><polyline points="${pts(rope)}" fill="none" stroke="${t.rope}" stroke-width="1.5"/>`
  // Longer names get wider flags.
  const size = FLAGS.map(f => f.length + 4), all = size.reduce((x, y) => x + y, 0)
  let used = 0
  FLAGS.forEach((name, i) => {
    const u = 0.045 + (used / all) * 0.93, v = u + (size[i] / all) * 0.93 - 0.012
    used += size[i]
    const p = at(u), q = at(v), drop = 44
    const [fill, ink] = CLOTH[i % 5]
    const slope = (Math.atan2(q[1] - p[1], q[0] - p[0]) * 180) / Math.PI
    const len = Math.hypot(q[0] - p[0], q[1] - p[1])
    s += `<g transform="translate(${n(p[0])} ${n(p[1])}) rotate(${n(slope)})"><g class="flag" style="animation-delay:-${n(i * 0.37)}s"><path d="M0 0H${n(len)}L${n(len - 1)} ${drop}Q${n(len * 0.7)} ${drop - 4} ${n(len / 2)} ${drop}T1 ${drop}Z" fill="${fill}"/><text x="${n(len / 2)}" y="28" text-anchor="middle" class="k" font-size="15.5" fill="${ink}">${name}</text></g></g>`
  })

  s += `<text x="40" y="92" font-family="Yatra" font-size="70" fill="${t.name}">Nitesh Karki</text>`
  s += `<text x="43" y="128" class="k" font-size="25" fill="${t.text}">Full stack developer in Nepal</text>`
  s += `<text x="40" y="543" class="k" font-size="18" fill="${t.onFront}">Each range is one year of my contributions. The snowy one is the last 52 weeks: ${total.toLocaleString('en')} contributions.</text>`

  const css = `${FONTS}.k{font-family:Khand}.flag{animation:wave 2.8s ease-in-out infinite alternate}@keyframes wave{from{transform:skewX(-5deg) scaleY(.95)}to{transform:skewX(6deg) scaleY(1.03)}}@media (prefers-reduced-motion:reduce){*{animation:none!important}}${walkCss(path)}`
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="Nitesh Karki, full stack developer in Nepal"><style>${css}</style><clipPath id="frame"><rect width="${W}" height="${H}" rx="10"/></clipPath><g clip-path="url(#frame)">${s}</g></svg>\n`
}

// The trekker stands at today. The walk plays once when the page opens.
// They follow the highest ground at each point, so no hill can hide them.
function skyline(lines) {
  const height = (line, x) => {
    const i = Math.max(1, line.findIndex(p => p[0] >= x)), [a, b] = [line[i - 1], line[i]]
    return a[1] + ((b[1] - a[1]) * (x - a[0])) / (b[0] - a[0])
  }
  return lines[0].filter(p => p[0] < TODAY_X + 0.1).map(([x]) => [x, Math.min(...lines.map(l => height(l, x)))])
}
function walkCss(path) {
  const end = path.at(-1)
  let d = 0
  const at = path.map((p, i) => (d += i ? Math.hypot(p[0] - path[i - 1][0], p[1] - path[i - 1][1]) : 0))
  const frames = path.map((p, i) => `${n((at[i] / d) * 100)}%{transform:translate(${n(p[0] - end[0])}px,${n(p[1] - end[1])}px)}`).join('')
  return `.walk{animation:walk 16s linear 1 both}@keyframes walk{${frames}}`
}
function walker(path, t) {
  const [x, y] = path.at(-1)
  return `<g class="walk"><g transform="translate(${n(x)} ${n(y)})"><path d="M-1-9L-5 1M-1-9L4 1M7-14L9 1" stroke="${t.name}" stroke-width="2.6" stroke-linecap="round"/><rect x="-5" y="-21" width="8" height="13" rx="3" fill="#C3263A"/><rect x="-10" y="-22" width="6" height="11" rx="2" fill="#F4B92E"/><path d="M0-17L7-14" stroke="#C3263A" stroke-width="2.6" stroke-linecap="round"/><circle cx="0" cy="-25" r="4" fill="${t.name}"/></g></g>`
}

function sign([, title, text, year], i) {
  const left = i % 2 === 1
  const board = left ? 'M34 12H478V104H34L6 58Z' : 'M2 12H446L474 58L446 104H2Z'
  const x = left ? 46 : 24
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 480 132" role="img" aria-label="${title}. ${text}. ${year}."><style>${FONTS}</style><path d="M${left ? 440 : 40} 4V132" stroke="#7A5230" stroke-width="12"/><path d="${board}" fill="#F4B92E"/><g fill="#7A5230"><circle cx="${left ? 440 : 40}" cy="21" r="3"/><circle cx="${left ? 440 : 40}" cy="95" r="3"/></g><g fill="#1B2430"><text x="${x}" y="58" font-family="Yatra" font-size="33">${title}</text><text x="${x}" y="86" font-family="Khand" font-size="21">${text}</text><text x="${left ? 462 : 436}" y="55" text-anchor="end" font-family="Khand" font-size="24">${year}</text></g></svg>\n`
}

const today = Date.parse(iso(Date.now()))
const first = new Date(today - YEARS * 364 * DAY).getUTCFullYear()
const last = new Date(today).getUTCFullYear()
const all = Object.assign({}, ...(await Promise.all(Array.from({ length: last - first + 1 }, (_, i) => days(first + i)))))
const ranges = Array.from({ length: YEARS }, (_, y) =>
  Array.from({ length: 52 }, (_, w) => {
    let sum = 0
    for (let d = 0; d < 7; d++) sum += all[iso(today - (y * 364 + (51 - w) * 7 + d) * DAY)] ?? 0
    return sum
  }))
for (const theme of ['day', 'night']) writeFileSync(new URL(`${theme}.svg`, here), scene(ranges, today, theme))
SIGNS.forEach((s, i) => writeFileSync(new URL(`sign-${s[0]}.svg`, here), sign(s, i)))
console.log(ranges.map(r => `${r.reduce((a, b) => a + b, 0)} (max ${Math.max(...r)})`).join(', '))
