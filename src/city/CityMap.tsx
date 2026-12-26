// The whole city, as its schools: a point for each one on the city's main roads. A press on a point opens the school.
import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import { isHigh, type City, type CitySchool } from './city'

const NEAR = 26 // px: a press this close to a point is a press on it

export function CityMap({ city, lit, onLight, onPick }: { city: City; lit: string | null; onLight: (id: string | null) => void; onPick: (s: CitySchool) => void }) {
  const box = useRef<HTMLDivElement>(null)
  const [size, setSize] = useState({ w: 900, h: 700 })
  useLayoutEffect(() => {
    const el = box.current!
    const read = () => setSize({ w: Math.max(1, el.clientWidth), h: Math.max(1, el.clientHeight) })
    read()
    const ro = new ResizeObserver(read)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  const { roads, points } = useMemo(() => {
    // the frame holds the schools, not the far roads
    const lats = city.schools.map((s) => s.at.lat)
    const lons = city.schools.map((s) => s.at.lon)
    const [south, north, west, east] = [Math.min(...lats), Math.max(...lats), Math.min(...lons), Math.max(...lons)]
    const k = Math.cos((((south + north) / 2) * Math.PI) / 180)
    const pad = Math.min(48, size.w * 0.08)
    const scale = Math.min((size.w - 2 * pad) / Math.max(1e-4, (east - west) * k), (size.h - 2 * pad) / Math.max(1e-4, north - south))
    const to = (lon: number, lat: number) => [size.w / 2 + (lon - (west + east) / 2) * k * scale, size.h / 2 - (lat - (south + north) / 2) * scale]
    return {
      roads: city.roads.filter((r) => r.length > 1).map((r) => `M${r.map(([lon, lat]) => to(lon, lat).map((n) => n.toFixed(1)).join(',')).join('L')}`).join(''),
      points: city.schools.map((s) => ({ s, p: to(s.at.lon, s.at.lat) })),
    }
  }, [city, size])
  const nearest = (e: React.PointerEvent | React.MouseEvent) => {
    const r = box.current!.getBoundingClientRect()
    const best = points.map(({ s, p }) => ({ s, d: Math.hypot(p[0] - (e.clientX - r.left), p[1] - (e.clientY - r.top)) })).sort((a, b) => a.d - b.d)[0]
    return best && best.d < NEAR ? best.s : null
  }
  const on = points.find((x) => x.s.id === lit)
  return (
    <div className="sch-map cy-map" ref={box}>
      <svg width={size.w} height={size.h} role="img" aria-label={`${city.schools.length} בתי ספר על מפת ${city.name}`} style={{ cursor: lit ? 'pointer' : undefined }}
        onPointerMove={(e) => e.pointerType === 'mouse' && onLight(nearest(e)?.id ?? null)} onPointerLeave={() => onLight(null)} onClick={(e) => { const s = nearest(e); if (s) onPick(s) }}>
        <path d={roads} fill="none" stroke="#D9D5CE" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
        {points.map(({ s, p }) => <circle key={s.id} cx={p[0]} cy={p[1]} r={isHigh(s) ? 5 : 7} fill={isHigh(s) ? '#fdfaeb' : '#C96A35'} stroke={isHigh(s) ? '#6F7F98' : '#2F2C2A'} strokeWidth={1.4} />)}
        {on && (
          <g pointerEvents="none">
            <circle cx={on.p[0]} cy={on.p[1]} r={11} fill="#FFE84F" stroke="#2F2C2A" strokeWidth={2} />
            <text x={Math.min(size.w - 90, Math.max(90, on.p[0]))} y={on.p[1] < 40 ? on.p[1] + 32 : on.p[1] - 20} textAnchor="middle" fontSize={16} fontWeight={600} fill="#2b2624" stroke="#fdfaeb" strokeWidth={5} paintOrder="stroke" strokeLinejoin="round" direction="rtl">{schoolName(on.s)}</text>
          </g>
        )}
      </svg>
    </div>
  )
}
/** OpenStreetMap has schools that nobody named; the street says where they are */
export const schoolName = (s: CitySchool) => s.name ?? (s.street ? `בית ספר ברחוב ${s.street}` : 'בית ספר בלי שם במפה')
