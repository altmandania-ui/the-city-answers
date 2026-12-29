// "בדיקה ברחוב": a catalog item in a real photograph of a street. A photograph and an address, the two edges of the sidewalk, two sketches to
// choose from, the item moved, turned and sized by hand, and at the end a render. The width of the sidewalk (widths.ts) is what
// gives the picture its scale. The photograph stays in this browser.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { RULES } from '../catalog/streetRules'
import { EYE, groundAt, lensOf, pointOf, viewAt, viewOf, type Lines, type P2, type View } from './camera'
import { streetOf, type Post } from './detect'
import { HOSTS } from './dress'
import './instreet.css'
import { allTests, drop, keep, type Light, type Shot, type Stand, type Test } from './saved'
import { Stage } from './stage'
import { read, streets, widthAt, widths, type Found, type Widths } from './widths'

type Step = 'photo' | 'lines' | 'pick' | 'move' | 'done'
const LIGHTS: { id: Light; name: string }[] = [
  { id: 'soft', name: 'צל רך' },
  { id: 'right', name: 'שמש מימין' },
  { id: 'left', name: 'שמש משמאל' },
  { id: 'back', name: 'שמש מאחורי הצלם' },
  { id: 'front', name: 'שמש מול הצלם' },
]
const LONG = 2400
const metres = (v: number) => `${(Math.round(v * 10) / 10).toFixed(1)} מ׳`
const startLines = (road: Shot['road'], front = false): Lines => {
  if (front) return { wall: [[0.08, 0.68], [0.92, 0.68]], kerb: [[0.08, 0.92], [0.92, 0.92]] }
  const left: [P2, P2] = [[0.08, 0.95], [0.4, 0.62]]
  const right: [P2, P2] = [[0.92, 0.95], [0.6, 0.62]]
  return road === 'right' ? { wall: left, kerb: right } : { wall: right, kerb: left }
}
/** the same photograph serves every item that is opened after it */
let last: Shot | null = null

async function canvasOf(photo: Blob) {
  const img = await createImageBitmap(photo)
  const k = Math.min(1, LONG / Math.max(img.width, img.height))
  const c = document.createElement('canvas')
  ;[c.width, c.height] = [Math.round(img.width * k), Math.round(img.height * k)]
  c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height)
  img.close()
  return c
}

