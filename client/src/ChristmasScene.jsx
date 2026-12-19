// Christmas snow-globe illustration for the login page (drawn as SVG, no image files).

const FLAKES = [
  { x: 6, s: 7, d: 9, l: 0 },
  { x: 14, s: 5, d: 12, l: -4 },
  { x: 22, s: 9, d: 10, l: -7 },
  { x: 31, s: 5, d: 13, l: -2 },
  { x: 39, s: 7, d: 11, l: -9 },
  { x: 47, s: 4, d: 14, l: -5 },
  { x: 55, s: 8, d: 10, l: -1 },
  { x: 63, s: 5, d: 12, l: -8 },
  { x: 71, s: 7, d: 9, l: -3 },
  { x: 79, s: 4, d: 13, l: -6 },
  { x: 86, s: 9, d: 11, l: -10 },
  { x: 93, s: 6, d: 10, l: -2 },
];

export function SnowFall() {
  return (
    <div className="snowfall" aria-hidden="true">
      {FLAKES.map((f, i) => (
        <i
          key={i}
          style={{
            left: `${f.x}%`,
            width: f.s,
            height: f.s,
            animationDuration: `${f.d}s`,
            animationDelay: `${f.l}s`,
          }}
        />
      ))}
    </div>
  );
}

export default function ChristmasScene() {
  return (
    <svg className="xmas-scene" viewBox="0 0 320 340" role="img" aria-label="Christmas tree with gifts">
      <defs>
        <radialGradient id="xmasGlobe" cx="34%" cy="26%" r="80%">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="55%" stopColor="#e4f3ea" />
          <stop offset="100%" stopColor="#c4e2d0" />
        </radialGradient>
        <linearGradient id="xmasTreeA" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#3fa86c" />
          <stop offset="100%" stopColor="#2c8a56" />
        </linearGradient>
        <linearGradient id="xmasTreeB" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#2f9560" />
          <stop offset="100%" stopColor="#1f7447" />
        </linearGradient>
      </defs>

      {/* globe */}
      <circle cx="160" cy="170" r="140" fill="url(#xmasGlobe)" />
      <circle cx="160" cy="170" r="140" fill="none" stroke="#9fcdb3" strokeWidth="1.5" />
      <path d="M78 96a100 100 0 0 1 62-44" fill="none" stroke="#ffffff" strokeWidth="6" strokeLinecap="round" opacity="0.85" />

      {/* ground */}
      <ellipse cx="160" cy="262" rx="118" ry="26" fill="#ffffff" />
      <ellipse cx="160" cy="268" rx="104" ry="18" fill="#d9ece2" opacity="0.7" />

      {/* tree */}
      <g className="xmas-tree">
        <rect x="150" y="226" width="20" height="30" rx="3" fill="#8a5a3c" />
        <path d="M160 142 L222 232 H98 Z" fill="url(#xmasTreeB)" />
        <path d="M160 108 L212 184 H108 Z" fill="url(#xmasTreeA)" />
        <path d="M160 74 L200 138 H120 Z" fill="url(#xmasTreeB)" />
        <path d="M118 150 q20 12 42 0 t42 0" fill="none" stroke="#ffe9a8" strokeWidth="2.2" strokeLinecap="round" opacity="0.9" />
        <path d="M108 206 q26 14 52 0 t52 0" fill="none" stroke="#ffe9a8" strokeWidth="2.2" strokeLinecap="round" opacity="0.9" />
        <circle className="xmas-bulb xmas-bulb-a" cx="148" cy="128" r="5" fill="#e04a4a" />
        <circle className="xmas-bulb xmas-bulb-b" cx="174" cy="160" r="5" fill="#ffd45e" />
        <circle className="xmas-bulb xmas-bulb-c" cx="134" cy="176" r="5" fill="#5aa8ff" />
        <circle className="xmas-bulb xmas-bulb-a" cx="186" cy="204" r="5" fill="#e04a4a" />
        <circle className="xmas-bulb xmas-bulb-b" cx="128" cy="214" r="5" fill="#ffd45e" />
        <circle className="xmas-bulb xmas-bulb-c" cx="160" cy="100" r="4" fill="#5aa8ff" />
        <path
          className="xmas-star"
          d="M160 48l6.2 12.6 13.8 2-10 9.8 2.4 13.8L160 79.6l-12.4 6.6 2.4-13.8-10-9.8 13.8-2z"
          fill="#ffcf4a"
        />
      </g>

      {/* gifts under the tree */}
      <g>
        <rect x="92" y="236" width="38" height="30" rx="4" fill="#e04a4a" />
        <rect x="108" y="236" width="6" height="30" fill="#ffffff" />
        <rect x="92" y="248" width="38" height="6" fill="#ffffff" />
        <path d="M111 236c-8-12-18-6-12 0zM111 236c8-12 18-6 12 0z" fill="#ffffff" />

        <rect x="190" y="244" width="34" height="24" rx="4" fill="#ffcf4a" />
        <rect x="204" y="244" width="6" height="24" fill="#2c8a56" />
        <rect x="190" y="253" width="34" height="5" fill="#2c8a56" />

        <rect x="130" y="252" width="26" height="18" rx="3" fill="#5aa8ff" />
        <rect x="140" y="252" width="5" height="18" fill="#ffffff" />
      </g>

      {/* snowman */}
      <g className="xmas-snowman">
        <circle cx="252" cy="244" r="20" fill="#ffffff" stroke="#cfe5d8" strokeWidth="1.2" />
        <circle cx="252" cy="214" r="14" fill="#ffffff" stroke="#cfe5d8" strokeWidth="1.2" />
        <rect x="242" y="194" width="20" height="9" rx="2" fill="#2b2f3a" />
        <rect x="238" y="201" width="28" height="4" rx="2" fill="#2b2f3a" />
        <circle cx="247" cy="212" r="1.8" fill="#2b2f3a" />
        <circle cx="257" cy="212" r="1.8" fill="#2b2f3a" />
        <path d="M252 216l11 3-11 2z" fill="#f08a3c" />
        <path d="M240 225q12 7 24 0" fill="none" stroke="#e04a4a" strokeWidth="5" strokeLinecap="round" />
        <circle cx="252" cy="241" r="2" fill="#2b2f3a" />
        <circle cx="252" cy="250" r="2" fill="#2b2f3a" />
      </g>

      {/* snowballs on the ground */}
      <circle cx="78" cy="270" r="9" fill="#ffffff" stroke="#d3e8dc" />
      <circle cx="238" cy="276" r="6" fill="#ffffff" stroke="#d3e8dc" />

      {/* floating gift */}
      <g className="xmas-float">
        <rect x="250" y="64" width="40" height="32" rx="4" fill="#e04a4a" />
        <rect x="266" y="64" width="8" height="32" fill="#ffe9a8" />
        <rect x="250" y="76" width="40" height="7" fill="#ffe9a8" />
        <rect x="246" y="56" width="48" height="12" rx="3" fill="#c93a3a" />
        <path d="M270 56c-10-14-22-6-14 0zM270 56c10-14 22-6 14 0z" fill="#ffe9a8" />
      </g>
    </svg>
  );
}
