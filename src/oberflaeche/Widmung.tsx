import { WIDMUNG } from '../konfig/widmung'
import { Knopf } from './bausteine'
import './widmung.css'

/** Eine durchgehende Flugspur, die unterwegs ein Herz zeichnet. Die Herzspitze liegt über dem Baum. */
const FLUG = 'M30 214 C 120 238 262 232 320 182 C 380 136 406 106 406 72 C 406 44 385 26 362 26 C 343 26 328 37 320 54 C 312 37 297 26 278 26 C 255 26 234 44 234 72 C 234 106 260 136 320 182 C 392 236 520 214 610 104'
/** Tanne als eine Fläche: Höhe und halbe Breite, von der Spitze nach unten */
const RAND: [number, number][] = [[212, 0], [298, 56], [288, 30], [392, 100], [380, 60], [490, 144], [476, 94], [590, 188]]
const TANNE = `M${[...RAND.map(([y, b]) => [320 + b, y]), ...RAND.slice(1).reverse().map(([y, b]) => [320 - b, y])].map((p) => p.join(' ')).join('L')}Z`
/** Lichterketten, gepunktet wie die Flugspur: y links, y rechts, Zahl der Lichter. Beide Enden sitzen knapp innerhalb der Baumkante. */
const kante = (y: number) => {
  const i = RAND.findIndex(([ry, rb], n) => n % 2 === 0 && y >= ry && y <= RAND[n + 1][0] && rb < RAND[n + 1][1])
  const [[y0, b0], [y1, b1]] = [RAND[i], RAND[i + 1]]
  return b0 + ((y - y0) / (y1 - y0)) * (b1 - b0)
}
const LICHTER = [[336, 316, 5], [434, 408, 8], [548, 510, 13]].flatMap(([yl, yr, n]) => {
  const xl = 320 - kante(yl) + 8, xr = 320 + kante(yr) - 8
  return Array.from({ length: n }, (_, i) => { const t = i / (n - 1); return [xl + t * (xr - xl), yl + t * (yr - yl) + 4 * t * (1 - t) * (6 + n)] })
})
const BODEN = 650
const streu = (i: number, n: number) => (i * n) % 1

export function Widmung({ zu }: { zu: () => void }) {
  return (
    <main className="widmung">
      <div className="schnee" aria-hidden>
        {Array.from({ length: 26 }, (_, i) => {
          const g = i % 3 ? 2 : 3
          return <i key={i} style={{ left: `${streu(i + 1, 0.618) * 100}%`, width: g, height: g, animationDuration: `${16 + streu(i, 0.43) * 14}s`, animationDelay: `${-streu(i, 0.71) * 30}s` }} />
        })}
      </div>
      <div className="brief">
        <h1>{WIDMUNG.anrede}</h1>
        {WIDMUNG.absaetze.map((a) => <p key={a}>{a}</p>)}
        <h2>{WIDMUNG.wunsch}<br />{WIDMUNG.gruss}</h2>
        <Knopf art="haupt" onClick={zu}>{WIDMUNG.knopf}</Knopf>
      </div>
      <svg className="baum" viewBox={`0 0 640 ${BODEN}`} role="img" aria-label="Ein Weihnachtsbaum mit Lichterkette, darüber fliegt ein Flugzeug ein Herz">
        <defs><mask id="spur" maskUnits="userSpaceOnUse" x="-80" y="0" width="720" height="260"><path className="zug" d={FLUG} pathLength="1" fill="none" stroke="#fff" strokeWidth="14" /></mask></defs>
        <rect x="308" y="588" width="24" height={BODEN - 588} fill="#6a4630" />
        <path d={TANNE} fill="#0f7a57" stroke="#0f7a57" strokeWidth="10" strokeLinejoin="round" />
        <g fill="#f2c14e">{LICHTER.map(([x, y]) => <circle key={x + y} cx={x} cy={y} r="3.6" />)}</g>
        <path d={FLUG} fill="none" stroke="#fff" strokeWidth="3.2" strokeLinecap="round" strokeDasharray=".1 9" mask="url(#spur)" />
        <g fill="#fff">
          <path d="M17 0 C17 -2 14 -2.6 11 -2.6 L5 -2.6 L-4 -15 L-8 -15 L-3.5 -2.6 L-10 -2.6 L-13 -6.5 L-16 -6.5 L-14 0 L-16 6.5 L-13 6.5 L-10 2.6 L-3.5 2.6 L-8 15 L-4 15 L5 2.6 L11 2.6 C14 2.6 17 2 17 0Z" />
          <animateMotion dur="6s" begin="0s" fill="freeze" rotate="auto" calcMode="linear" path={FLUG} />
        </g>
      </svg>
      <div className="brett" aria-hidden />
    </main>
  )
}
