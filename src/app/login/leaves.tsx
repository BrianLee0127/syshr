/** The plant on the sign-in page. Each leaf is one shape, placed by [x, y, angle, size, colour]. */
const LEAVES: [number, number, number, number, string][] = [
  [330, 800, 74, 1.25, "deep"], [250, 760, 52, 1.35, "deep"], [60, 420, -22, 1.05, "deep"], [110, 575, 66, .95, "sage"],
  [70, 830, 38, 1.1, "sage"], [90, 660, -48, 1.05, "deep"], [112, 490, 12, .92, "mist"], [200, 690, 88, 1.15, "mist"], [20, 800, -4, .9, "mist"],
];
const COLOURS = { deep: ["#a3ade0", "#6a72bd"], sage: ["#c2dbe0", "#86aebd"], mist: ["#dadff6", "#a4aee0"] };

export const Leaves = () => (
  <svg className="leaves" viewBox="0 0 760 800" preserveAspectRatio="xMinYMax slice" aria-hidden="true">
    <defs>
      {Object.entries(COLOURS).map(([id, [a, b]]) => (
        <linearGradient key={id} id={id} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor={a} /><stop offset="1" stopColor={b} /></linearGradient>
      ))}
      <filter id="drop" x="-30%" y="-30%" width="160%" height="160%"><feDropShadow dx="6" dy="12" stdDeviation="10" floodColor="#4a4f9a" floodOpacity=".16" /></filter>
    </defs>
    <path d="M150 830C140 700 128 560 62 400M145 700C190 640 220 650 300 700M130 600C100 580 80 620 70 680" fill="none" stroke="#9a9fc4" strokeWidth="11" strokeLinecap="round" />
    {LEAVES.map(([x, y, angle, size, colour], i) => (
      <g key={i} transform={`translate(${x} ${y}) rotate(${angle}) scale(${size})`} filter="url(#drop)">
        <path d="M0 0C-62-38-92-118-70-200-56-250-22-280 0-306 22-280 56-250 70-200 92-118 62-38 0 0Z" fill={`url(#${colour})`} />
        <path d="M0 0C62-38 92-118 70-200 56-250 22-280 0-306Z" fill="#3b4088" opacity=".07" />
        {[40, 75, 110, 145, 180, 215].map((v) => (
          <path key={v} d={`M0-${v}Q${-34} -${v + 12} ${-66 + v / 9} -${v + 44}M0-${v}Q34 -${v + 12} ${66 - v / 9} -${v + 44}`} fill="none" stroke="#fff" strokeWidth="1.2" opacity=".2" />
        ))}
        <path d="M0 14Q4-150 0-300" fill="none" stroke="#fff" strokeWidth="3.2" strokeLinecap="round" opacity=".7" />
      </g>
    ))}
  </svg>
);
