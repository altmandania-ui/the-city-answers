// Close-ups of materials that have no real scan, drawn by hand in SVG (flat colours, no gradients or shadows).
// Each one fills a 100×100 square; it is shown inside a circle.

export type Art = 'thermo-red' | 'thermo-yellow' | 'aluminium' | 'led' | 'bronze' | 'stainless' | 'polycarbonate' | 'enamel' | 'silicone' | 'steelfence' | 'tree' | 'perforated' | 'lightcap' | 'lightring' | 'greypole' | 'heatpaint' | 'darkwood' | 'metalflower' | 'tag'

/** a fixed scatter of points, so the grit is the same every time */
const grit = (n: number, seed: number) =>
  Array.from({ length: n }, (_, i) => {
    const a = Math.sin(i * 12.9898 + seed * 78.233) * 43758.5453
    const b = Math.sin(i * 39.3468 + seed * 11.135) * 24634.6345
    return [(a - Math.floor(a)) * 100, (b - Math.floor(b)) * 100] as const
  })

export function MaterialArt({ kind }: { kind: Art }) {
  return (
    <svg viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      {kind === 'thermo-red' && (
        <>
          <rect width={100} height={100} fill="#c4473a" />
          {grit(140, 1).map(([x, y], i) => (
            <circle key={i} cx={x} cy={y} r={i % 3 ? 0.9 : 1.5} fill={i % 2 ? '#e07a6c' : '#8f2f27'} />
          ))}
        </>
      )}
      {kind === 'thermo-yellow' && (
        <>
          <rect width={100} height={100} fill="#4a4743" />
          {grit(120, 2).map(([x, y], i) => (
            <circle key={i} cx={x} cy={y} r={1} fill="#6d6964" />
          ))}
          <rect x={0} y={28} width={100} height={44} fill="#f2c230" />
          {grit(90, 3).map(([x, y], i) => (
            <circle key={'y' + i} cx={x} cy={28 + y * 0.44} r={i % 3 ? 0.8 : 1.3} fill={i % 2 ? '#fff3b0' : '#c99a12'} />
          ))}
        </>
      )}
      {kind === 'aluminium' && (
        <>
          <rect width={100} height={100} fill="#8e9aa3" />
          {[14, 36, 58, 80].map((y) => (
            <g key={y}>
              <rect x={0} y={y} width={100} height={4} fill="#75818a" />
              <rect x={0} y={y + 4} width={100} height={1.5} fill="#b3bec5" />
            </g>
          ))}
        </>
      )}
      {kind === 'led' && (
        <>
          <rect width={100} height={100} fill="#3a3836" />
          <rect x={0} y={38} width={100} height={24} fill="#e9e4da" />
          {[8, 24, 40, 56, 72, 88].map((x) => (
            <g key={x}>
              <circle cx={x} cy={50} r={9} fill="#ffe7a8" />
              <circle cx={x} cy={50} r={5} fill="#ffd166" />
              <rect x={x - 3} y={47} width={6} height={6} fill="#fff8e1" />
            </g>
          ))}
        </>
      )}
      {kind === 'bronze' && (
        <>
          <rect width={100} height={100} fill="#a3743a" />
          {grit(40, 4).map(([x, y], i) => (
            <ellipse key={i} cx={x} cy={y} rx={4 + (i % 4) * 2} ry={3 + (i % 3) * 2} fill={i % 2 ? '#8a5f2c' : '#b8884a'} />
          ))}
          {/* where hands touch it, it shines */}
          <ellipse cx={58} cy={42} rx={22} ry={16} fill="#d7a85e" />
          <ellipse cx={62} cy={38} rx={10} ry={6} fill="#ecc988" />
        </>
      )}
      {kind === 'stainless' && (
        <>
          <rect width={100} height={100} fill="#c3c7ca" />
          {Array.from({ length: 50 }, (_, i) => (
            <line key={i} x1={0} y1={i * 2 + 0.5} x2={100} y2={i * 2 + 0.5} stroke={i % 3 ? '#b4b9bd' : '#d6d9db'} strokeWidth={0.7} />
          ))}
          <rect x={0} y={30} width={100} height={8} fill="#dfe2e4" />
        </>
      )}
      {kind === 'polycarbonate' && (
        <>
          <rect width={100} height={100} fill="#dce8ee" />
          {Array.from({ length: 11 }, (_, i) => (
            <rect key={i} x={i * 10} y={0} width={1.6} height={100} fill="#b9ccd6" />
          ))}
          <rect x={0} y={60} width={100} height={6} fill="#f3f8fa" />
        </>
      )}
      {kind === 'enamel' && (
        <>
          <rect width={100} height={100} fill="#2f5d8a" />
          <rect x={10} y={10} width={80} height={80} rx={6} fill="#f4efe3" />
          <rect x={18} y={18} width={64} height={64} rx={4} fill="none" stroke="#2f5d8a" strokeWidth={3} />
          <rect x={22} y={24} width={56} height={7} fill="#fbf8f1" />
        </>
      )}
      {kind === 'silicone' && (
        <>
          <rect width={100} height={100} fill="#d9d4cb" />
          {[
            [28, 30, '#f08aa8'],
            [70, 28, '#f2c94c'],
            [48, 66, '#7fb3d5'],
            [82, 72, '#f08aa8'],
            [14, 76, '#f2c94c'],
          ].map(([x, y, c]) => (
            <g key={`${x}`}>
              <circle cx={x as number} cy={y as number} r={15} fill={c as string} />
              <circle cx={(x as number) - 4} cy={(y as number) - 5} r={4} fill="#fff" fillOpacity={0.55} />
            </g>
          ))}
        </>
      )}
      {kind === 'steelfence' && (
        <>
          <rect width={100} height={100} fill="#e9e4da" />
          <rect x={0} y={22} width={100} height={7} fill="#7d8489" />
          <rect x={0} y={72} width={100} height={7} fill="#7d8489" />
          {[6, 26, 46, 66, 86].map((x) => (
            <path key={x} d={`M ${x} 100 V 8 L ${x + 4} 2 L ${x + 8} 8 V 100 Z`} fill="#959ca1" />
          ))}
        </>
      )}
      {kind === 'perforated' && (
        <>
          <rect width={100} height={100} fill="#c25c5c" />
          {Array.from({ length: 49 }, (_, i) => [(i % 7) * 16 + (Math.floor(i / 7) % 2) * 8, Math.floor(i / 7) * 16 + 2]).map(([x, y], i) => (
            <g key={i}>
              <circle cx={x} cy={y} r={5} fill="#3a2a28" />
              <path d={`M ${x - 5} ${y} A 5 5 0 0 0 ${x + 5} ${y}`} fill="none" stroke="#e59a95" strokeWidth={1.2} />
            </g>
          ))}
        </>
      )}
      {kind === 'lightring' && (
        <>
          <rect width={100} height={100} fill="#8e9aa3" />
          {[16, 44, 72].map((y) => (
            <g key={y}>
              <rect y={y - 4} width={100} height={20} fill="#d9b85a" fillOpacity={0.45} />
              <rect y={y + 1} width={100} height={10} fill="#fff0b8" />
            </g>
          ))}
        </>
      )}
      {kind === 'greypole' && (
        <>
          <rect width={100} height={100} fill="#a3a9ad" />
          <rect x={0} width={22} height={100} fill="#8b9297" />
          <rect x={70} width={30} height={100} fill="#7d8489" />
          <rect x={34} width={7} height={100} fill="#c6cbce" />
          {grit(60, 9).map(([x, y], i) => (
            <circle key={i} cx={x} cy={y} r={0.7} fill="#6c7378" />
          ))}
        </>
      )}
      {kind === 'lightcap' && (
        <>
          <rect width={100} height={100} fill="#3f3a36" />
          <circle cx={50} cy={50} r={42} fill="#d9b23e" />
          <circle cx={50} cy={50} r={36} fill="#fbe58b" />
          {[28, 19, 10].flatMap((r) => Array.from({ length: Math.round(r * 0.6) }, (_, i) => [50 + r * Math.cos((i / Math.round(r * 0.6)) * 2 * Math.PI), 50 + r * Math.sin((i / Math.round(r * 0.6)) * 2 * Math.PI)])).map(([x, y], i) => (
            <circle key={i} cx={x} cy={y} r={2.4} fill="#fffbe6" />
          ))}
        </>
      )}
      {(kind === 'darkwood' || kind === 'heatpaint') && (
        <>
          <rect width={100} height={100} fill="#4d443d" />
          {[0, 34, 68].map((y) => (
            <g key={y}>
              <rect y={y + 31} width={100} height={3} fill="#2c2622" />
              {[7, 14, 22].map((d) => (
                <path key={d} d={`M 0 ${y + d} C 30 ${y + d - 4} 60 ${y + d + 4} 100 ${y + d - 1}`} fill="none" stroke="#655a51" strokeWidth={1.2} />
              ))}
            </g>
          ))}
          {kind === 'heatpaint' && (
            <g fill="#e3a9a4">
              <rect x={33} y={46} width={34} height={32} rx={12} />
              {[33, 42, 51, 60].map((x, i) => (
                <rect key={x} x={x} y={[24, 18, 18, 24][i]} width={7.4} height={34} rx={3.7} />
              ))}
              <rect x={62} y={52} width={18} height={8} rx={4} transform="rotate(-28 64 56)" />
            </g>
          )}
        </>
      )}
      {kind === 'metalflower' && (
        <>
          <rect width={100} height={100} fill="#c9c4ba" />
          {Array.from({ length: 8 }, (_, i) => (
            <g key={i} transform={`rotate(${i * 45} 50 50)`}>
              <ellipse cx={50} cy={22} rx={13} ry={22} fill={i % 2 ? '#c4585c' : '#d4757a'} stroke="#7e3336" strokeWidth={1.4} />
              <path d="M 50 40 V 8" stroke="#ecb0b0" strokeWidth={1.6} />
            </g>
          ))}
          <circle cx={50} cy={50} r={13} fill="#e8c85a" stroke="#7e3336" strokeWidth={1.4} />
        </>
      )}
      {kind === 'tag' && (
        <>
          <rect width={100} height={100} fill="#e0a33a" />
          <rect x={20} y={14} width={60} height={72} rx={9} fill="#fbf6e6" stroke="#5b5752" strokeWidth={1.6} />
          {[0, 6, 12].map((k) => (
            <rect key={k} x={28 + k} y={22 + k} width={44 - 2 * k} height={56 - 2 * k} rx={4} fill="none" stroke="#b08a3c" strokeWidth={1.8} />
          ))}
          <rect x={44} y={44} width={12} height={12} rx={1.5} fill="#5b5752" />
        </>
      )}
      {kind === 'tree' && (
        <>
          <rect width={100} height={100} fill="#9a7a55" />
          {grit(60, 5).map(([x, y], i) => (
            <circle key={i} cx={x} cy={y} r={1.6} fill={i % 2 ? '#7c5f3f' : '#b0906a'} />
          ))}
          <circle cx={50} cy={50} r={14} fill="#6e5236" />
          <circle cx={50} cy={50} r={9} fill="#8a6a46" />
        </>
      )}
    </svg>
  )
}