export default function InStreet({ item, name, side }: { item: number; name: string; /** where its words go, beside the picture */ side: HTMLElement | null }) {
  const [shot, setShot] = useState<Shot | null>(last)
  const [early, setEarly] = useState('')
  const [step, setStep] = useState<Step>(last ? 'lines' : 'photo')
  const [stand, setStand] = useState<Stand | null>(null)
  const [sketches, setSketches] = useState<{ name: string; stand: Stand; src: string }[]>([])
  const [setting, setSetting] = useState(false)
  const [hasSetting, setHas] = useState(false)
  const [trust, setTrust] = useState<'gis' | 'photo' | null>(null)
  const [done, setDone] = useState<number | null>(null)
  const [picture, setPicture] = useState<{ blob: Blob; url: string } | null>(null)
  const [before, setBefore] = useState(false)
  const [word, setWord] = useState<string | null>(null)
  const [saved, setSaved] = useState<Test[]>([])
  const [ready, setReady] = useState(0)
  const [all, setAll] = useState<Widths | null | 'down'>(null)
  const [over, setOver] = useState(false)
  const stage = useRef<Stage | null>(null)
  const frame = useRef<HTMLDivElement>(null)
  const held = useRef<{ s: number; t: number } | null>(null)
  const host = HOSTS[item]
  /** the posts that were found in the picture; null: not looked for yet */
  const [onStreet, setFound] = useState<Post[] | null>(null)
  /** which of the marks is held */
  const [cleared, setCleared] = useState<{ shot: Shot; stand: Stand | null; step: Step; setting: boolean } | null>(null)
  const [mark, setMark] = useState<number | null>(null)
  /** what a drag does: along the ground, or up and down */
  const [way, setWay] = useState<'floor' | 'up'>('floor')

  useEffect(() => void widths().then(setAll, () => setAll('down')), [])
  useEffect(() => void allTests().then(setSaved), [])
  useEffect(() => () => void (stage.current?.end(), (stage.current = null)), [])
  useEffect(() => () => void (picture && URL.revokeObjectURL(picture.url)), [picture])
  const change = useCallback((part: Partial<Shot>) => setShot((s) => (s ? (last = { ...s, ...part }) : s)), [])

  // ---------- the width: written by hand, or measured, or read off the picture ----------
  const typed = shot?.street ?? early
  const list = useMemo(() => (all && all !== 'down' ? streets(all, typed) : []), [all, typed])
  const exact = !!all && all !== 'down' && !!list[0] && read(list[0]).words.length === read(typed).words.length
  const found: Found | null = exact ? widthAt(all as Widths, list[0], read(typed).house) : null
  const known = shot?.own ?? found?.width ?? null
  const guess = useMemo(() => (shot ? (shot.front ? viewAt : viewOf)(shot.lines, shot.w, shot.h, shot.mm, null) : null), [shot])
  const byGis = useMemo(() => (shot && known ? (shot.front ? viewAt : viewOf)(shot.lines, shot.w, shot.h, shot.mm, known) : null), [shot, known])
  // a width from which the picture would have been taken at the height of a knee or from a ladder does not belong to this picture
  const odd = !!byGis && (byGis.eye < 0.95 || byGis.eye > 2.3)
  const useGis = !!byGis && (trust ? trust === 'gis' : !odd || shot?.own != null)
  const view: View | null = useGis ? byGis : guess
  const viewKey = view ? [view.width, view.eye, ...view.across.toArray(), view.camera.rotation.x].join() : ''

  // the sidewalk as the path of the board: a square for every metre
  const tiles = useMemo(() => {
    if (!view || !shot || shot.front) return ''
    const [near, far] = [0, 1].map((i) => [shot.lines.wall[i], shot.lines.kerb[i]].map((p) => groundAt(view, p)?.s ?? 0))
    const on = (s: number, t: number) => { const v = pointOf(view, s, t).project(view.camera); return `${((v.x + 1) / 2).toFixed(4)},${((1 - v.y) / 2).toFixed(4)}` }
    let d = ''
    // the ends of the two lines are seldom opposite each other, and there a joint is cut short
    const cut = ([w, k]: number[], s: number) => (Math.abs(k - w) < 0.01 ? 0 : Math.max(0, Math.min(1, (s - w) / (k - w)))) * view.width
    const first = Math.min(...near)
    for (let s = Math.ceil(first + 0.05); s < Math.min(Math.max(...far), first + 10); s++) {
      let [a, b] = [0, view.width]
      if (s < Math.max(...near)) near[0] < near[1] ? (b = cut(near, s)) : (a = cut(near, s))
      if (s > Math.min(...far)) far[0] > far[1] ? (b = Math.min(b, cut(far, s))) : (a = Math.max(a, cut(far, s)))
      if (b > a) d += `M${on(s, a)}L${on(s, b)}`
    }
    return d
  }, [view, shot])

  // ---------- the stage ----------
  const photo = shot?.photo
  useEffect(() => {
    if (!photo) return
    let live = true
    void canvasOf(photo).then((c) => {
      if (!live) return
      try {
        stage.current ??= new Stage()
      } catch {
        return setWord('הדפדפן הזה לא מציג תלת־ממד, ולכן אי אפשר להציב כאן את הפרט.')
      }
      stage.current.setPhoto(c)
      frame.current?.prepend(stage.current.canvas)
      setReady((n) => n + 1)
    }, () => live && setWord('התמונה לא נפתחה. שמרו אותה כ־JPG או PNG ונסו שוב.'))
    return () => void (live = false)
  }, [photo])
  // the frame is a new one when the page goes from no photograph to a photograph
  useEffect(() => { if (stage.current && frame.current && !frame.current.contains(stage.current.canvas)) frame.current.prepend(stage.current.canvas) })
  useEffect(() => {
    const s = stage.current
    if (!s || !ready) return
    s.view = view
    s.setItem(item)
    s.setSetting(setting)
    setHas(s.hasSetting)
    if (step === 'lines' || !view) s.plain()
    if (step === 'pick' && view) {
      const show = (posts: Post[]) => setSketches(s.suggest(posts).map((k) => (s.draw(k.stand, 1000), { ...k, src: s.small(900) })))
      if (!host || host.kind === 'fence') return show([])
      // the page says that it looks, and then it does
      setFound(null)
      setSketches([])
      const kind = host.kind
      const wait = setTimeout(() => { const l = s.find(kind); setFound(l); show(l) }, 60)
      return () => clearTimeout(wait)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, item, step, viewKey, setting])
  useEffect(() => { if (ready && step === 'move' && stand) stage.current?.draw(stand) }, [ready, step, stand, viewKey, setting, item])
  // another item begins from its own sketches, in the same street
  const was = useRef(item)
  useEffect(() => {
    if (was.current === item) return
    was.current = item
    setCleared(null)
    setStand(null)
    setPicture(null)
    setDone(null)
    setSetting(false)
    setMark(null)
    setWay('floor')
    setStep((s) => (s === 'photo' || s === 'lines' ? s : 'pick'))
  }, [item])

  const take = async (file: Blob, more: Partial<Shot> = {}) => {
    setWord(null)
    try {
      const mm = lensOf(await file.slice(0, 262144).arrayBuffer())
      const c = await canvasOf(file)
      // kept no larger than it is used, and without what the camera wrote into it (where and when it was taken)
      const small = await new Promise<Blob | null>((f) => c.toBlob(f, 'image/jpeg', 0.92))
      if (!small) throw new Error('empty')
      last = { street: typed, own: null, light: 'soft', road: 'right', lines: startLines('right'), ...more, photo: small, w: c.width, h: c.height, mm }
      setShot(last)
      setTrust(null)
      setCleared(null)
      setStand(null)
      setPicture(null)
      setStep('lines')
    } catch {
      setWord('התמונה לא נפתחה. שמרו אותה כ־JPG או PNG ונסו שוב.')
    }
  }
  const render = async () => {
    const s = stage.current
    if (!s || !stand || !shot) return
    setWord(null)
    setDone(0)
    const blob = await s.render(stand, shot.light, setDone, LONG)
    setDone(null)
    if (!blob) return
    setPicture({ blob, url: URL.createObjectURL(blob) })
    setBefore(false)
    setStep('done')
  }
  const save = async () => {
    const s = stage.current
    if (!s || !stand || !shot) return
    const t: Test = { id: `${Date.now()}`, item, at: new Date().toISOString(), shot, stand, setting, small: s.small(320), picture: step === 'done' ? (picture?.blob ?? null) : null }
    try {
      await keep(t)
      setSaved(await allTests())
      setWord('נשמר בדפדפן הזה.')
    } catch {
      setWord('השמירה לא הצליחה. ייתכן שאין מקום בדפדפן.')
    }
  }
  /** back to the empty page. The saved tests stay, and what was cleared can be brought back until another photograph comes */
  const reset = () => {
    if (!shot) return
    setCleared({ shot, stand, step: step === 'done' ? 'move' : step, setting })
    last = null
    setShot(null)
    setEarly('')
    setTrust(null)
    setStand(null)
    setPicture(null)
    setMark(null)
    setSetting(false)
    setFound(null)
    setSketches([])
    setWord(null)
    setStep('photo')
  }
  const restore = () => {
    if (!cleared) return
    last = cleared.shot
    setShot(cleared.shot)
    setStand(cleared.stand)
    setSetting(cleared.setting)
    setStep(cleared.step)
    setCleared(null)
  }
  const begin = (p: Stand) => {
    setStand(p)
    setPicture(null)
    setMark(null)
    setWay(p.bare ? 'up' : 'floor')
    setStep('move')
  }
  /** between what is added on what is there, and the whole thing */
  const swap = (onIt: boolean) => {
    const s = stage.current
    if (!s || !stand) return
    const list = s.suggest(onStreet ?? [])
    const other = list.find((k) => !!k.on === onIt)
    begin(other?.stand ?? s.on([]))
  }
  const reopen = (t: Test) => {
    setCleared(null)
    last = t.shot
    setShot(t.shot)
    setTrust(null)
    setStand(t.stand)
    setSetting(t.setting)
    setWord(null)
    setPicture(t.picture ? { blob: t.picture, url: URL.createObjectURL(t.picture) } : null)
    setStep(t.picture ? 'done' : 'move')
  }

  const busy = done !== null

  // ---------- hands ----------
  const at = (e: React.PointerEvent): P2 => { const r = frame.current!.getBoundingClientRect(); return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height] }
  const down = (e: React.PointerEvent) => {
    const s = stage.current
    if (step !== 'move' || !stand || !s || busy) return
    if (stand.posts) {
      // where there is no mark yet, a press puts one
      if (host && host.kind !== 'fence') {
        const like = stand.posts.length ? stand.posts.reduce((a, b) => (Math.abs(a.s) < Math.abs(b.s) ? a : b)) : null
        const p = s.pick(host.kind, at(e), like)
        if (p) (setMark(stand.posts.length), setStand({ ...stand, posts: [...stand.posts, p] }))
      }
      return
    }
    if (!s.hits(at(e), stand.bare)) return
    ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
    if (way === 'up') {
      const g = s.rise(at(e), stand.t)
      held.current = g ? { s: stand.s - g.s, t: (stand.lift ?? 0) - g.y } : null
      return
    }
    const g = s.ground(at(e))
    // whoever takes it above the horizon moves it as if from its foot
    held.current = g ? { s: stand.s - g.s, t: stand.t - g.t } : { s: NaN, t: 0 }
  }
  const move = (e: React.PointerEvent) => {
    const s = stage.current
    if (!held.current || !stand || !s) return
    if (way === 'up') {
      const g = s.rise(at(e), stand.t)
      return void (g && put({ s: g.s + held.current.s, lift: g.y + held.current.t }))
    }
    const g = s.ground(at(e))
    if (!g) return
    if (Number.isNaN(held.current.s) || Math.abs(g.s) > 30) return void (held.current = { s: stand.s - g.s, t: stand.t - g.t })
    put({ s: g.s + held.current.s, t: g.t + held.current.t })
  }
  function put(p: Partial<Stand>) {
    const s = stage.current
    if (!stand || !s || !view) return
    const next = { ...stand, ...p }
    next.s = Math.max(view.front ? -15 : 0.6, Math.min(30, next.s))
    next.t = Math.max(-2, Math.min(view.width + 6, next.t))
    next.lift = Math.max(0, Math.min(4, next.lift ?? 0))
    // near its line it goes to it, as furniture goes to a wall
    if (p.t !== undefined && next.turn === 0 && Math.abs(next.t - s.atWall(next)) < 0.16) next.t = s.atWall(next)
    // what stood at the wall stays at it when it grows
    if (p.size !== undefined && stand.turn === 0 && Math.abs(stand.t - s.atWall(stand)) < 0.01) next.t = s.atWall(next)
    setStand(next)
  }
  const keys = (e: React.KeyboardEvent) => {
    if (step !== 'move' || !stand || stand.posts || !view || e.target !== e.currentTarget) return
    const right = view.across.clone().applyQuaternion(view.camera.quaternion.clone().invert()).x > 0 ? 1 : -1
    // along the picture and into it: facing the wall these are the other way round
    const [far, side] = view.front ? [{ t: -0.1 }, { s: 0.2 }] : [{ s: 0.1 }, { t: 0.2 * right }]
    const by = (d: { s?: number; t?: number }, k: number): Partial<Stand> => ({ ...(d.s && { s: stand.s + d.s * k }), ...(d.t && { t: stand.t + d.t * k }) })
    const rise = (k: number): Partial<Stand> => ({ lift: (stand.lift ?? 0) + 0.05 * k })
    const d = { ArrowUp: way === 'up' ? rise(1) : by(far, 1), ArrowDown: way === 'up' ? rise(-1) : by(far, -1), ArrowRight: by(side, 1), ArrowLeft: by(side, -1) }[e.key]
    if (!d) return
    e.preventDefault()
    put(d)
  }
  /** a mark on the picture: at the head of a bollard, at the foot of a tall post */
  const onPicture = (p: Post): P2 => {
    const q = short ? { ...p, y: p.h } : { ...(p.foot ?? p), y: 0 }
    const v = pointOf(view!, q.s, q.t).setY(q.y).project(view!.camera)
    return [(v.x + 1) / 2, (1 - v.y) / 2]
  }
  const footOf = (p: Post): P2 => { const v = pointOf(view!, (p.foot ?? p).s, (p.foot ?? p).t).project(view!.camera); return [(v.x + 1) / 2, (1 - v.y) / 2] }
  const short = host?.kind === 'bollard'
  const moveMark = (i: number, to: P2) => {
    if (!stand?.posts || !view) return
    const p = stand.posts[i]
    let next: Post
    if (short) {
      const [head, foot] = [onPicture(p), footOf(p)]
      next = { ...streetOf(view, to, [foot[0] + to[0] - head[0], foot[1] + to[1] - head[1]], p.h), d: p.d }
    } else {
      const g = groundAt(view, to)
      if (!g) return
      next = { ...p, ...g, foot: undefined }
    }
    setStand({ ...stand, posts: stand.posts.map((q, k) => (k === i ? next : q)) })
  }
  const drop1 = (i: number) => { if (stand?.posts) { setStand({ ...stand, posts: stand.posts.filter((_, k) => k !== i) }); setMark(null) } }
  const drag = (side: 'wall' | 'kerb', end: 0 | 1) => (e: React.PointerEvent) => {
    if (e.type === 'pointerdown') return void (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
    if (!(e.currentTarget as HTMLElement).hasPointerCapture(e.pointerId) || !shot) return
    const [x, y] = at(e)
    shift(side, end, [x, y])
  }
  const shift = (side: 'wall' | 'kerb', end: 0 | 1, p: P2) => {
    if (!shot) return
    const edge: [P2, P2] = [...shot.lines[side]]
    edge[end] = [Math.max(0, Math.min(1, p[0])), Math.max(0, Math.min(1, p[1]))]
    change({ lines: { ...shot.lines, [side]: edge } })
  }

  const room = step !== 'lines' && stand && view && stage.current?.view ? stage.current.room(stand) : null
  const rule = room && RULES.find((r) => room.free >= r.min)
  const mine = saved.filter((t) => t.item === item)
  const steps: { id: Step; name: string; can: boolean }[] = [
    { id: 'lines', name: 'הרחוב', can: !!shot },
    { id: 'pick', name: 'סקיצות', can: !!view },
    { id: 'move', name: 'הצבה', can: !!stand && !!view },
    { id: 'done', name: 'רינדור', can: !!picture },
  ]

  return (
    <>
      <div className="ins-main">
        {shot && (
          <ol className="ins-steps">
            {steps.map((s, i) => (
              <li key={s.id}><button type="button" disabled={!s.can || busy} aria-current={step === s.id ? 'step' : undefined} onClick={() => setStep(s.id)}><i className="ins-coin">{i + 1}</i>{s.name}</button></li>
            ))}
          </ol>
        )}
        {!shot && (
          <label className={`ins-drop${over ? ' is-over' : ''}`} onDragOver={(e) => (e.preventDefault(), setOver(true))} onDragLeave={() => setOver(false)} onDrop={(e) => { e.preventDefault(); setOver(false); const f = e.dataTransfer.files[0]; if (f) void take(f) }}>
            <input type="file" accept="image/*" onChange={(e) => e.target.files?.[0] && void take(e.target.files[0])} />
            {/* one square of the board, large: whoever brings a street stands on it, and it turns yellow as the street arrives */}
            <svg className="ins-tile" viewBox="0 0 1000 560" preserveAspectRatio="none" aria-hidden="true">
              <path className="is-side" d="M22,510 Q480,460 942,488 L942,520 Q480,492 22,542 Z" />
              <path className="is-face" d="M40,64 Q500,8 968,48 L942,488 Q480,460 22,510 Z" />
              <path className="is-now" d="M62,86 Q500,32 944,70 L920,466 Q480,440 46,487 Z" />
            </svg>
            <img className="ins-child" src={`${import.meta.env.BASE_URL}illustrations/child-catalog.svg`} alt="" />
            <b><i className="ins-coin" aria-hidden="true">+</i>להוסיף תמונה של הרחוב</b>
            <span>לוחצים או גוררים לכאן. אפשר תמונה לאורך המדרכה או מול הקיר, העיקר ששני השוליים של המדרכה נראים בה.</span>
          </label>
        )}
        {shot && step === 'pick' && host && host.kind !== 'fence' && !onStreet && <p className="ins-word" role="status">מחפשים {host.many} בתמונה</p>}
        {shot && step === 'pick' && (
          <ul className="ins-sketches">
            {sketches.map((k, i) => (
              <li key={k.name}><button type="button" onClick={() => begin(k.stand)}><img src={k.src} alt={`סקיצה: ${name}, ${k.name}`} /><b><i className="ins-coin" aria-hidden="true">{i + 1}</i>{k.name}</b></button></li>
            ))}
          </ul>
        )}
        {shot && (
          <div className="ins-frame-hold" hidden={step === 'pick'}>
            <div ref={frame} className={`ins-frame is-${step}${stand?.posts ? ' has-marks' : ''}`} style={{ aspectRatio: `${shot.w} / ${shot.h}`, '--r': shot.w / shot.h } as React.CSSProperties} onPointerDown={down} onPointerMove={move} onPointerUp={() => (held.current = null)} onPointerCancel={() => (held.current = null)}
              tabIndex={step === 'move' ? 0 : undefined} role={step === 'move' ? 'application' : undefined} aria-label={step === 'move' ? `${name} בתמונה.${stand?.posts ? '' : ' החצים מזיזים אותו'}` : undefined} onKeyDown={keys}>
              {step === 'lines' && (
                <>
                  <svg viewBox="0 0 1 1" preserveAspectRatio="none" aria-hidden="true">
                    <path className="is-ground" d={`M${shot.lines.wall[0].join()}L${shot.lines.wall[1].join()}L${shot.lines.kerb[1].join()}L${shot.lines.kerb[0].join()}Z`} />
                    {tiles && <path className="is-joint" d={tiles} />}
                    {(['wall', 'kerb'] as const).map((k) => <path key={`${k}-line`} className="is-line" d={`M${shot.lines[k][0].join()}L${shot.lines[k][1].join()}`} />)}
                    {(['wall', 'kerb'] as const).map((k) => <path key={k} className={`is-${k}`} d={`M${shot.lines[k][0].join()}L${shot.lines[k][1].join()}`} />)}
                  </svg>
                  {(['wall', 'kerb'] as const).flatMap((k) => ([0, 1] as const).map((i) => {
                    const p = shot.lines[k][i]
                    const by = drag(k, i)
                    return (
                      <button key={k + i} type="button" className={`ins-grip is-${k}`} style={{ left: `${p[0] * 100}%`, top: `${p[1] * 100}%` }} aria-label={`${k === 'wall' ? 'השוליים שליד הקיר' : 'השוליים שליד הכביש'}, ${i ? 'רחוק' : 'קרוב'}`} onPointerDown={by} onPointerMove={by}
                        onKeyDown={(e) => { const d = { ArrowUp: [0, -0.005], ArrowDown: [0, 0.005], ArrowLeft: [-0.005, 0], ArrowRight: [0.005, 0] }[e.key]; if (d) { e.preventDefault(); shift(k, i, [p[0] + d[0], p[1] + d[1]]) } }}>
                        {i === 0 && <span>{k === 'wall' ? 'קיר' : 'כביש'}</span>}
                      </button>
                    )
                  }))}
                </>
              )}
              {step === 'move' && !busy && stand?.posts && view && stand.posts.map((p, i) => {
                const [x, y] = onPicture(p)
                return (
                  <button key={i} type="button" className="ins-grip is-mark" aria-pressed={mark === i} disabled={busy} style={{ left: `${x * 100}%`, top: `${y * 100}%` }} aria-label={`${host?.one ?? ''} ${i + 1}. החצים מזיזים, מקש המחיקה מוחק`}
                    onPointerDown={(e) => { e.stopPropagation(); setMark(i); e.currentTarget.setPointerCapture(e.pointerId); const [a, b] = at(e); held.current = { s: x - a, t: y - b } }}
                    onPointerMove={(e) => { if (!held.current || !e.currentTarget.hasPointerCapture(e.pointerId)) return; e.stopPropagation(); const [a, b] = at(e); moveMark(i, [a + held.current.s, b + held.current.t]) }}
                    onFocus={() => setMark(i)}
                    onKeyDown={(e) => { if (e.key === 'Delete' || e.key === 'Backspace') return drop1(i); const d = { ArrowUp: [0, -0.003], ArrowDown: [0, 0.003], ArrowLeft: [-0.003, 0], ArrowRight: [0.003, 0] }[e.key]; if (d) { e.preventDefault(); moveMark(i, [x + d[0], y + d[1]]) } }} />
                )
              })}
              {step === 'done' && picture && !before && <img className="ins-picture" src={picture.url} alt={`הדמיה: ${name}${typed ? `, ${typed}` : ''}`} />}
              {busy && <div className="ins-wait" role="status"><div className="ins-way" aria-hidden="true">{Array.from({ length: 10 }, (_, i) => <i key={i} className={(done ?? 0) * 10 > i + 0.5 ? 'is-past' : undefined} />)}<img src={`${import.meta.env.BASE_URL}illustrations/child-catalog.svg`} alt="" style={{ insetInlineStart: `${Math.min(95, (done ?? 0) * 100)}%` }} /></div><span>מרנדרים {Math.round((done ?? 0) * 100)}%</span></div>}
            </div>
          </div>
        )}
        {word && <p className="ins-word" role="status">{word}</p>}
      </div>

      {side && createPortal(
      <div className="ins-side">
        {(step === 'photo' || step === 'lines') && (
          <section>
            <label className="ins-label" htmlFor="ins-street">איזה רחוב?</label>
            <input id="ins-street" type="text" autoComplete="off" placeholder="למשל: דוד ילין 11" value={typed} disabled={busy} onChange={(e) => setStreet(e.target.value)} />
            {typed && !exact && list.length > 0 && (
              <ul className="ins-names" aria-label="רחובות מתאימים">
                {list.slice(0, 5).map((n) => <li key={n}><button type="button" onClick={() => setStreet(`${n}${read(typed).house ? ` ${read(typed).house}` : ''}`)}>{n}</button></li>)}
              </ul>
            )}
            {typed && <Width all={all} found={found} own={shot?.own ?? null} none={!list.length} />}
          </section>
        )}

        {shot && step === 'lines' && (
          <section>
            <h3>איך התמונה צולמה?</h3>
            <div className="ins-choice" role="group" aria-label="איך התמונה צולמה">
              {([false, true] as const).map((f) => <button key={`${f}`} type="button" aria-pressed={!!shot.front === f} onClick={() => !!shot.front !== f && change({ front: f, lines: startLines(shot.road, f) })}>{f ? 'מול הקיר' : 'לאורך המדרכה'}</button>)}
            </div>
            <h3>איפה המדרכה בתמונה?</h3>
            <p>גוררים את ארבע הנקודות כך ששני הקווים ישבו על שולי המדרכה: אחד ליד הקיר ואחד ליד הכביש. {!shot.front && 'כל משבצת ורודה היא מטר. '}לפי הקווים והרוחב הפרט מקבל את הגודל הנכון.</p>
            {!shot.front && <div className="ins-choice" role="group" aria-label="באיזה צד הכביש">
              {(['right', 'left'] as const).map((r) => <button key={r} type="button" aria-pressed={shot.road === r} onClick={() => shot.road !== r && change({ road: r, lines: { wall: shot.lines.kerb, kerb: shot.lines.wall } })}>{r === 'right' ? 'הכביש מימין' : 'הכביש משמאל'}</button>)}
            </div>}
            {!view && shot.front && <p className="ins-warn">הקו של הקיר צריך לעבור מצד לצד, והקו של הכביש מתחתיו.</p>}
            {!view && !shot.front && <p className="ins-warn">שני הקווים צריכים להתקרב זה לזה ככל שהם מתרחקים. אם המדרכה מצולמת מהצד, בחרו ״מול הקיר״.</p>}
            {view && !known && shot.front && <p>בלי רוחב ידוע, הגודל מחושב כאילו המדרכה ברוחב 2.5 מ׳. אם מדדתם, כתבו כאן.</p>}
            {view && !known && !shot.front && <p>בלי רוחב ידוע, הגודל מחושב כאילו המצלמה הייתה בגובה {EYE.toFixed(2)} מ׳. כך המדרכה יוצאת כ־{metres(view.width)}. אם מדדתם, כתבו כאן.</p>}
            {odd && byGis && guess && shot.own === null && (
              <div className="ins-warn">
                <p>הרוחב שנמדד לא מתיישב עם התמונה: כדי שהמדרכה תהיה {metres(byGis.width)}, המצלמה הייתה צריכה לעמוד בגובה {metres(byGis.eye)}.</p>
                <div className="ins-choice" role="group" aria-label="לפי מה לקבוע את הגודל">
                  <button type="button" aria-pressed={!useGis} onClick={() => setTrust('photo')}>לפי התמונה, {metres(guess.width)}</button>
                  <button type="button" aria-pressed={useGis} onClick={() => setTrust('gis')}>לפי הנתון, {metres(byGis.width)}</button>
                </div>
              </div>
            )}
            <label className="ins-own">מדדתם בעצמכם?<input type="number" min="0.5" max="15" step="0.1" inputMode="decimal" value={shot.own ?? ''} onChange={(e) => change({ own: +e.target.value >= 0.5 && +e.target.value <= 15 ? +e.target.value : null })} />מ׳</label>
            <button type="button" className="ins-go" disabled={!view || !ready} onClick={() => setStep('pick')}>להראות סקיצות</button>
          </section>
        )}

        {step === 'pick' && (
          <section>
            <h3>איפה הפרט יעמוד?</h3>
            {host?.kind === 'fence' && <p>אם יש ברחוב גדר, מלבישים עליה רק את התוספת. אם אין, מציבים את הפריט השלם עם הגדר שלו.</p>}
            {host && host.kind !== 'fence' && onStreet && (onStreet.length
              ? <p>{onStreet.length > 1 ? `מצאנו בתמונה ${onStreet.length} ${host.many}` : `מצאנו בתמונה ${host.one} אחד`}. אפשר להלביש רק את התוספת על מה שכבר עומד ברחוב, או להציב פריט שלם.</p>
              : <p>לא מצאנו בתמונה {host.many}, ולכן הסקיצות מציבות פריט שלם. אם יש {host.many}, אפשר לסמן אותם ביד.</p>)}
            {host && host.kind !== 'fence' && onStreet && !onStreet.length && <button type="button" className="ins-quiet" onClick={() => stage.current && begin(stage.current.on([]))}>לסמן {host.many} ביד</button>}
            <p>בוחרים סקיצה אחת. אחר כך אפשר להזיז ולשנות אותה.</p>
          </section>
        )}

        {shot && step === 'move' && stand && (
          <section>
            <h3>מזיזים ומתאימים</h3>
            {host && (
              <div className="ins-choice" role="group" aria-label="מה מציבים">
                <button type="button" aria-pressed={!!(stand.posts || stand.bare)} disabled={busy} onClick={() => !(stand.posts || stand.bare) && swap(true)}>על ה{host.kind === 'fence' ? host.one : host.many} שבתמונה</button>
                <button type="button" aria-pressed={!(stand.posts || stand.bare)} disabled={busy} onClick={() => (stand.posts || stand.bare) && swap(false)}>פריט שלם</button>
              </div>
            )}
            {stand.posts ? (
              <>
                <p>{stand.posts.length ? `גוררים כל עיגול ${short ? 'לראש העמודון' : 'לרגל של העמוד'}.` : `לוחצים בתמונה על ${short ? 'ראש של עמודון' : 'הרגל של העמוד'}, והתוספת מתלבשת עליו.`} {stand.posts.length > 0 && 'לחיצה במקום אחר בתמונה מוסיפה עוד אחד.'}</p>
                {mark !== null && stand.posts[mark] && <button type="button" className="ins-quiet" disabled={busy} onClick={() => drop1(mark)}>למחוק את הסימון הנבחר</button>}
              </>
            ) : (
              <>
                <p>גוררים את הפרט בתמונה. אפשר גם עם מקשי החצים.</p>
                <div className="ins-choice" role="group" aria-label="לאן הגרירה מזיזה">
                  <button type="button" aria-pressed={way === 'floor'} disabled={busy} onClick={() => setWay('floor')}>גרירה על הרצפה</button>
                  <button type="button" aria-pressed={way === 'up'} disabled={busy} onClick={() => setWay('up')}>גרירה למעלה ולמטה</button>
                </div>
              </>
            )}
            <label className="ins-range"><span>גודל <b>{Math.round(stand.size * 100)}%</b></span><input type="range" min="30" max="250" step="5" value={Math.round(stand.size * 100)} disabled={busy} onChange={(e) => put({ size: +e.target.value / 100 })} /></label>
            <p className="ins-grey">{stand.size === 1 ? (stand.posts && short ? 'מותאם לעובי של כל עמודון.' : 'זה הגודל שתוכנן.') : `${stand.size > 1 ? 'גדול' : 'קטן'} ב־${Math.round(Math.abs(stand.size - 1) * 100)}% מהגודל שתוכנן.`}</p>
            {!(stand.posts && short) && (
              <>
                <label className="ins-range"><span>גובה מהקרקע <b>{(stand.lift ?? 0).toFixed(2)} מ׳</b></span><input type="range" min="0" max="3" step="0.05" value={stand.lift ?? 0} disabled={busy} onChange={(e) => put({ lift: +e.target.value })} /></label>
                <label className="ins-range"><span>סיבוב <b>{stand.turn}°</b></span><input type="range" min="-180" max="180" step="5" value={stand.turn} disabled={busy} onChange={(e) => put({ turn: +e.target.value })} /></label>
                <div className="ins-choice">
                  <button type="button" disabled={busy} onClick={() => stage.current && put({ turn: stage.current.facing(stand) })}>חזית אלינו</button>
                  <button type="button" disabled={busy} onClick={() => put({ turn: ((stand.turn + 90 + 540) % 360) - 180 })}>רבע סיבוב</button>
                  {!stand.posts && <button type="button" disabled={busy} onClick={() => stage.current && put({ turn: 0, t: stage.current.atWall(stand) })}>להצמיד לקיר</button>}
                  <button type="button" aria-pressed={!!stand.mirror} disabled={busy} onClick={() => put({ mirror: !stand.mirror })}>תמונת מראה</button>
                </div>
              </>
            )}
            {hasSetting && !stand.posts && !stand.bare && <label className="ins-check"><input type="checkbox" checked={setting} disabled={busy} onChange={(e) => setSetting(e.target.checked)} />{item === 2 ? 'עם הריצוף והגדר שבשרטוט' : [3, 7, 9].includes(item) ? 'עם אתר הבנייה שמאחורי הגדר' : item === 208 || item === 214 ? 'עם הקרקע שבשרטוט' : 'עם הקיר שבשרטוט'}</label>}
            {room && view && (
              <p className={rule ? 'ins-room' : 'ins-room is-tight'}>
                {room.over > 0.05 && item !== 12 && <>הפרט יוצא {metres(room.over)} מעבר לשפת המדרכה. </>}
                <b>נשארים {!rule && room.free > 1.05 ? `${room.free.toFixed(2)} מ׳` : metres(room.free)} למעבר</b> מתוך {metres(view.width)}. {rule ? `${rule.short}.` : 'צר מדי: תקנות הנגישות דורשות לפחות 1.10 מ׳.'}
              </p>
            )}
            <h3>האור בתמונה</h3>
            <div className="ins-choice" role="group" aria-label="האור בתמונה">
              {LIGHTS.map((l) => <button key={l.id} type="button" aria-pressed={shot.light === l.id} disabled={busy} onClick={() => change({ light: l.id })}>{l.name}</button>)}
            </div>
            <p className="ins-grey">בוחרים לפי הצללים שבתמונה. רואים את זה ברינדור.</p>
            <div className="ins-acts">
              <button type="button" className="ins-go" disabled={busy} onClick={() => void render()}>רינדור</button>
              <button type="button" className="ins-quiet" disabled={busy} onClick={() => void save()}>שמירה</button>
            </div>
          </section>
        )}

        {step === 'done' && picture && (
          <section>
            <h3>{typed || 'ההדמיה'}</h3>
            <div className="ins-choice" role="group" aria-label="לפני ואחרי">
              <button type="button" aria-pressed={before} onClick={() => (stage.current?.plain(), setBefore(true))}>לפני</button>
              <button type="button" aria-pressed={!before} onClick={() => setBefore(false)}>אחרי</button>
            </div>
            <div className="ins-acts">
              <a className="ins-go" href={picture.url} download={`${name}${typed ? ` - ${typed}` : ''}.jpg`}>להוריד את התמונה</a>
              <button type="button" className="ins-quiet" onClick={() => void save()}>שמירה</button>
              <button type="button" className="ins-quiet" onClick={() => setStep('move')}>להמשיך להזיז</button>
            </div>
            <p className="ins-grey">הדמיה של מודל הפרט בתוך התמונה. היא לא יודעת מה עומד לפניו: עץ או רכב שקרובים יותר לצלם יוסתרו מאחוריו.</p>
          </section>
        )}

        {shot && !busy && (
          <div className="ins-acts">
            <label className="ins-swap">תמונה אחרת<input type="file" accept="image/*" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void take(f) }} /></label>
            <button type="button" className="ins-quiet" onClick={reset}>איפוס</button>
          </div>
        )}
        {!shot && cleared && <button type="button" className="ins-quiet" onClick={restore}>להחזיר את מה שאופס</button>}
        {mine.length > 0 && !busy && (
          <section>
            <h3>שמורים</h3>
            <ul className="ins-saved">
              {mine.map((t) => (
                <li key={t.id}>
                  <button type="button" onClick={() => reopen(t)}><img src={t.small} alt="" /><span>{t.shot.street || 'בלי כתובת'}{t.picture ? ' · רינדור' : ' · סקיצה'}</span></button>
                  <button type="button" className="ins-drop-one" aria-label={`למחוק את ${t.shot.street || 'השמירה'}`} onClick={() => void drop(t.id).then(allTests).then(setSaved)}>למחוק</button>
                </li>
              ))}
            </ul>
          </section>
        )}
        <p className="ins-grey">התמונות נשארות בדפדפן הזה ולא נשלחות לשום מקום.</p>
      </div>,
      side)}
    </>
  )

  function setStreet(text: string) {
    setTrust(null)
    if (shot) change({ street: text, own: null })
    else setEarly(text)
  }
}

