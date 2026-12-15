import { useId } from "react";

// Lorbeerkranz: Blätter entlang zweier Bögen, links und rechts gespiegelt (Geometrie wird einmal berechnet).
const CX = 32;
const CY = 35;
const R = 22.6;
const leaves = (() => {
  const out: { x: number; y: number; rot: number }[] = [];
  for (const side of [-1, 1]) {
    for (let i = 0; i < 8; i++) {
      const a = (27 + i * 17.5) * (Math.PI / 180);
      const r = R + (i % 2 === 0 ? 1.5 : -1.5);
      const x = CX + side * r * Math.sin(a);
      const y = CY + r * Math.cos(a);
      const tangent = Math.atan2(-Math.sin(a), side * Math.cos(a)) * (180 / Math.PI);
      out.push({ x, y, rot: tangent - 90 });
    }
  }
  return out;
})();

const star = (cx: number, cy: number, r: number) =>
  `M${cx} ${cy - r}l${r * 0.26} ${r * 0.74} ${r * 0.74} ${r * 0.26}-${r * 0.74} ${r * 0.26}-${r * 0.26} ${r * 0.74}-${r * 0.26}-${r * 0.74}-${r * 0.74}-${r * 0.26} ${r * 0.74}-${r * 0.26}z`;

/**
 * Discimus („wir lernen“), Untermarke von Adjuvo: Siegel mit Lorbeerkranz, aufgeschlagenes Buch und drei Funken
 * (der grosse für den Aha-Moment, die beiden kleinen für Eltern und Kind).
 */
export function Logo({ size = 56 }: { size?: number }) {
  const id = useId();
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-label="Discimus" role="img">
      <defs>
        <linearGradient id={`g${id}`} x1="0.1" y1="0" x2="0.9" y2="1">
          <stop offset="0" stopColor="#ffa860" />
          <stop offset="1" stopColor="#e9502a" />
        </linearGradient>
      </defs>
      <circle cx="32" cy="32" r="31" fill={`url(#g${id})`} />
      <circle cx="32" cy="32" r="28.2" fill="none" stroke="#fff" strokeOpacity="0.45" strokeWidth="1" />
      <g fill="#fff" fillOpacity="0.92">
        {leaves.map((l, i) => (
          <ellipse key={i} cx={l.x} cy={l.y} rx="1.55" ry="3.7" transform={`rotate(${l.rot} ${l.x} ${l.y})`} />
        ))}
      </g>
      {/* aufgeschlagenes Buch */}
      <g strokeLinejoin="round" strokeLinecap="round">
        <path d="M32 46 C28 43.2 23 42.2 18 42.6 L18 28 C23 27.6 28 28.6 32 31.4 Z" fill="#fff" />
        <path d="M32 46 C36 43.2 41 42.2 46 42.6 L46 28 C41 27.6 36 28.6 32 31.4 Z" fill="#fff" fillOpacity="0.88" />
        <path d="M32 31.4 V46" stroke="#e9502a" strokeOpacity="0.55" strokeWidth="1.2" fill="none" />
        <path d="M21 32.2c2.6 0 5 .5 8 2M21 36c2.6 0 5 .5 8 2M43 32.2c-2.6 0-5 .5-8 2M43 36c-2.6 0-5 .5-8 2" stroke="#e9502a" strokeOpacity="0.4" strokeWidth="1" fill="none" />
      </g>
      {/* Funken: gross = Aha-Moment, klein = Eltern und Kind */}
      <path d={star(32, 18.5, 5.2)} fill="#ffd44f" />
      <path d={star(23, 21.5, 2.3)} fill="#ffe28a" />
      <path d={star(41, 21.5, 2.3)} fill="#ffe28a" />
    </svg>
  );
}

/** Marke + Wortmarke in römischen Versalien. */
export function LogoFull({ size = 56 }: { size?: number }) {
  return (
    <span className="logo-full">
      <Logo size={size} />
      <span className="wordmark">
        <span className="wordmark-name">DISCIMUS</span>
        <span className="wordmark-tag">DOCENDO DISCIMUS</span>
      </span>
    </span>
  );
}
