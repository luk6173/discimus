/**
 * Zerlegt einen Text in Sätze für das Diktat. Server (Audio vorab erzeugen) und Oberfläche (Diktat) müssen
 * exakt dieselben Sätze bilden, damit das Audio aus dem Zwischenspeicher kommt.
 */
export function splitSentences(text: string, minWords = 3, maxWords = 28): string[] {
  const flat = text.replace(/\s+/g, " ").trim();
  if (!flat) return [];
  const parts = flat.split(/(?<=[.!?…])["»“”‘’']?\s+(?=["«„»“‚]?[A-ZÄÖÜÉÈ0-9])/u);
  return parts
    .map((p) => p.trim())
    .filter((p) => {
      const n = p.split(" ").length;
      return n >= minWords && n <= maxWords && /[.!?…"»“”]$/.test(p);
    });
}

/** Diktier-Tempo: 0 normal, 1 langsam, 2 sehr langsam, 3 Diktiertempo. */
export const DICTATION_SPEEDS = ["Normal", "Langsam", "Sehr langsam", "Diktiertempo"] as const;

/** Satz zum Diktieren: Satzzeichen werden mitgesprochen („Komma“, „Punkt“ …). */
export function dictationSpoken(sentence: string): string {
  return sentence
    .replace(/[„“”«»]/g, (q) => (q === "„" || q === "«" ? " Anführungszeichen unten " : " Anführungszeichen oben "))
    .replace(/\.\.\.|…/g, " drei Punkte ")
    .replace(/\./g, " Punkt ")
    .replace(/,/g, " Komma ")
    .replace(/\?/g, " Fragezeichen ")
    .replace(/!/g, " Ausrufezeichen ")
    .replace(/:/g, " Doppelpunkt ")
    .replace(/;/g, " Strichpunkt ")
    .replace(/\s+/g, " ")
    .trim();
}
