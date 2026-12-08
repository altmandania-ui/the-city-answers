// Close-ups of materials that have no real scan, drawn by hand in SVG (flat colours, no gradients or shadows).
// Each one fills a 100×100 square; it is shown inside a circle.

export type Art = 'thermo-red' | 'thermo-yellow' | 'aluminium' | 'led' | 'bronze' | 'stainless' | 'polycarbonate' | 'enamel' | 'silicone' | 'steelfence' | 'tree'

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
