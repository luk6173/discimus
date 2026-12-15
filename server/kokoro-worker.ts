// Läuft in einem eigenen Thread: Kokoro (Phonemisierung + Modell) darf den Hauptthread nie blockieren,
// sonst antwortet /health nicht mehr und der Lazy-Proxy hält die App für tot.
import { parentPort } from "node:worker_threads";
import { KokoroTTS } from "kokoro-js";
import { env } from "@huggingface/transformers";

env.allowRemoteModels = false;
const dir = process.env.KOKORO_DIR ?? "/opt/kokoro";
let ttsP: Promise<KokoroTTS> | null = null;
const load = () => (ttsP ??= KokoroTTS.from_pretrained(dir, { dtype: "q8", device: "cpu" }));

type Msg = { id: number; text: string; voice: string; speed: number };

parentPort!.on("message", async (m: Msg) => {
  try {
    const tts = await load();
    const r = await tts.generate(m.text, { voice: m.voice as never, speed: m.speed });
    const audio = r.audio as Float32Array;
    parentPort!.postMessage({ id: m.id, ok: true, audio, rate: r.sampling_rate }, [audio.buffer as ArrayBuffer]);
  } catch (e) {
    ttsP = null; // beim nächsten Auftrag neu laden
    parentPort!.postMessage({ id: m.id, ok: false, error: (e as Error).message });
  }
});
