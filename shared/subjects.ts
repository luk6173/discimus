import type { StudyMode } from "./types";

export type Lang = "en" | "de" | "fr" | "it";
/** foreign: Fremdsprache (Wort ↔ Übersetzung) · german: Deutsch (Begriffe, Rechtschreibung, Diktat) · knowledge: Sachfach (Begriff ↔ Erklärung) */
export type Kind = "foreign" | "german" | "knowledge";
export type IconKey = "book" | "type" | "calc" | "globe" | "flask" | "music" | "run" | "palette" | "monitor" | "briefcase" | "heart" | "home" | "scissors";

/**
 * Ein Fach = Konfiguration. Das Lehrmittel spielt für die App-Logik keine Rolle, es ist nur ein Hinweis im Prompt
 * und kann in den Einstellungen pro Fach eingetragen werden (`defaultBook` ist der Vorschlag).
 */
export type SubjectConfig = {
  id: string;
  label: string;
  color: string;
  icon: IconKey;
  kind: Kind;
  /** Sprache der Vorderseite (Sprachausgabe) */
  lang: Lang;
  langName: string;
  /** Sprachausgabe-Knöpfe anzeigen */
  speech: boolean;
  defaultBook: string;
  termsLabel: string;
  frontLabel: string;
  backLabel: string;
  exercisesLabel: string;
  /** Streng prüfen: Gross-/Kleinschreibung, Umlaute (Rechtschreibung) */
  strict: boolean;
  /** Hat einen Rechentrainer (Aufgaben werden ohne KI erzeugt) */
  trainer?: boolean;
  /** Typische Themen des Fachs (Lehrplan 21, Zyklus 3): Hinweis für die KI beim Erzeugen von Aufgaben */
  focus: string;
  modes: StudyMode[];
};

const FOREIGN: StudyMode[] = ["flash", "quiz", "match", "type", "listen", "scramble", "guess", "cloze", "grammar", "truefalse", "memory"];
const KNOW: StudyMode[] = ["flash", "quiz", "match", "type", "scramble", "guess", "grammar", "truefalse", "order", "memory"];

const sach = (c: Partial<SubjectConfig> & Pick<SubjectConfig, "id" | "label" | "color" | "icon" | "focus">): SubjectConfig => ({
  kind: "knowledge",
  lang: "de",
  langName: "Deutsch",
  speech: true,
  defaultBook: "",
  termsLabel: "Begriffe",
  frontLabel: "Begriff",
  backLabel: "Erklärung",
  exercisesLabel: "Aufgaben",
  strict: false,
  modes: KNOW,
  ...c,
});

const fremd = (c: Pick<SubjectConfig, "id" | "label" | "color" | "lang" | "langName" | "defaultBook" | "focus">): SubjectConfig => ({
  ...c,
  icon: "book",
  kind: "foreign",
  speech: true,
  termsLabel: "Vokabeln",
  frontLabel: c.langName,
  backLabel: "Deutsch",
  exercisesLabel: "Grammatik",
  strict: false,
  modes: FOREIGN,
});

