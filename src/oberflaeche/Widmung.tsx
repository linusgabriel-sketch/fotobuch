import { WIDMUNG } from '../konfig/widmung'
import { Knopf } from './bausteine'
import './widmung.css'

/** Eine durchgehende Flugspur, die unterwegs ein Herz zeichnet. Die Herzspitze liegt über dem Baum. */
const FLUG = 'M30 214 C 120 238 262 232 320 182 C 380 136 406 106 406 72 C 406 44 385 26 362 26 C 343 26 328 37 320 54 C 312 37 297 26 278 26 C 255 26 234 44 234 72 C 234 106 260 136 320 182 C 392 236 520 214 610 104'
const G = ['#0b5d43', '#0f7a57', '#14936a'], ROT = '#c8102e', GOLD = '#e2a72e'
/** Der Baum ist ein Stapel Bände: Breite, Farbe, kleiner Versatz */
const BAENDE: [number, string, number][] = [
  [56, GOLD, 0], [104, G[1], -3], [150, G[0], 3], [198, ROT, -2], [244, G[2], 4], [292, G[0], -4], [338, G[1], 2], [386, GOLD, -3], [432, G[0], 3], [480, G[2], 0],
]
const DICKE = 30, OBEN = 214
const streu = (i: number, n: number) => (i * n) % 1

export function Widmung({ zu }: { zu: () => void }) {
  const unten = OBEN + BAENDE.length * (DICKE + 4)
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
      <svg className="baum" viewBox={`0 0 640 ${unten + 40}`} role="img" aria-label="Ein Weihnachtsbaum aus gestapelten Fotobüchern, darüber fliegt ein Flugzeug ein Herz">
        <defs><mask id="spur" maskUnits="userSpaceOnUse" x="-80" y="0" width="720" height="260"><path className="zug" d={FLUG} pathLength="1" fill="none" stroke="#fff" strokeWidth="14" /></mask></defs>
        {BAENDE.map(([b, farbe, v], i) => <rect key={i} x={320 - b / 2 + v} y={OBEN + i * (DICKE + 4)} width={b} height={DICKE} fill={farbe} />)}
        <rect x="298" y={unten} width="44" height="40" fill="#6a4630" />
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
