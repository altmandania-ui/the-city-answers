// What an installation is, told where it stands: over the street, never on another page. Everything it says is already
// written elsewhere in the site (the catalog, the details, the new sheets, the board); only the words that say what to do
// with a finger are its own.
import { useEffect, useRef, useState } from 'react'
import { catalogItems } from '../catalog/catalogData'
import { itemMaterials } from '../catalog/itemMaterials'
import { itemNote } from '../catalog/IsoCatalog'
import { MaterialArt } from '../catalog/MaterialArt'
import { newItem } from '../catalog/newItems'
import { Swatch } from '../catalog/Swatch'
import { cells } from '../data'
import { DetailSheet } from '../details/DetailSheet'
import { vignettesSheet } from '../details/vignettesData'

const base = import.meta.env.BASE_URL
/** what a finger can do with it */
const TRY: Record<number, string> = {
  1: 'דרכו על המשבצת האדומה',
  2: 'העבירו אצבע על הלוחות והביטו בחול',
  3: 'שלפו ספר ודפדפו בו',
  4: 'לטפו את הקיפוד',
  5: 'דפקו על החלון והזיזו אצבע על הזכוכית',
  6: 'גררו את פס הזמן',
  7: 'הזיזו את הלוח והציצו בחלון',
  8: 'גררו אסימון אל המפה',
  9: 'פתחו את הדלת והקישו על החפץ',
  10: 'גררו את הקובייה ומשכו בחוט הפנס',
  11: 'בנו מגדל מקוביות והפילו אותו',
  12: 'משכו את הכנף וקפלו את השער',
  104: 'העבירו אצבע לאורך המעקה',
  107: 'פתחו את הדלת',
  108: 'העבירו יד על האבנים הצהובות',
  109: 'גררו גולה אל הפתח',
  111: 'דרכו על המשבצת האדומה',
  207: 'תופפו, ואז חכו לתשובה',
  208: 'טפחו על כובע ותפסו את האור',
  209: 'ציירו באצבע, או הניחו יד',
  214: 'העבירו יד על הפרחים',
}
/** the answers of the board that have no sheet of their own: 100 and the number of their square */
/** two installations share one sheet of details: what the second is, from its own name */
const OWN: Record<number, string> = { 3: 'גדר אתר הבנייה היא גם ספרייה.' }
const told = (n: number) => {
  const cell = n > 100 && n < 200 ? cells.find((c) => c.kind === 'square' && c.id === `sq${n - 100}`) : undefined
  return cell?.kind === 'square' ? cell.responsive : ''
}

