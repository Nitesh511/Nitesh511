// Draws the pictures in README.md from public GitHub contribution data.
// Run: node mountains/draw.mjs   (Node 18 or newer, no packages needed)
import { readFileSync, writeFileSync } from 'node:fs'

const USER = 'Nitesh511'
const YEARS = 6 // number of ranges, one per 52 weeks
const FLAGS = ['React', 'Next.js', 'TypeScript', 'NestJS', 'Python', 'FastAPI', '.NET', 'PostgreSQL']
const PRIVATE_PROJECTS = 0 // GitHub hides these. Type the real number here to show it.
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

// day: a ninja at sunset. night: a sorcerer and cursed energy. Both are original drawings.
const THEMES = {
  day: { sky: '#FBD08A', ray: '#F8BC68', disc: '#E4472B', name: '#33152F', text: '#33152F', snow: '#FFF4E0', snowShade: '#F0BFA0',
    rock: ['#A65A66', '#8E4A55', '#743B4A', '#592C3D', '#3F1F30', '#2A1424'], shade: ['#84434F', '#743A47', '#5D2D3C', '#462130', '#311726', '#2A1424'], rope: '#33152F', onFront: '#FFE9CC' },
  night: { sky: '#150C33', ray: '#1E1147', disc: '#7A35E8', name: '#F3ECFF', text: '#D9CCFA', snow: '#DDD3FF', snowShade: '#9583D6',
    rock: ['#473A8C', '#37307A', '#2C2766', '#211E51', '#17163D', '#0E0D2A'], shade: ['#332A6C', '#2B2563', '#221E52', '#1A1741', '#121131', '#0E0D2A'], rope: '#D9CCFA', onFront: '#D9CCFA' },
}
const DISC = [775, 205, 118]

function backdrop(theme, t) {
  const [x, y, R] = DISC
  let s = `<rect width="${W}" height="${H}" fill="${t.sky}"/><g fill="${t.ray}">`
  for (let i = 0; i < 18; i++) {
    const a = (i * Math.PI) / 9, b = a + 0.16
    s += `<path d="M${x} ${y}L${n(x + 1100 * Math.cos(a))} ${n(y + 1100 * Math.sin(a))}L${n(x + 1100 * Math.cos(b))} ${n(y + 1100 * Math.sin(b))}Z"/>`
  }
  s += '</g>'
  if (theme === 'day') return s + `<circle cx="${x}" cy="${y}" r="${R}" fill="${t.disc}"/>`
  const r = random(4242)
  for (let i = 0; i < 70; i++) s += `<circle cx="${n(r() * W)}" cy="${n(r() * 330)}" r="${n(0.5 + r() * 1.1)}" fill="#F3ECFF" opacity="${n(0.3 + r() * 0.6)}"/>`
  // Blue and red energy circle each other and make the purple one.
  s += `<circle cx="${x}" cy="${y}" r="${R + 20}" fill="#7A35E8" opacity=".28"/><circle cx="${x}" cy="${y}" r="${R}" fill="${t.disc}"/><circle cx="${x}" cy="${y}" r="${R * 0.7}" fill="#A565FF"/><circle cx="${x}" cy="${y}" r="${R * 0.36}" fill="#EBD9FF"/>`
  for (let i = 0; i < 7; i++) {
    let a = (i / 7) * 6.28 + 0.3, d = R * 0.55, bolt = []
    for (let k = 0; k < 6; k++, d += 21) bolt.push([x + d * Math.cos(a), y + d * Math.sin(a)]), (a += (r() - 0.5) * 0.36)
    s += `<polyline class="bolt" style="animation-delay:-${n(i * 0.7)}s" points="${pts(bolt)}" fill="none" stroke="#EBD9FF" stroke-width="2.5" stroke-linejoin="bevel"/>`
  }
  const orb = (dx, c, core) => `<circle cx="${x + dx}" cy="${y}" r="25" fill="${c}" opacity=".35"/><circle cx="${x + dx}" cy="${y}" r="17" fill="${c}"/><circle cx="${x + dx}" cy="${y}" r="8" fill="${core}"/>`
  return s + `<g class="orbit" style="transform-origin:${x}px ${y}px"><path d="M${x - 142} ${y}A142 142 0 0 1 ${x} ${y - 142}" fill="none" stroke="#2F7BFF" stroke-width="5" stroke-linecap="round"/><path d="M${x + 142} ${y}A142 142 0 0 1 ${x} ${y + 142}" fill="none" stroke="#FF3B4E" stroke-width="5" stroke-linecap="round"/>${orb(-142, '#2F7BFF', '#D6E6FF')}${orb(142, '#FF3B4E', '#FFDCE0')}</g>`
}

function leaves() {
  const r = random(911)
  let s = ''
  for (let i = 0; i < 16; i++)
    s += `<g transform="translate(${n(r() * W)} ${n(150 + r() * 300)}) rotate(${n(r() * 360)}) scale(${n(0.7 + r() * 0.8)})"><path class="leaf" style="animation-delay:-${n(r() * 5)}s" d="M-10 0Q-2 -9 10 0Q-2 9 -10 0ZM-15 0H4" fill="#4E7A35" stroke="#33152F" stroke-width="1"/></g>`
  return s
}

function gate(x, y) {
  return `<g transform="translate(${x} ${y})" fill="#D3263C"><path d="M-46 -78Q0 -66 46 -78L43 -64Q0 -56 -43 -64Z"/><path d="M-36 -50H36V-42H-36Z"/><path d="M-29 -64H-20L-22 12H-32ZM20 -64H29L32 12H22Z"/><path d="M-4 -60H4V-48H-4Z"/></g>`
}

