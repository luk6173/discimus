# Sicherheit

## Eine Schwachstelle melden

Bitte melde Sicherheitsprobleme **nicht** als öffentliches Issue, sondern vertraulich:

- Auf GitHub unter **Security → Report a vulnerability** (privates Melden). Dort kannst du alles beschreiben, ohne dass es
  für andere sichtbar ist.

Hilfreich sind: was du gefunden hast, wie man es nachstellt und welche Version (Commit) betroffen ist. Eine Antwort kommt so
schnell wie möglich, ohne feste Frist, denn das Projekt wird in der Freizeit gepflegt.

## Unterstützte Versionen

Es gibt nur den aktuellen Stand von `main`.

## Gut zu wissen

- Discimus hat **bewusst keinen Login**. Die App gehört in ein privates Netz (Heimnetz, Tailscale) und nicht ins offene Internet.
  Wer sie öffentlich erreichbar macht, muss selbst für Zugangsschutz sorgen. Das gilt nicht als Schwachstelle der App.
- Die Fotos der Buchseiten gehen an den KI-Anbieter, den du in der `.env` einträgst (siehe README).
- Schlüssel (`LLM_API_KEY`) gehören nur in die `.env`, nie ins Repository. GitHub blockiert Pushes mit bekannten Schlüsselformaten.
