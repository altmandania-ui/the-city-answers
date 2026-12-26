// "הנתונים": Aya's figures of a school, asked as four plain questions. A few drawn answers are always there; every other thing
// her frame says about the school is inside the answer it belongs to, or folded at the end. Her words and her numbers are kept.
import type { ReactNode } from 'react'
import { Hours, LegendColumns, OBJECTS, PanelBody, fileOf, schools } from '../sheets/SchoolView'
import { OURS, OURS_PULLED } from '../sheets/oursData'
import { WalkCompare, WalkKey, WalkRibbon } from '../sheets/WalkRibbon'
import type { Card, School, Stat } from '../sheets/schoolTypes'
import { NEED, itemImg, itemName } from '../web/places'
import { AyaIcon, SIGN_OF, asksOf } from './aya'
import { Answer, Answers, Ask, Counts, Fold, Notes, Track, pointed, type Board, type Count } from './Facts'
import { Thing } from '../components/Things'
import { ClassesPic, HoursPic, KIDS_EACH, KidsPic, METRES_EACH, PairPic, PathPic, RoomPic, SharePic, StairsPic, WayPic } from '../components/Pictos'

const ORANGE = '#C96A35'
const metresIn = (s: string) => Number(s.replace(/[^\d.]/g, ''))
const only = (notes: { s: string }[]) => notes.map((n) => n.s)

/** a hundred percent of something, with what the other schools have */
function Bars({ card, parts }: { card: Card; parts?: { b: Board; keys: string[] } }) {
  return (
    <ul className="fq-bars">
      {card.bars?.map((x) => (
        <li key={x.label} {...(parts ? pointed(parts.b, parts.keys[0]) : {})}>
          <span>{x.label}</span>
          <b>{x.value}</b>
          <Track frac={x.frac} color={x.color ?? ORANGE} others={x.others} arnon={x.arnon} />
        </li>
      ))}
    </ul>
  )
}
/** the two ticks every bar carries */
const Ticks = ({ arnon }: { arnon: boolean }) => (
  <span className="fq-ticks">
    <span><i />בתי ספר אחרים</span>
    {arnon && <span><i className="is-arnon" />ארנון</span>}
  </span>
)

const ASK_NAME = { crossing: 'מעבר חצייה', site: 'אתר בנייה', shop: 'חנות', gap: 'קטע בלי עסק' } as const
const ASK_NEED = { crossing: 'crossing', site: 'site', shop: 'shop', gap: 'quiet' } as const
const itemsAt = (kind: keyof typeof ASK_NEED) => Object.keys(NEED).map(Number).filter((n) => {
  const needs = NEED[n].filter((x) => x !== 'front' && x !== 'sidewalk')
  return needs.length > 0 && needs.every((x) => x === ASK_NEED[kind])
})
/** the places on the walk, kind by kind, with what the catalog puts there; each one is found on the map */
function WalkPlaces({ school, b }: { school: School; b: Board }) {
  const asks = asksOf(school)
  const metres = OURS[school.slug].walk.metres
  return (
    <ul className="fq-asks">
      {(['crossing', 'site', 'shop', 'gap'] as const).map((kind) => {
        const list = asks.filter((a) => a.kind === kind)
        const items = itemsAt(kind)
        return list.length ? (
          <li key={kind}>
            <p className="fq-askname"><AyaIcon kind={kind} /><b>{ASK_NAME[kind]}</b></p>
            {items.length > 0 && <div className="fq-items">{items.map((n) => <figure key={n}><img src={`${import.meta.env.BASE_URL}${itemImg(n)}`} alt="" /><figcaption>{itemName(n)}</figcaption></figure>)}</div>}
            <div className="fq-chips">
              {list.map((a) => (
                <button key={a.id} type="button" className={`fq-chip${b.lit === `walk/${a.id}` ? ' is-lit' : ''}`} aria-pressed={b.pin === `walk/${a.id}`} onClick={(e) => b.press(`walk/${a.id}`, e.currentTarget)} {...pointed(b, `walk/${a.id}`)}>
                  {[kind === 'shop' && a.body, kind === 'gap' && a.span && `${a.span[1] - a.span[0]} מ׳`, a.fast && 'רחוב מהיר, בלי רמזור', `${Math.max(metres - a.m, 0)} מ׳ מהשער`].filter(Boolean).join(' · ')}
                </button>
              ))}
            </div>
          </li>
        ) : null
      })}
    </ul>
  )
}