/** Alle Fachbereiche des Lehrplans 21 für die 7. Klasse (Zyklus 3). Welche in der Seitenleiste erscheinen, wählt man in den Einstellungen. */
export const SUBJECT_LIST: SubjectConfig[] = [
  {
    id: "german", label: "Deutsch", color: "#3b82f6", icon: "type", kind: "german", lang: "de", langName: "Deutsch", speech: true,
    defaultBook: "", termsLabel: "Begriffe", frontLabel: "Begriff", backLabel: "Erklärung", exercisesLabel: "Übungen", strict: true,
    focus: "Fälle, Wortarten, Zeiten, Satzglieder, Satzarten, Haupt- und Nebensatz, wörtliche Rede, Komma, Rechtschreibung, Wortbildung, Textverständnis",
    modes: ["flash", "quiz", "match", "type", "scramble", "guess", "grammar", "classify", "truefalse", "dictation", "memory"],
  },
  fremd({ id: "english", label: "Englisch", color: "#ef5a33", lang: "en", langName: "Englisch", defaultBook: "", focus: "Zeiten, Steigerung, Fragen und Verneinung, Modalverben, Präpositionen" }),
  fremd({ id: "french", label: "Französisch", color: "#6366f1", lang: "fr", langName: "Französisch", defaultBook: "", focus: "Artikel, Verben (présent, passé composé), Verneinung, Fragen, Adjektive, Präpositionen" }),
  fremd({ id: "italian", label: "Italienisch", color: "#16a34a", lang: "it", langName: "Italienisch", defaultBook: "", focus: "Artikel, Verben im Präsens, Verneinung, Fragen, Adjektive, Präpositionen" }),
  sach({
    id: "math", label: "Mathematik", color: "#0ea5e9", icon: "calc", speech: false, trainer: true, termsLabel: "Begriffe und Formeln", frontLabel: "Begriff / Formel", backLabel: "Erklärung / Beispiel", exercisesLabel: "Rechenaufgaben",
    focus: "Brüche, Dezimalzahlen, Prozente, Dreisatz, Terme und Gleichungen, negative Zahlen, Flächen und Volumen, Winkel, Geometrie, Zufall und Wahrscheinlichkeit; Rechenaufgaben mit einer eindeutigen Zahl als Lösung",
  }),
  sach({
    id: "nt", label: "Natur und Technik", color: "#14b8a6", icon: "flask", exercisesLabel: "Aufgaben",
    focus: "Stoffe und ihre Eigenschaften, Energie, Kräfte, Elektrizität, Licht und Schall, Zelle, Körper, Ökosysteme, Wetter, Experimente und Versuchsbeschreibungen",
  }),
  sach({
    id: "rzg", label: "Räume, Zeiten, Gesellschaften", color: "#b45309", icon: "globe",
    focus: "Geografie (Kontinente, Klima, Karten, Bevölkerung, Schweiz), Geschichte (Epochen, Zeitstrahl, Ereignisse, Persönlichkeiten), Politik und Demokratie",
  }),
  sach({
    id: "wah", label: "Wirtschaft, Arbeit, Haushalt", color: "#d946ef", icon: "home",
    focus: "Ernährung, Einkaufen und Budget, Konsum, Arbeit und Berufe, Haushalt und Reinigung, Geld und Schulden, Verbraucherschutz",
  }),
  sach({
    id: "erg", label: "Ethik, Religionen, Gemeinschaft", color: "#e11d48", icon: "heart",
    focus: "Weltreligionen, Feste und Rituale, Werte und Normen, Zusammenleben, Identität, Gerechtigkeit, Menschenrechte",
  }),
  sach({
    id: "bg", label: "Bildnerisches Gestalten", color: "#f59e0b", icon: "palette", termsLabel: "Begriffe",
    focus: "Farben und Farbenlehre, Formen, Perspektive, Komposition, Techniken, Künstler und Epochen",
  }),
  sach({
    id: "ttg", label: "Textiles und Technisches Gestalten", color: "#84cc16", icon: "scissors",
    focus: "Werkstoffe, Werkzeuge und Maschinen, Arbeitstechniken, Sicherheit, Textilien und Fasern, Planen und Konstruieren",
  }),
  sach({
    id: "music", label: "Musik", color: "#8b5cf6", icon: "music",
    focus: "Notennamen, Notenwerte, Takt und Rhythmus, Tonleitern, Instrumente, Musikstile und Komponisten, Liedtexte",
  }),
  sach({
    id: "sport", label: "Bewegung und Sport", color: "#22c55e", icon: "run",
    focus: "Regeln der Sportarten, Fitness und Training, Körper und Gesundheit, Sicherheit, Fairplay, Spielformen",
  }),
  sach({
    id: "mi", label: "Medien und Informatik", color: "#64748b", icon: "monitor",
    focus: "Computer und Netzwerke, Daten und Codierung, Algorithmen und Programmieren, Internet, Datenschutz, Urheberrecht, Medien und Werbung",
  }),
  sach({
    id: "bo", label: "Berufliche Orientierung", color: "#0d9488", icon: "briefcase",
    focus: "Interessen und Stärken, Berufsfelder und Berufe, Bildungswege der Schweiz, Bewerbung, Schnupperlehre, Arbeitswelt",
  }),
];

export const DEFAULT_ENABLED = ["german", "english"];
export const subjectConfig = (id: string): SubjectConfig | undefined => SUBJECT_LIST.find((s) => s.id === id);
export const subjectOrDefault = (id: string): SubjectConfig => subjectConfig(id) ?? SUBJECT_LIST[1];

/** Geführter Lernpfad pro Fachart: die Schritte werden nacheinander vorgeschlagen (nur die mit Material). */
export const LEARN_PATH: Record<Kind, StudyMode[]> = {
  foreign: ["flash", "match", "quiz", "type", "grammar"],
  german: ["flash", "match", "quiz", "grammar", "classify", "dictation"],
  knowledge: ["flash", "match", "quiz", "grammar", "order"],
};