/** what is known of the sidewalk at that address, and how */
function Width({ all, found, own, none }: { all: Widths | null | 'down'; found: Found | null; own: number | null; none: boolean }) {
  if (own) return <p className="ins-width"><b>{metres(own)}</b> רוחב המדרכה, לפי המדידה שלכם.</p>
  if (!all) return <p className="ins-grey" role="status">מחפשים את הרחוב</p>
  if (all === 'down') return <p className="ins-grey">נתוני הרוחב לא נטענו. אפשר לכתוב את הרוחב ביד.</p>
  if (!found) return none ? <p className="ins-grey">אין לנו רוחב מדרכה לרחוב הזה. המדידות קיימות רק סביב בתי הספר בתל אביב. אפשר לכתוב את הרוחב ביד.</p> : null
  if (!found.width) return <p className="ins-grey">המדרכה ליד הבית הזה לא נמדדה. {found.from > 0 && <>ברחוב הזה היא בין {metres(found.from)} ל־{metres(found.to)}. </>}אפשר לכתוב את הרוחב ביד.</p>
  return (
    <p className="ins-width">
      <b>{metres(found.width)}</b> רוחב המדרכה{found.near ? `, לפי בית ${found.near} הסמוך` : found.house === null ? `, האמצע ברחוב הזה. הטווח: ${metres(found.from)} עד ${metres(found.to)}. עם מספר בית זה מדויק יותר` : ''}.
      <small>נמדד מתצלום האוויר של העירייה מ־2026 ומגבולות המגרשים. ייתכן הבדל של כחצי מטר.</small>
    </p>
  )
}
