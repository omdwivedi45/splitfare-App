// Original SplitFare artwork (inline SVG): logo, onboarding scenes, avatars and corner shards.

export function Logo({ size = 110 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 120 120" role="img" aria-label="SplitFare">
      <ellipse cx="60" cy="100" rx="42" ry="6" fill="#5b48e0" opacity=".18" />
      <path d="M18 74V60l13-22c2-4 5-6 10-6h38c5 0 8 2 10 6l13 22v14c0 5-3 8-8 8H26c-5 0-8-3-8-8z" fill="#5b48e0" />
      <path d="M36 42h21v17H27zM63 42h21l9 17H63z" fill="#fff" />
      <path d="M60 22v70" stroke="#38299e" strokeWidth="4" strokeDasharray="7 6" strokeLinecap="round" />
      <circle cx="37" cy="70" r="5" fill="#1a1638" /><circle cx="83" cy="70" r="5" fill="#1a1638" />
      <path d="M50 73q10 8 20 0" stroke="#fff" strokeWidth="4" fill="none" strokeLinecap="round" />
      <rect x="26" y="80" width="14" height="14" rx="5" fill="#1a1638" /><rect x="80" y="80" width="14" height="14" rx="5" fill="#1a1638" />
    </svg>
  )
}

export function FaceArt({ kind }) {
  const f = kind === 'female'
  if (kind === 'other') {
    return <svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="18" r="9" fill="#e9b58c" /><path d="M8 48c0-24 32-24 32 0z" fill="#12a150" /></svg>
  }
  return (
    <svg viewBox="0 0 48 48" aria-hidden="true">
      {f && <path d="M11 34V20C11 2 37 2 37 20v14z" fill="#7a4a26" />}
      <path d="M8 48c0-22 32-22 32 0z" fill={f ? '#f06595' : '#38299e'} />
      <circle cx="24" cy="21" r="10" fill="#e9b58c" />
      <path d={f ? 'M14 20c0-14 20-14 20 0-8-1-13-4-15-8-1 4-2 7-5 8z' : 'M13 20c-1-16 23-16 22 0-4-6-18-6-22 0z'} fill={f ? '#7a4a26' : '#c2571a'} />
      <circle cx="20.5" cy="22" r="1.3" fill="#1a1638" /><circle cx="27.5" cy="22" r="1.3" fill="#1a1638" />
    </svg>
  )
}

export function SplashArt() {
  return (
    <svg className="splash-art" viewBox="0 0 390 844" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <path d="M390 0v250L90 70z" fill="#4f8fe8" opacity=".55" />
      <path d="M390 40 130 190l260 110z" fill="#a44be8" opacity=".7" />
      <path d="M0 844V600l210 160z" fill="#4f8fe8" opacity=".75" />
      <path d="M0 844 160 590l120 254z" fill="#b44be8" opacity=".65" />
      <path d="M390 844V580L150 844z" fill="#8a45e0" opacity=".85" />
      <circle cx="342" cy="150" r="12" fill="#4dd8e6" />
      <circle cx="146" cy="792" r="12" fill="#4dd8e6" />
      <circle cx="274" cy="690" r="34" fill="#c9a0b8" opacity=".75" />
    </svg>
  )
}

export function EventArt() {
  return (
    <svg viewBox="0 0 390 230" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <rect width="390" height="230" fill="#b9a68f" />
      {[20, 112, 204, 296].map(x => <g key={x}><rect x={x} y="14" width="74" height="104" fill="#dfe9ee" /><path d={`M${x + 37} 14v104M${x} 62h74`} stroke="#8a7a68" strokeWidth="4" /></g>)}
      {[[44, '#38299e', '#3a2416'], [110, '#e0e0e0', '#7a4a26'], [180, '#2f4858', '#1d1512'], [250, '#c2571a', '#2a1c14'], [318, '#5b6b7a', '#8a5a30'], [372, '#2e2e38', '#1d1512']].map(([x, top, hair], i) => (
        <g key={x} transform={`translate(${x} ${i % 2 ? 10 : 0})`}>
          <path d="M-30 230v-58c0-40 60-40 60 0v58z" fill={top} />
          <circle cy="118" r="18" fill={i % 3 ? '#eab890' : '#a86b45'} />
          <path d="M-19 118c-2-30 40-30 38 0-6-12-30-12-38 0z" fill={hair} />
        </g>
      ))}
      <rect y="184" width="390" height="16" fill="#6b4a30" /><rect y="200" width="390" height="30" fill="#4a3322" />
      {[78, 214, 290].map(x => <rect key={x} x={x} y="164" width="44" height="22" rx="3" fill="#26262e" />)}
    </svg>
  )
}

export function CarArt({ width = 104 }) {
  return (
    <svg width={width} height={width * 0.58} viewBox="0 0 120 70" aria-hidden="true">
      <ellipse cx="62" cy="60" rx="52" ry="7" fill="#000" opacity=".1" />
      <path d="M8 44c0-7 6-10 18-12l20-14c10-7 34-6 46 4l12 10c8 2 10 6 10 12v6c0 4-3 6-8 6H16c-5 0-8-4-8-12z" fill="#34343c" />
      <path d="M36 30 50 20c6-4 14-4 18-3v14zM74 17c7 1 12 4 16 8l6 7-22-1z" fill="#8f9bb0" />
      <circle cx="32" cy="55" r="10" fill="#15151a" /><circle cx="32" cy="55" r="4" fill="#9aa0ad" />
      <circle cx="90" cy="55" r="10" fill="#15151a" /><circle cx="90" cy="55" r="4" fill="#9aa0ad" />
      <rect x="106" y="40" width="9" height="5" rx="2" fill="#ffd166" />
    </svg>
  )
}
