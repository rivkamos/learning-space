// Original architectural illustrations in the board's palette.

/** An evening study hall: arched windows, ring lamps, bookshelves, plants. */
export function HeroArt() {
  const books = ['#5580ad', '#efe0d5', '#8d9bb5', '#b5c6b3', '#cdd3ee', '#a98f7b'];
  return (
    <svg viewBox="0 0 1100 520" preserveAspectRatio="xMinYMid slice" width="100%" height="100%">
      <defs>
        <linearGradient id="hall" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#22314b" /><stop offset="0.55" stopColor="#1a263d" /><stop offset="1" stopColor="#111c30" />
        </linearGradient>
        <linearGradient id="dusk" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#3d5d86" /><stop offset="0.7" stopColor="#8ea3bf" /><stop offset="1" stopColor="#e3c9b0" />
        </linearGradient>
        <radialGradient id="glow"><stop offset="0" stopColor="#ffd9a8" stopOpacity="0.75" /><stop offset="1" stopColor="#ffd9a8" stopOpacity="0" /></radialGradient>
      </defs>
      <rect width="1100" height="520" fill="url(#hall)" />
      {[40, 170, 300].map((x) => (
        <g key={x}>
          <path d={`M${x} 390V140a55 55 0 0 1 110 0V390Z`} fill="url(#dusk)" />
          <path d={`M${x + 55} 85V390M${x} 210h110M${x} 300h110`} stroke="#111c30" strokeWidth="4" fill="none" />
        </g>
      ))}
      <g fill="none" stroke="#f3d3ac" strokeWidth="3">
        <ellipse cx="330" cy="70" rx="190" ry="30" opacity="0.85" />
        <ellipse cx="330" cy="70" rx="135" ry="19" opacity="0.6" />
        <ellipse cx="520" cy="42" rx="120" ry="16" opacity="0.4" />
      </g>
      <g transform="translate(445 130)">
        {[0, 1, 2, 3].map((row) => (
          <g key={row} transform={`translate(0 ${row * 64})`}>
            {Array.from({ length: 17 }, (_, i) => (
              <rect key={i} x={i * 11} y={8 + ((i * 7 + row * 5) % 14)} width="8" height={46 - ((i * 7 + row * 5) % 14)} fill={books[(i + row * 2) % books.length]} opacity="0.34" />
            ))}
            <rect x="-6" y="54" width="200" height="4" fill="#0b1323" />
          </g>
        ))}
      </g>
      <rect y="390" width="1100" height="130" fill="#0f182b" />
      <ellipse cx="250" cy="405" rx="260" ry="70" fill="url(#glow)" opacity="0.45" />
      {[90, 290].map((x) => (
        <g key={x} transform={`translate(${x} 355)`}>
          <circle cx="75" cy="12" r="46" fill="url(#glow)" />
          <path d="M75 55V14m0 0h-18l6-14h24l6 14Z" fill="#f3d3ac" stroke="#f3d3ac" strokeWidth="3" />
          <rect x="0" y="55" width="160" height="10" rx="4" fill="#b99b83" />
          <path d="M18 65v70M142 65v70" stroke="#6f5e55" strokeWidth="7" />
          <path d="M26 55l8-10h34l-4 10Z" fill="#efe0d5" /><rect x="100" y="45" width="34" height="10" rx="2" fill="#5580ad" />
          <path d="M-34 70h38v65M-34 20v115M164 70h-12M190 20v115M190 70h-38" stroke="#31425f" strokeWidth="7" fill="none" />
        </g>
      ))}
      {[[30, 400, 1.3], [430, 385, 1]].map(([x, y, s]) => (
        <g key={x} transform={`translate(${x} ${y}) scale(${s})`}>
          {[-55, -30, -8, 15, 40, 62].map((r, i) => (
            <path key={r} d="M0 0C-16 -30 -12 -75 0 -95C12 -75 16 -30 0 0Z" transform={`rotate(${r})`} fill={i % 2 ? '#4f6b58' : '#6d8a72'} />
          ))}
          <path d="M-22 -2h44l-8 42h-28Z" fill="#a98f7b" />
        </g>
      ))}
    </svg>
  );
}

/** Slanted glass facade, used behind page titles. */
export function BannerArt() {
  return (
    <svg viewBox="0 0 800 200" preserveAspectRatio="xMinYMid slice" width="100%" height="100%">
      <rect width="800" height="200" fill="#172339" />
      <path d="M0 200V60L210 8l140 90v102Z" fill="#40618a" />
      <path d="M350 200V98L520 40l90 160Z" fill="#2b4263" />
      <g stroke="#cdd3ee" strokeOpacity="0.35" fill="none">
        {Array.from({ length: 12 }, (_, i) => <path key={i} d={`M${i * 34} 200L${i * 34 + 60} 30`} />)}
        <path d="M0 110L350 150M0 60L210 100L350 98L520 120" />
      </g>
    </svg>
  );
}

/** Sand-coloured staircase under a sweeping arch. */
export function StairsArt() {
  return (
    <svg viewBox="0 0 400 320" preserveAspectRatio="xMinYMax slice" width="100%" height="100%">
      <rect width="400" height="320" fill="#efe6e0" />
      <path d="M0 0h170C110 40 60 110 0 130Z" fill="#dcc3ad" />
      <path d="M0 0h110C80 30 45 70 0 82Z" fill="#c9ab92" />
      {Array.from({ length: 9 }, (_, i) => (
        <g key={i}>
          <rect x="0" y={320 - (i + 1) * 17} width={300 - i * 28} height="17" fill="#d8c2b0" />
          <rect x="0" y={320 - (i + 1) * 17} width={300 - i * 28} height="4" fill="#f7eee8" />
        </g>
      ))}
    </svg>
  );
}

/** Flowing dark ribbons. */
export function RibbonArt() {
  return (
    <svg viewBox="0 0 400 200" preserveAspectRatio="xMinYMid slice" width="100%" height="100%">
      <rect width="400" height="200" fill="#141c2c" />
      {Array.from({ length: 14 }, (_, i) => (
        <path key={i} d={`M${-60 + i * 9} 210C${40 + i * 8} 170 ${60 + i * 11} 40 ${260 + i * 6} -20`} fill="none" stroke="#8d97ab" strokeOpacity={0.05 + i * 0.022} strokeWidth="7" />
      ))}
    </svg>
  );
}