const CLOTH = [['#1E5AA8', '#fff'], ['#F7F4EC', '#1B2430'], ['#C3263A', '#fff'], ['#1F7A4A', '#fff'], ['#F4B92E', '#1B2430']]

function scene(ranges, today, theme, projects) {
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

  let s = backdrop(theme, t)

  lines.forEach((line, i) => {
    const floor = i === lines.length - 1 ? H : base(i) + 40
    const body = pts([...line, [W, floor], [0, floor]])
    const shade = faces(line, base(i), 31 + i).map(f => `<polygon points="${pts(f)}"/>`).join('')
    s += `<polygon points="${body}" fill="${t.rock[i]}"/><g fill="${t.shade[i]}">${shade}</g>`
    if (i === 3 && theme === 'night') s += gate(118, base(i) - 8)
    if (i === 0) {
      const level = base(0) - top * scale * 0.44
      s += `<clipPath id="snow"><polygon points="0,0 ${W},0 ${pts(snowEdge(level, 9).reverse())}"/></clipPath>`
      s += `<g clip-path="url(#snow)"><polygon points="${body}" fill="${t.snow}"/><g fill="${t.snowShade}">${shade}</g></g>`
    }
  })

  if (theme === 'day') s += leaves()
  s += walker(path, theme)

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
  s += `<text x="43" y="156" class="k" font-size="20" fill="${t.text}">${projects} public projects${PRIVATE_PROJECTS ? ` and ${PRIVATE_PROJECTS} private ones` : ''}</text>`
  s += `<text x="40" y="543" class="k" font-size="18" fill="${t.onFront}">Each range is one year of my contributions. The snowy one is the last 52 weeks: ${total.toLocaleString('en')} contributions.</text>`

  const css = `${FONTS}.k{font-family:Khand}.flag{animation:wave 2.8s ease-in-out infinite alternate}@keyframes wave{from{transform:skewX(-5deg) scaleY(.95)}to{transform:skewX(6deg) scaleY(1.03)}}@keyframes orbit{to{transform:rotate(360deg)}}.orbit{animation:orbit 24s linear infinite}@keyframes bolt{0%,72%{opacity:.15}76%,84%{opacity:1}80%{opacity:.3}}.bolt{animation:bolt 4.9s infinite}@keyframes leaf{from{transform:translate(-14px,-8px) rotate(-25deg)}to{transform:translate(16px,10px) rotate(40deg)}}.leaf{animation:leaf 5s ease-in-out infinite alternate}@keyframes aura{to{transform:scale(1.08,1.12)}}.aura{animation:aura .7s ease-in-out infinite alternate}@media (prefers-reduced-motion:reduce){*{animation:none!important}}${walkCss(path)}`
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
function walker(path, theme) {
  const [x, y] = path.at(-1)
  const ink = '#1C1230'
  const ninja = `<g stroke="${ink}" stroke-width="1.3" stroke-linejoin="round"><path class="scarf" d="M-1 -29Q-14 -36 -24 -29Q-15 -30 -3 -24Z" fill="#2458B8"/><path d="M-3 -14L-14 -5L-10 -2L3 -11ZM1 -14L9 -8L5 0H10L15 -9L6 -17Z" fill="#F26B1D"/><path d="M-6 -13L2 -29L10 -26L6 -11Z" fill="#F26B1D"/><path d="M2 -27L-15 -20L-14 -16L4 -22Z" fill="${ink}"/><circle cx="10" cy="-33" r="6.5" fill="#F4C79A"/><path d="M4 -35L-2 -39L4 -40L2 -46L8 -43L11 -48L13 -42L18 -43L16 -36Z" fill="#33152F"/><path d="M3.6 -36L16.4 -37V-33.6L3.6 -32.6Z" fill="#2458B8"/></g>`
  const sorcerer = `<path class="aura" d="M-15 2Q-22 -18 -12 -30Q-13 -40 -6 -46Q-5 -54 1 -60Q3 -52 8 -47Q16 -40 13 -30Q22 -16 15 2Z" fill="#8E4BFF" opacity=".75"/><path d="M-7 0L-6 -17H6L7 0H2L0 -11L-2 0Z" fill="${ink}"/><path d="M-8 -12L-7 -30Q0 -34 7 -30L8 -12Z" fill="#241A52"/><path d="M-7 -29L-12 -14L-8 -13L-4 -24ZM7 -29L13 -38L16 -36L9 -22Z" fill="#241A52"/><circle cx="16" cy="-39" r="3.4" fill="#FF3B4E"/><circle cx="0" cy="-36" r="6" fill="#F4C79A"/><path d="M-7 -36L-9 -43L-4 -42L-3 -48L1 -43L6 -47L6 -41L10 -40L7 -35L5 -39H-5Z" fill="#F3ECFF"/><path d="M-5 -31H5L7 -26H-7Z" fill="${ink}"/>`
  return `<g class="walk"><g transform="translate(${n(x)} ${n(y)})">${theme === 'day' ? ninja : sorcerer}</g></g>`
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
const token = process.env.GITHUB_TOKEN
const res = await fetch(`https://api.github.com/users/${USER}/repos?per_page=100`, token ? { headers: { authorization: `Bearer ${token}` } } : {})
if (!res.ok) throw new Error(`GitHub answered ${res.status} for the project list`)
const projects = (await res.json()).filter(p => !p.fork && p.name !== USER).length
for (const theme of ['day', 'night']) writeFileSync(new URL(`${theme}.svg`, here), scene(ranges, today, theme, projects))
SIGNS.forEach((s, i) => writeFileSync(new URL(`sign-${s[0]}.svg`, here), sign(s, i)))
console.log(ranges.map(r => `${r.reduce((a, b) => a + b, 0)} (max ${Math.max(...r)})`).join(', '))
