// Voiceover from script.json via Google Cloud Text-to-Speech (project joinnoi).
// Auth: the local gcloud login (gcloud auth print-access-token).
//
//   node tts.mjs                                  all scenes, voice from script.json "voice"
//   node tts.mjs --brand noi                      the NOI version (noi/script.json)
//   node tts.mjs --voice en-US-Chirp3-HD-Kore     override voice
//   node tts.mjs --scenes gap,two-sides --out samples/kore   only some scenes, custom folder
//
// Writes <out>/<scene-id>.wav (48 kHz mono) and, for a full run, timings.json
// with each scene's narration length, start and end (scene = narration + padding).
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const args = Object.fromEntries(
  process.argv.slice(2).reduce((a, v, i, all) => (v.startsWith("--") ? [...a, [v.slice(2), all[i + 1]]] : a), [])
);
// --brand noi reads noi/script.json and writes noi/audio + noi/timings.json
const base = args.brand ? join(here, args.brand) : here;
const script = JSON.parse(readFileSync(join(base, "script.json"), "utf8"));
const voice = args.voice || script.voice;
if (!voice) throw new Error("No voice: set \"voice\" in script.json or pass --voice");
const only = args.scenes ? new Set(args.scenes.split(",")) : null;
const scenes = script.scenes.filter((s) => !only || only.has(s.id));
const out = args.out ? join(here, args.out) : join(base, "audio");
mkdirSync(out, { recursive: true });

const PROJECT = "joinnoi";
const LEAD = 0.5;  // seconds of picture before the narration starts in each scene
const TAIL = 0.9;  // seconds after it ends
const RATE = Number(args.rate || script.speakingRate || 1.0);
// Spoken forms: the narration text stays as written (captions), the voice reads these instead.
// "BESS" is said as one word, "Bess", every time.
const SAY = Object.entries(script.pronounce || {});
const spoken = (text) => SAY.reduce((t, [w, s]) => t.replace(new RegExp(`\\b${w}\\b`, "g"), s), text);

const token = execFileSync("gcloud", ["auth", "print-access-token"], { encoding: "utf8" }).trim();

async function synth(text) {
  const res = await fetch("https://texttospeech.googleapis.com/v1/text:synthesize", {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "x-goog-user-project": PROJECT, "Content-Type": "application/json" },
    body: JSON.stringify({
      input: { text },
      voice: { languageCode: voice.slice(0, 5), name: voice },
      audioConfig: { audioEncoding: "LINEAR16", sampleRateHertz: 48000, speakingRate: RATE },
    }),
  });
  if (!res.ok) throw new Error(`TTS ${res.status}: ${await res.text()}`);
  return Buffer.from((await res.json()).audioContent, "base64");
}

const duration = (f) =>
  Number(execFileSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", f], { encoding: "utf8" }));

let t = 0;
const timings = [];
for (const s of scenes) {
  const file = join(out, `${s.id}.wav`);
  writeFileSync(file, await synth(spoken(s.text)));
  const d = duration(file);
  const len = +(LEAD + d + TAIL).toFixed(3);
  timings.push({ id: s.id, start: +t.toFixed(3), voiceStart: +(t + LEAD).toFixed(3), voice: +d.toFixed(3), length: len, text: s.text });
  t += len;
  console.log(`${s.id.padEnd(10)} ${d.toFixed(2)}s`);
}
console.log(`total ${t.toFixed(2)}s  voice ${voice}  rate ${RATE}`);
if (!only) writeFileSync(join(base, "timings.json"), JSON.stringify({ voice, rate: RATE, total: +t.toFixed(3), scenes: timings }, null, 2));
