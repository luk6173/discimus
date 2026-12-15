import { useId } from "react";

export type FlagCountry = "gb" | "us" | "sct" | "de" | "fr" | "it";

/** Kleine Flaggen als SVG (Emoji-Flaggen fehlen z. B. unter Windows). */
export function Flag({ country, width = 36 }: { country: FlagCountry; width?: number }) {
  const id = useId();
  const h = Math.round((width * 2) / 3);
  return (
    <svg width={width} height={h} viewBox="0 0 60 40" role="img" aria-label={country === "us" ? "USA" : country === "sct" ? "Schottland" : country === "de" ? "Deutschland" : country === "fr" ? "Frankreich" : country === "it" ? "Italien" : "Grossbritannien"} style={{ borderRadius: 5, boxShadow: "0 0 0 1px rgba(0,0,0,.12)" }}>
      {country === "gb" && (
        <>
          <rect width="60" height="40" fill="#012169" />
          <path d="M0 0 60 40M60 0 0 40" stroke="#fff" strokeWidth="8" />
          <path d="M0 0 60 40M60 0 0 40" stroke="#C8102E" strokeWidth="3" />
          <path d="M30 0v40M0 20h60" stroke="#fff" strokeWidth="13" />
          <path d="M30 0v40M0 20h60" stroke="#C8102E" strokeWidth="8" />
        </>
      )}
      {(country === "fr" || country === "it") && (
        <>
          <rect width="20" height="40" fill={country === "fr" ? "#0055A4" : "#009246"} />
          <rect x="20" width="20" height="40" fill="#fff" />
          <rect x="40" width="20" height="40" fill={country === "fr" ? "#EF4135" : "#CE2B37"} />
        </>
      )}
      {country === "de" && (
        <>
          <rect width="60" height="13.4" fill="#000" />
          <rect y="13.3" width="60" height="13.4" fill="#DD0000" />
          <rect y="26.6" width="60" height="13.4" fill="#FFCE00" />
        </>
      )}
      {country === "sct" && (
        <>
          <rect width="60" height="40" fill="#0065BD" />
          <path d="M0 0 60 40M60 0 0 40" stroke="#fff" strokeWidth="7" />
        </>
      )}
      {country === "us" && (
        <>
          <defs>
            <clipPath id={`c${id}`}><rect width="60" height="40" /></clipPath>
          </defs>
          <g clipPath={`url(#c${id})`}>
            <rect width="60" height="40" fill="#fff" />
            {[0, 2, 4, 6, 8, 10, 12].map((i) => (
              <rect key={i} y={(i * 40) / 13} width="60" height={40 / 13} fill="#B22234" />
            ))}
            <rect width="26" height={(40 * 7) / 13} fill="#3C3B6E" />
            {[0, 1, 2].flatMap((r) => [0, 1, 2, 3].map((c) => <circle key={`${r}${c}`} cx={4.5 + c * 6} cy={4.5 + r * 5.5} r="1.3" fill="#fff" />))}
          </g>
        </>
      )}
    </svg>
  );
}
