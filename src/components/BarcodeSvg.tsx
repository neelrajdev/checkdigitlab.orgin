import { cssVars } from '../lib/motion';

const L = ['0001101', '0011001', '0010011', '0111101', '0100011', '0110001', '0101111', '0111011', '0110111', '0001011'];
const G = ['0100111', '0110011', '0011011', '0100001', '0011101', '0111001', '0000101', '0010001', '0001001', '0010111'];
const R = ['1110010', '1100110', '1101100', '1000010', '1011100', '1001110', '1010000', '1000100', '1001000', '1110100'];
const PARITY = ['LLLLLL', 'LLGLGG', 'LLGGLG', 'LLGGGL', 'LGLLGG', 'LGGLLG', 'LGGGLL', 'LGLGLG', 'LGLGGL', 'LGGLGL'];

const UNIT = 2;
const QUIET = 9;
const BAR_TOP = 6;
const DATA_BOTTOM = 68;
const GUARD_BOTTOM = 76;

function toEan13(code: string): string | null {
  if (!/^[0-9]+$/.test(code)) return null;
  if (code.length === 13) return code;
  if (code.length === 12) return `0${code}`;
  return null;
}

export function modulesFor(code: string): string | null {
  const ean = toEan13(code);
  if (!ean) return null;
  const parity = PARITY[Number(ean[0])];
  if (!parity) return null;

  let bits = '101';
  for (let i = 0; i < 6; i += 1) {
    const digit = Number(ean[i + 1]);
    const table = parity[i] === 'L' ? L : G;
    bits += table[digit] ?? '0000000';
  }
  bits += '01010';
  for (let i = 0; i < 6; i += 1) {
    bits += R[Number(ean[i + 7])] ?? '0000000';
  }
  bits += '101';
  return bits;
}

export function BarcodeSvg({
  code,
  height = 104,
  stagger = false,
}: {
  code: string;
  height?: number;
  /** Draw the bars in sequence; used by the landing page's hero. */
  stagger?: boolean;
}) {
  const bits = modulesFor(code);
  if (!bits) {
    return <div className="barcode-missing">No symbol preview for this length</div>;
  }

  const width = (95 + QUIET * 2) * UNIT;
  const bars: { x: number; guard: boolean }[] = [];
  for (let m = 0; m < bits.length; m += 1) {
    if (bits[m] !== '1') continue;
    const guard = m < 3 || (m >= 45 && m <= 49) || m >= 92;
    bars.push({ x: (QUIET + m) * UNIT, guard });
  }

  const ean = toEan13(code) ?? code;
  const leftDigits = ean.slice(1, 7).split('');
  const rightDigits = ean.slice(7, 13).split('');
  const checkIndex = rightDigits.length - 1;

  return (
    <svg
      className={`barcode ${stagger ? 'barcode--stagger' : ''}`}
      viewBox={`0 0 ${width} ${height}`}
      role="img"
      aria-label={`EAN-13 barcode for ${code}`}
      preserveAspectRatio="xMidYMid meet"
    >
      <rect x="0" y="0" width={width} height={height} rx="6" fill="#f5f3ec" />
      <rect
        x={(QUIET + 85) * UNIT}
        y="0"
        width={7 * UNIT}
        height={(GUARD_BOTTOM + 4) * 0.95}
        fill="#c8f751"
        opacity="0.55"
      />
      {bars.map((bar, index) => (
        <rect
          key={`${bar.x}-${index}`}
          className={stagger ? 'barcode__bar' : undefined}
          style={stagger ? cssVars({ '--i': index }) : undefined}
          x={bar.x}
          y={BAR_TOP}
          width={UNIT}
          height={(bar.guard ? GUARD_BOTTOM : DATA_BOTTOM) - BAR_TOP}
          fill="#12141a"
        />
      ))}
      <text x={QUIET * UNIT - 8} y={DATA_BOTTOM + 10} fontFamily="JetBrains Mono, monospace" fontSize="9" fill="#12141a">
        {ean[0]}
      </text>
      {leftDigits.map((digit, index) => (
        <text
          key={`l-${index}`}
          x={(QUIET + 3 + index * 7 + 3.5) * UNIT}
          y={DATA_BOTTOM + 10}
          textAnchor="middle"
          fontFamily="JetBrains Mono, monospace"
          fontSize="9"
          fill="#12141a"
        >
          {digit}
        </text>
      ))}
      {rightDigits.map((digit, index) => (
        <text
          key={`r-${index}`}
          x={(QUIET + 50 + index * 7 + 3.5) * UNIT}
          y={DATA_BOTTOM + 10}
          textAnchor="middle"
          fontFamily="JetBrains Mono, monospace"
          fontSize="9"
          fill={index === checkIndex ? '#3f5c00' : '#12141a'}
          fontWeight={index === checkIndex ? 700 : 400}
        >
          {digit}
        </text>
      ))}
    </svg>
  );
}