type Props = {
  /** its number on the way */
  n: number | null
  /** where it is in the picture just now */
  spot: () => { x: number; y: number } | null
  item: number
  name: string
  why: string
  picture: React.ReactNode
  /** whether one is up close to it */
  close: boolean
  /** what it has to say just now */
  word: string | null
  touched: boolean
  onNear: () => void
  onAway: () => void
}
export function StationPage({ n, spot, item, name, why, picture, close, word, touched, onNear, onAway }: Props) {
  const [more, setMore] = useState(false)
  const [mark, setMark] = useState<number | null>(null)
  const [step, setStep] = useState(0)
  const fresh = newItem(item)
  const sheet = vignettesSheet.details.find((d) => d.catalog.includes(item === 111 ? 1 : item))
  const own = catalogItems.find((c) => c.n === item)
  const mats = itemMaterials(item)
  const first = fresh ? fresh.sentence.slice(0, fresh.sentence.indexOf('. ') + 1) || fresh.sentence : told(item) || OWN[item] || sheet?.intro || (own ? itemNote(own) : '')
  const rich = !!(fresh || sheet || mats.length)
  const page = useRef<HTMLElement>(null)
  const line = useRef<SVGSVGElement>(null)
  // a dotted line from the words to the thing itself, as the board ties its squares to their drawings
  useEffect(() => {
    let id = 0
    const draw = () => {
      id = requestAnimationFrame(draw)
      const [svg, box] = [line.current, page.current]
      if (!svg || !box) return
      const to = spot()
      const [x, y] = [box.offsetLeft, box.offsetTop + 34]
      const seen = !!to && !close && !more && (to.x < x - 26 || to.y < box.offsetTop - 20)
      svg.style.opacity = seen ? '1' : '0'
      if (!seen) return
      const from = to.x < x - 26 ? [x, y] : [Math.min(box.offsetLeft + box.offsetWidth - 24, Math.max(x + 24, to.x)), box.offsetTop]
      svg.querySelectorAll('path').forEach((p) => p.setAttribute('d', `M${from.join()}L${to.x.toFixed(1)},${to.y.toFixed(1)}`))
      svg.querySelector('circle')!.setAttribute('transform', `translate(${to.x.toFixed(1)} ${to.y.toFixed(1)})`)
    }
    draw()
    return () => cancelAnimationFrame(id)
  })
  return (
    <>
    <svg ref={line} className="wk-tie" aria-hidden="true"><path className="is-under" /><path /><circle r="6" /></svg>
    <section ref={page} className={`wk-page${close ? ' is-close' : ''}${more ? ' is-more' : ''}`} aria-label={name}>
      <header>
        {!(more && rich) && <span className="wk-pic">{picture}</span>}
        <div>
          <h2>{n !== null && <b className="wk-n">{n}</b>}{name}</h2>
          <p>{first}</p>
        </div>
      </header>

      {more && fresh && (
        <figure className="wk-story">
          <img key={step} src={`${base}${fresh.image.replace(/\.svg$/, `-${step + 1}.svg`)}`} alt="" />
          <figcaption aria-live="polite">{fresh.steps[step].text}</figcaption>
          <div role="group" aria-label="איך זה עובד">
            {fresh.steps.map((s, i) => <button key={s.head} type="button" aria-pressed={i === step} aria-label={s.head} onClick={() => setStep(i)}>{i + 1}</button>)}
          </div>
        </figure>
      )}
      {more && !fresh && sheet && (
        <div className="wk-parts">
          <DetailSheet compact sheet={vignettesSheet} detail={sheet.id} onDetail={() => {}} mark={mark} onMark={setMark} />
        </div>
      )}
      {more && (fresh ? fresh.materials.length > 0 : mats.length > 0) && (
        <ul className="wk-mats" aria-label="חומרים">
          {fresh ? fresh.materials.map(([n, art]) => <li key={n}><span><MaterialArt kind={art} /></span>{n}</li>) : mats.map((m) => <li key={m.name}><span><Swatch p={m.photo} /></span>{m.name}</li>)}
        </ul>
      )}
      {(close || !touched) && (
        <p className="wk-try" role="status">
          <svg width="26" height="30" viewBox="0 0 26 30" aria-hidden="true" fill="#fff" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" strokeLinecap="round"><path d="M9.5,17 V5.2 a2.4,2.4 0 0 1 4.8,0 V13 l6.2,1.5 a3,3 0 0 1 2.2,3.4 L21.5,24 a5,5 0 0 1 -4.9,4 H12.6 a5,5 0 0 1 -4,-2 L3.2,18.8 a2.1,2.1 0 0 1 3.2,-2.7 Z" /></svg>
          {word ?? TRY[item]}
        </p>
      )}
      <p className="wk-why"><b>למה כאן</b> {why}</p>
      <footer>
        {/* the red square is where she already stands: there is nothing to come closer to */}
        {close ? <button type="button" className="wk-word" onClick={onAway}>חזרה לדרך</button> : <button type="button" className="wk-word" onClick={onNear}>להתקרב ולגעת</button>}
        {rich && <button type="button" className="wk-more" aria-expanded={more} onClick={() => setMore(!more)}>{more ? 'פחות' : 'איך זה עובד'}</button>}
      </footer>
    </section>
    </>
  )
}