/** her counts within 330 m, and the kind of mark each one is on the map */
const NEAR: [RegExp, string, string][] = [[/מעברי חצייה/, 'crossing', 'מעברים'], [/רמזור/, 'light', 'רמזורים'], [/אתרי בנייה/, 'site', 'בנייה'], [/אוטובוס/, 'bus', 'אוטובוס'], [/משחקים/, 'playground', 'גינות'], [/גני ילדים/, 'kinder', 'גנים']]
const STREET: [RegExp, string, string][] = [[/עמודי תאורה/, 'lights', 'פנסים'], [/מצלמות/, 'cameras', 'מצלמות'], [/דפיברילטור/, 'defib', 'דפיברילטור'], [/ברזיות/, 'fountains', 'ברזיות'], [/מקלטים/, 'shelters', 'מקלטים'], [/קורקינטים/, 'scooters', 'קורקינט'], [/תל־אופן/, 'bikeshare', 'תל־אופן'], [/אופניים/, 'bike', 'שביל אופניים'], [/תחבורה/, 'transit', 'נת״צ']]

export function SchoolData({ school, b, onSchool }: { school: School; b: Board; onSchool: (slug: string) => void }) {
  const [who, back, way, near, width] = school.board.sections
  const cards = school.strip.cards
  const card = (re: RegExp) => cards.find((c) => c.kind === 'measure' && re.test(c.title))!
  const [shade, noise, shelter, accidents] = [card(/צל/), card(/רעש/), card(/מקלט/), card(/תאונות/)]
  const hours = cards.find((c) => c.kind === 'hours')!
  const street = cards.find((c) => c.kind === 'counts')!
  const legend = cards.find((c) => c.kind === 'legend')
  const sign = (n: number) => <img className="fq-sign" src={fileOf(school, `sign-${n}.svg`)} alt="" />
  const pupils = who.stats![0]
  const decile = back.deciles!
  const ours = OURS[school.slug]
  const growth = school.extra?.panels.find((p) => p.years)
  const photo = school.board.photo
  const sub = pupils.sub ?? ''
  const [boys, girls, room] = [/(\d+) בנים/, /(\d+) בנות/, /ממוצע ([\d.]+)/].map((re) => re.exec(sub)?.[1])
  const hasArnon = school.slug !== 'school-arnon'
  const onMap = (kind: string, value: string): string | null => (Number(value) > 0 && OBJECTS[school.slug].list.some((o) => o.kind === kind) ? `k:${kind}` : null)
  const counts: Count[] = NEAR.flatMap(([re, kind, word]) => {
    const s = near.stats!.find((x) => re.test(x.label))
    return s ? [{ k: onMap(kind, s.value), sign: <Thing kind={kind === 'playground' ? 'garden' : kind} />, n: s.value, name: word, full: s.label }] : []
  })
  const things = STREET.flatMap(([re, layer, word]) => {
    const s = street.stats!.find((x) => re.test(x.label))
    return s ? [{ k: metresIn(s.value) > 0 && school.layers.some((l) => l.key === layer) ? layer : null, sign: <Thing kind={layer === 'lights' ? 'lamp' : layer} />, n: s.value, name: word, full: s.label }] : []
  })
  const others = street.stats!.filter((s) => !STREET.some(([re]) => re.test(s.label)))
  const way5 = (c: Card, thing: 'house' | 'car' | 'shelter'): ReactNode => <PathPic frac={c.bars![0].frac} colour={c.bars![0].color ?? ORANGE} thing={thing} />
  const [, , ped, severe, rush, pedRush] = [0, 0, ...(accidents.pairs ?? [])] as Stat[]

  return (
    <div className="fq-board">
      <Ask title="הילדים">
        <Answers look="tiles">
          <Answer b={b} k="pupils" n={pupils.value} words="תלמידים" draw={<KidsPic pupils={metresIn(pupils.value)} />}>
            <p className="fq-strong">{who.head}</p>
            <figure className="sch-photo" style={{ aspectRatio: `${photo.ratio[0]} / ${photo.ratio[1]}` }}>
              <img src={fileOf(school, 'gate.webp')} alt={photo.texts[0]} />
              {photo.gate ? <i className="sch-gate" style={{ left: `${photo.gate[0]}%`, top: `${photo.gate[1]}%`, width: `${photo.gate[2]}%` }} /> : null}
              {photo.scale ? <span className="sch-scale"><i style={{ width: `${photo.scale}%` }} />{photo.texts[1]}</span> : null}
              <figcaption className="fq-note">{photo.texts[0]}</figcaption>
            </figure>
            {only(who.notes.filter((n) => n.b)).map((n) => <p key={n} className="fq-strong">{n}</p>)}
            <p>{(pupils.sub ?? '').split('\n').join(' · ')}</p>
            <p className="fq-note">בציור: ילד אחד לכל {KIDS_EACH} תלמידים</p>
            <ul className="fq-classes">
              {who.rows!.map((r) => (
                <li key={r.label}>
                  <b>{r.label}</b>
                  <span>{r.squares.map((q, i) => <i key={i} style={q === 'open' ? { boxShadow: `inset 0 0 0 2px ${r.colors[i] ?? '#4E7FA0'}` } : { background: r.colors[i] ?? ORANGE }} />)}</span>
                  <small>{r.note}</small>
                </li>
              ))}
            </ul>
            {growth && <><p className="fq-strong">{growth.title}</p><PanelBody panel={growth} /></>}
            <Notes notes={only(who.notes.filter((n) => !n.b))} />
          </Answer>
          <Answer b={b} k="decile" n={decile.cells.find((c) => c.on)?.s ?? ''} words="עשירון טיפוח" draw={<StairsPic on={metresIn(decile.cells.find((c) => c.on)?.s ?? '0')} />}>
            <p className="fq-strong">{back.head}</p>
            <p>{decile.title}</p>
            <p>{decile.note}</p>
          </Answer>
          <Answer b={b} k="newcomers" n={back.share!.value} words="עולים" draw={<SharePic frac={back.share!.frac * 100} />}>
            <p className="fq-strong">{back.head}</p>
            {only(back.notes.filter((n) => n.b)).map((n) => <p key={n}>{n}</p>)}
            <Notes notes={[back.share!.note, ...only(back.notes.filter((n) => !n.b))]} />
          </Answer>
          {boys && girls && (
            <Answer b={b} k="pair" n={`${boys} · ${girls}`} words="בנים · בנות" draw={<PairPic frac={Number(boys) / (Number(boys) + Number(girls))} />}>
              <p>{sub.split('\n')[0]}</p>
            </Answer>
          )}
          {room && (
            <Answer b={b} k="room" n={room} words="בכיתה" draw={<RoomPic pupils={Number(room)} />}>
              <p>{sub.split('\n')[1]}</p>
            </Answer>
          )}
          <Answer b={b} k="classes" n={String(who.rows!.flatMap((r) => r.squares).length)} words="כיתות א׳–ב׳" draw={<ClassesPic rows={who.rows!} />}>
            {who.rows!.map((r) => <p key={r.label}><b>{r.label}</b> · {r.note}</p>)}
          </Answer>
        </Answers>
      </Ask>

      <Ask title="הדרך">
        <Answers look="tiles">
          <Answer b={b} k="distance" n={way.stats![1].value} words="הליכה" draw={<WayPic metres={metresIn(way.stats![1].value)} />}>
            <p className="fq-strong">{way.head}</p>
            <ul className="fq-pairs">{way.stats!.map((s) => <li key={s.label}><b>{s.value}</b><span>{s.label}</span></li>)}</ul>
            {only(way.notes.filter((n) => n.b)).map((n) => <p key={n}>{n}</p>)}
            <p className="fq-note">בציור: משבצת לכל {METRES_EACH} מ׳</p>
            <Notes notes={only(way.notes.filter((n) => !n.b))} />
          </Answer>
          {ours && (
            <Answer b={b} k="walk" n={`${ours.walk.doorShare}%`} words="ליד עסקים" draw={<PathPic frac={ours.walk.doorShare} colour="#5FA3A0" thing="shop" />}>
              <p className="fq-strong">הדרך לשער · {ours.walk.metres} מ׳</p>
              <WalkRibbon slug={school.slug} />
              <WalkKey slug={school.slug} />
              <p className="fq-strong">מקומות בדרך, ומה הקטלוג שם בהם</p>
              <WalkPlaces school={school} b={b} />
              <p className="fq-strong">שש הדרכים, באותו קנה מידה</p>
              <p className="fq-note">הקטע הארוך ביותר בלי עסק או מוסד</p>
              <WalkCompare current={school.slug} names={schools.map((x) => ({ slug: x.slug, title: x.title }))} onSchool={onSchool} />
              <p className="fq-note">עסקים ומהירות מותרת: GIS עיריית תל אביב־יפו, נמשך {OURS_PULLED}.</p>
            </Answer>
          )}
          <Answer b={b} k="shade" n={shade.big} words="בצל" draw={way5(shade, 'house')}>
            <p className="fq-strong">{shade.title}</p>
            <p>{shade.big} {shade.desc}</p>
            <Ticks arnon={hasArnon} />
            <Bars card={shade} />
            {others.map((s) => (
              <ul key={s.label} className="fq-bars"><li><span>{s.label}</span><b>{s.value}</b>{/%/.test(s.value) && <Track frac={metresIn(s.value)} color="#56657D" />}</li></ul>
            ))}
            <Notes notes={[...(shade.notes ?? []), school.strip.lead]} />
          </Answer>
          <Answer b={b} k="noise" n={noise.big} words="ברעש" draw={way5(noise, 'car')}>
            <p className="fq-strong">{noise.title}</p>
            <p>{noise.big} {noise.desc}</p>
            <Ticks arnon={hasArnon} />
            <Bars card={noise} />
            <Notes notes={[...(noise.notes ?? []), school.strip.lead]} />
          </Answer>
          <Answer b={b} k="shelter" n={shelter.big} words="ליד מקלט" draw={way5(shelter, 'shelter')}>
            <p className="fq-strong">{shelter.title}</p>
            <p>{shelter.big} {shelter.desc}</p>
            <Ticks arnon={hasArnon} />
            <Bars card={shelter} />
            <Notes notes={[...(shelter.notes ?? []), school.strip.lead]} />
          </Answer>
          <Answer b={b} k="accidents" n={accidents.big} words="תאונות" draw={<HoursPic hours={hours.hours ?? []} school={hours.school} />}>
            <p className="fq-strong">{accidents.title}</p>
            <p>{accidents.big} {accidents.desc}</p>
            <Counts b={b} parent="accidents" list={[
              ...(ped ? [{ k: Number(ped.value) ? 'accidents/ped' : null, n: ped.value, name: ped.label }] : []),
              ...(severe ? [{ k: Number(severe.value) ? 'accidents/severe' : null, n: severe.value, name: severe.label }] : []),
              ...(rush ? [{ k: Number(rush.value) ? 'accidents/hours' : null, n: rush.value, name: rush.label }] : []),
              ...(pedRush ? [{ k: null, n: pedRush.value, name: pedRush.label }] : []),
            ]} />
            <Notes notes={accidents.notes ?? []} />
            <p className="fq-strong">{hours.title}</p>
            <Hours card={hours} />
            <Notes notes={hours.notes ?? []} />
          </Answer>
        </Answers>
      </Ask>

      <Ask title="סביב השער" aside={<span className="fq-aside">330 מ׳</span>}>
        <div className="fq-things"><Counts b={b} list={counts} /></div>
      </Ask>

      <Ask title="ברחוב" aside={<span className="fq-aside">בתחום המפה</span>}>
        <div className="fq-things"><Counts b={b} list={things} /></div>
        <Notes notes={street.notes ?? []} />
        <Answers look="names">
          {near.notes.length > 0 && <Fold b={b} k="gardens" name="גינות"><p className="fq-strong">{near.head}</p>{only(near.notes).map((n) => <p key={n}>{n}</p>)}</Fold>}
          {school.extra?.panels.filter((p) => !p.years).map((p) => <Fold key={p.title} b={b} k={p.rows ? 'compare' : 'numbers'} name={p.rows ? 'השוואה' : 'מספרים'}><p className="fq-strong">{p.title}</p><PanelBody panel={p} /></Fold>)}
          <Fold b={b} k="width" name="מדרכה">
            <p className="fq-strong">{width.head}</p>
            <Notes notes={only(width.notes)} />
            <ul className="fq-measures">{width.points!.map(([code, name, blank]) => <li key={code}><i>{code}</i><b>{name}</b><small>{blank}</small></li>)}</ul>
          </Fold>
          <Fold b={b} k="legend" name="מקרא">
            <ul className="fq-legend">
              {(['risk', 'danger'] as const).filter((k) => OBJECTS[school.slug].list.some((o) => o.kind === k)).map((k) => (
                <li key={k}><button type="button" aria-pressed={b.pin === `legend/k:${k}`} onClick={(e) => b.press(`legend/k:${k}`, e.currentTarget)} {...pointed(b, `legend/k:${k}`)}><AyaIcon kind={k} />{OBJECTS[school.slug].names[k]}</button></li>
              ))}
              {legend && <li className="fq-note">{legend.title}</li>}
              {legend?.signs?.map((x) => {
                const layer = Object.keys(SIGN_OF).find((l) => SIGN_OF[l] === x.sign && school.layers.some((y) => y.key === l))
                const k = layer && `legend/${layer === 'noise65' ? 'noise' : layer === 'acc-light' ? 'ped' : layer === 'acc-severe' ? 'severe' : layer === 'acc-hours' ? 'hours' : layer === 'acc-other' ? 'accidents' : layer === 'shelter-range' ? 'shelter' : layer}`
                return <li key={x.sign}>{k ? <button type="button" aria-pressed={b.pin === k} onClick={(e) => b.press(k, e.currentTarget)} {...pointed(b, k)}>{sign(x.sign)}{x.label}</button> : <span>{sign(x.sign)}{x.label}</span>}</li>
              })}
            </ul>
            {school.legend ? <LegendColumns url={fileOf(school, 'legend.svg')} /> : null}
          </Fold>
          <Fold b={b} k="src" name="מקורות">
            {school.subtitle.concat(school.version, school.strip.title, school.extra?.title ?? []).map((t) => <p key={t}>{t}</p>)}
            <Notes notes={[school.strip.lead, ...school.board.sources, school.strip.sources, ...school.tag]} />
          </Fold>
        </Answers>
      </Ask>
    </div>
  )
}
