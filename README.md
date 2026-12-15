# Discimus

*Docendo discimus – durch Lehren lernen wir.*

Discimus ist eine kleine Lern-App für Homeschooling. Man fotografiert Seiten aus dem Schulbuch, und die App macht
daraus Lernstoff: Karteikarten, Tests, Übungen, Memory und Diktate, mit Sprachausgabe, Wiederholungsplan, Fristen und
Fortschritt pro Kind. Gedacht ist sie für den Einsatz zu Hause, ohne Cloud-Konto und ohne Login.

Discimus ist eine Untermarke von [Adjuvo](https://adjuvo.ch).

## Was sie kann

- **Fotos zu Lernstoff:** Seiten per Handy-Kamera oder Mediathek hochladen (auch per QR-Code vom Computer aus). Eine KI liest
  Begriffe, Merkwissen, Texte und Aufgaben. Vor dem Speichern kann man alles korrigieren.
- **Fächer nach Lehrplan 21:** Alle Fachbereiche der Sekundarstufe I (Deutsch, Englisch, Französisch, Italienisch, Mathematik,
  Natur und Technik, RZG, WAH, ERG, Gestalten, Musik, Sport, Medien und Informatik, Berufliche Orientierung). Welche
  sichtbar sind, wählt man in den Einstellungen.
- **Lernmodi:** Karteikarten mit Umdrehen, Multiple Choice, Tippen, Hören, Lückentext, Memory, Richtig/Falsch,
  Reihenfolge, Übungen (aus dem Stoff erzeugt) und ein **Diktat** mit gesprochenen Satzzeichen und vier Tempostufen.
- **Planung:** Pro Einheit Start und Frist. Der Tagesplan verteilt neue Karten gleichmässig bis zur Frist und fügt
  Wiederholungen nach Leitner-System dazu.
- **Mehrere Profile ohne Login:** XP, Streak und Lernfortschritt pro Kind. „Wer lernt heute?“ beim ersten Start.
- **Sprachausgabe lokal:** Englisch mit Kokoro, Deutsch, Französisch und Italienisch mit Piper. Läuft im Container,
  ohne dass Texte das Gerät verlassen.

## Datenschutz

- Die **Fotos** werden nicht gespeichert, sie gehen für die Analyse an die DeepSeek-API (siehe `NOTICE.md`). Wer das nicht
  will, kann den Dienst in `server/analyze.ts` austauschen.
- Alles andere (Einheiten, Fortschritt, Audio) liegt lokal in einer SQLite-Datei und einem Docker-Volume.
- **Es gibt bewusst keinen Login.** Betreibe die App nur in einem privaten Netz (z. B. Heimnetz oder Tailscale), nicht offen im
  Internet. Jeder, der die Adresse erreicht, kann Profile und Einheiten verändern und löst Kosten bei der KI aus
  (begrenzt durch `DAILY_ANALYSIS_LIMIT`).

## Starten

Auf GitHub liegt nur der Quellcode. Es gibt keine fertigen Docker-Images, man baut sie selbst (siehe unten).

Voraussetzungen: Docker mit Compose und ein DeepSeek-API-Schlüssel.

```sh
cp .env.example .env        # DEEPSEEK_API_KEY eintragen
docker compose build        # lädt Sprachmodelle (ca. 1,5 GB), dauert beim ersten Mal
docker compose up -d
open http://127.0.0.1:3000
```

Die Kamera des Handys braucht HTTPS. Im Heimnetz geht das z. B. mit [Tailscale Serve](https://tailscale.com/kb/1312/serve)
oder einem Reverse-Proxy mit Zertifikat. `PUBLIC_URL` in der `.env` bestimmt die Adresse im QR-Code.

## Konfiguration (`.env`)

| Variable | Bedeutung |
|---|---|
| `DEEPSEEK_API_KEY` | Schlüssel für Foto-Analyse und Aufgaben |
| `DAILY_ANALYSIS_LIMIT` | Analysen pro Tag (Standard 40) |
| `PUBLIC_URL` | Adresse für QR-Codes (leer = Adresse des Browsers) |
| `HOST_PORT` | Port auf dem Rechner (Standard 3000, nur 127.0.0.1) |
| `DATA_VOLUME` | Name des Docker-Volumes für die Daten |
| `DEFAULT_PROFILE` | Name des ersten Profils |

Das Lehrmittel eines Fachs trägt man in den Einstellungen ein. Es dient nur als Hinweis für die KI.

## Entwicklung

```sh
npm install
npm run dev:server   # Fastify auf :3000 (liest .env)
npm run dev:client   # Vite auf :5173, leitet /api an :3000
npm run typecheck
npm run build
```

Aufbau: `server/` (Fastify, SQLite über `node:sqlite`, Sprachausgabe), `src/` (React, eigenes CSS), `shared/`
(Fächer-Konfiguration, Typen). Ein neues Fach ist ein Eintrag in `shared/subjects.ts`. Mehr zur Technik steht in den
Kommentaren der jeweiligen Dateien.

## Lizenz

MIT, siehe `LICENSE`. Drittkomponenten und Stimmen: `NOTICE.md`.
