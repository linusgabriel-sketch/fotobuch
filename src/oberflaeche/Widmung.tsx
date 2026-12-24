import { WIDMUNG } from '../konfig/widmung'
import { Knopf } from './bausteine'
import './widmung.css'

const HERZ = 'M100 168 C 40 122 14 92 14 58 C 14 30 35 12 58 12 C 77 12 92 23 100 40 C 108 23 123 12 142 12 C 165 12 186 30 186 58 C 186 92 160 122 100 168'
const LICHTER = ['#ffcf5c', '#ff6b6b', '#7ad9a8', '#7cc4ff', '#ff9ed2']
/** Gleichmäßig gestreut, aber immer gleich */
const streu = (i: number, n: number) => ((i * n) % 1 + 1) % 1

export function Widmung({ zu }: { zu: () => void }) {
  return (
    <main className="widmung">
      <div className="schnee" aria-hidden>
        {Array.from({ length: 46 }, (_, i) => {
          const g = 3 + streu(i, 0.37) * 6
          return <i key={i} style={{ left: `${streu(i, 0.618) * 100}%`, width: g, height: g, opacity: 0.35 + streu(i, 0.29) * 0.6, animationDuration: `${9 + streu(i, 0.43) * 11}s`, animationDelay: `${-streu(i, 0.71) * 20}s` }} />
        })}
      </div>
      <svg className="kette" viewBox="0 0 1000 110" preserveAspectRatio="xMidYMin slice" aria-hidden>
        {[0, 1, 2, 3].map((b) => <path key={b} d={`M${b * 250} 8 Q ${b * 250 + 125} 104 ${b * 250 + 250} 8`} fill="none" stroke="#3d5a4c" strokeWidth="2.5" />)}
        {Array.from({ length: 28 }, (_, i) => {
          const t = (i % 7 + 0.5) / 7, x = Math.floor(i / 7) * 250 + t * 250, y = 8 + 2 * t * (1 - t) * 96
          return <g key={i} className="licht" style={{ animationDelay: `${-streu(i, 0.618) * 3}s`, color: LICHTER[i % 5] }}><circle cx={x} cy={y + 9} r="13" fill="currentColor" opacity=".22" /><ellipse cx={x} cy={y + 9} rx="4.5" ry="6.5" fill="currentColor" /></g>
        })}
      </svg>
      <div className="brief">
        <h1>{WIDMUNG.anrede}</h1>
        {WIDMUNG.absaetze.map((a) => <p key={a}>{a}</p>)}
        <p className="wunsch">{WIDMUNG.wunsch}</p>
        <p className="wunsch">{WIDMUNG.gruss}</p>
        <svg className="herz" viewBox="-14 -14 228 204" role="img" aria-label="Ein Herz, um das ein kleines Flugzeug fliegt">
          <defs>
            <radialGradient id="rot" cx="38%" cy="28%" r="80%"><stop offset="0" stopColor="#ff7a85" /><stop offset=".55" stopColor="#e0263c" /><stop offset="1" stopColor="#a50f28" /></radialGradient>
            <mask id="spur" maskUnits="userSpaceOnUse" x="-14" y="-14" width="228" height="204"><path className="zug" d={HERZ} pathLength="1" fill="none" stroke="#fff" strokeWidth="12" /></mask>
          </defs>
          <g className="puls"><path d={HERZ} fill="url(#rot)" transform="translate(100 88) scale(.72) translate(-100 -88)" /></g>
          <path d={HERZ} fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" strokeDasharray=".1 9" mask="url(#spur)" />
          <g fill="#fff"><path d="M16 0 C16 -2 13 -3 10 -3 L4 -3 L-4 -14 L-8 -14 L-4 -3 L-10 -3 L-13 -7 L-16 -7 L-14 0 L-16 7 L-13 7 L-10 3 L-4 3 L-8 14 L-4 14 L4 3 L10 3 C13 3 16 2 16 0Z" />
            <animateMotion dur="5s" begin="0s" fill="freeze" rotate="auto" calcMode="linear" path={HERZ} /></g>
        </svg>
        <Knopf art="haupt" onClick={zu}>{WIDMUNG.knopf}</Knopf>
      </div>
      <svg className="wald" viewBox="0 0 1000 170" preserveAspectRatio="xMidYMax slice" aria-hidden>
        <path d="M0 110 Q 250 40 520 100 T 1000 80 V170 H0Z" fill="#b9cbe0" opacity=".35" />
        {[[70, 1], [150, 0.7], [905, 1.05], [830, 0.72], [960, 0.65]].map(([x, s]) => (
          <g key={x} transform={`translate(${x} 142) scale(${s})`}>
            <path d="M0 -128 L26 -84 H14 L38 -44 H22 L48 0 H-48 L-22 -44 H-38 L-14 -84 H-26Z" fill="#1f6b4f" />
            <path d="M0 -128 L13 -106 Q0 -98 -13 -106Z M-26 -84 L-20 -94 Q0 -80 20 -94 L26 -84 Q0 -72 -26 -84Z M-38 -44 L-30 -57 Q0 -40 30 -57 L38 -44 Q0 -30 -38 -44Z" fill="#fff" />
            <rect x="-6" width="12" height="14" fill="#5b3a28" />
          </g>
        ))}
        <path d="M0 142 Q 220 108 480 140 T 1000 132 V170 H0Z" fill="#f3f7fc" />
      </svg>
    </main>
  )
}
