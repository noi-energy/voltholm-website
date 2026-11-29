// Render scenes.html to stills or MP4.
//
//   node render.mjs --stills             one frame per scene + out/storyboard.png (contact sheet)
//   node render.mjs                      out/voltholm-explainer.mp4 (1920x1080, 30 fps, narration)
//   node render.mjs --captions           out/voltholm-explainer-captions.mp4 (captions burned in)
//   node render.mjs --brand noi          the NOI version: out/noi-explainer.mp4 (works with every flag)
//   node render.mjs --from 20 --to 40    render only part (preview), suffix -part
//
// Always writes out/voltholm-explainer.srt from the same caption chunks the page uses.
import { chromium } from "playwright";
import { createServer } from "node:http";
import { readFileSync, mkdirSync, writeFileSync, rmSync, existsSync } from "node:fs";
import { join, dirname, extname } from "node:path";
import { fileURLToPath } from "node:url";
import { spawn, execFileSync } from "node:child_process";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..");
const out = join(here, "out");
mkdirSync(out, { recursive: true });
const argv = process.argv.slice(2);
const flag = (f) => argv.includes(f);
const opt = (f, d) => (argv.includes(f) ? argv[argv.indexOf(f) + 1] : d);
const FPS = 30;
// --brand noi renders the NOI version from noi/timings.json and noi/audio
const BRAND = opt("--brand", "voltholm"), bdir = BRAND === "noi" ? join(here, "noi") : here;

// tiny static server over the repo root (fonts live in ../site/fonts)
const types = { ".html": "text/html", ".js": "text/javascript", ".json": "application/json", ".woff2": "font/woff2", ".svg": "image/svg+xml", ".png": "image/png" };
const server = createServer((req, res) => {
  const p = join(root, decodeURIComponent(new URL(req.url, "http://x").pathname));
  if (!p.startsWith(root) || !existsSync(p)) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { "Content-Type": types[extname(p)] || "application/octet-stream", "Cache-Control": "no-store" });
  res.end(readFileSync(p));
}).listen(0);
const port = server.address().port;

const timings = JSON.parse(readFileSync(join(bdir, "timings.json"), "utf8"));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
page.on("pageerror", (e) => console.error("page error:", e.message));
await page.goto(`http://localhost:${port}/video/scenes.html?brand=${BRAND}${flag("--captions") ? "&captions=1" : ""}`);
await page.waitForFunction(() => window.READY || window.ERROR, null, { timeout: 30000 });
const err = await page.evaluate(() => window.ERROR);
if (err) { console.error(err); process.exit(1); }

// SRT
const caps = await page.evaluate(() => window.CAPTIONS);
const ts = (t) => { const ms = Math.round(t * 1000), h = Math.floor(ms / 3600000), m = Math.floor(ms / 60000) % 60, s = Math.floor(ms / 1000) % 60; return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")},${String(ms % 1000).padStart(3, "0")}`; };
writeFileSync(join(out, `${BRAND}-explainer.srt`), caps.map((c, i) => `${i + 1}\n${ts(c.start)} --> ${ts(c.end)}\n${c.text}\n`).join("\n"));

const shot = async (t, path) => { await page.evaluate((t) => window.seek(t), t); return page.screenshot({ path, type: path?.endsWith(".png") ? "png" : "jpeg", quality: path?.endsWith(".png") ? undefined : 92 }); };

if (flag("--stills")) {
  const dir = join(out, BRAND === "noi" ? "noi-stills" : "stills"); rmSync(dir, { recursive: true, force: true }); mkdirSync(dir, { recursive: true });
  for (const [i, s] of timings.scenes.entries()) {
    const t = Math.min(s.start + s.length - 0.45, s.voiceStart + s.voice + 0.2);
    await shot(t, join(dir, `${String(i + 1).padStart(2, "0")}-${s.id}.png`));
    console.log(`still ${s.id} @ ${t.toFixed(2)}s`);
  }
  execFileSync("ffmpeg", ["-v", "error", "-y", "-pattern_type", "glob", "-i", join(dir, "*.png"), "-vf", "scale=960:540,pad=980:560:10:10:color=0x1A1714,tile=2x5", "-frames:v", "1", join(out, BRAND === "noi" ? "noi-storyboard.png" : "storyboard.png")]);
  console.log("wrote out/storyboard.png");
} else {
  const from = Number(opt("--from", 0)), to = Math.min(Number(opt("--to", timings.total)), timings.total);
  const part = flag("--from") || flag("--to");
  const name = `${BRAND}-explainer${flag("--captions") ? "-captions" : ""}${part ? "-part" : ""}`;
  const silent = join(out, `${name}.video.mp4`);
  const enc = spawn("ffmpeg", ["-v", "error", "-y", "-f", "image2pipe", "-framerate", String(FPS), "-c:v", "mjpeg", "-i", "-",
    "-c:v", "libx264", "-preset", "slow", "-crf", "17", "-pix_fmt", "yuv420p", "-r", String(FPS), silent], { stdio: ["pipe", "inherit", "inherit"] });
  const frames = Math.round((to - from) * FPS);
  const t0 = Date.now();
  for (let f = 0; f < frames; f++) {
    const buf = await shot(from + f / FPS);
    if (!enc.stdin.write(buf)) await new Promise((r) => enc.stdin.once("drain", r));
    if (f % 150 === 0) console.log(`frame ${f}/${frames}  ${((Date.now() - t0) / 1000).toFixed(0)}s`);
  }
  enc.stdin.end(); await new Promise((r, j) => enc.on("close", (c) => (c ? j(new Error("ffmpeg " + c)) : r())));
  // narration: each clip placed at its voiceStart, trimmed to the rendered range
  const clips = timings.scenes.map((s) => join(bdir, "audio", `${s.id}.wav`));
  const inputs = clips.flatMap((c) => ["-i", c]);
  const fc = timings.scenes.map((s, i) => `[${i + 1}:a]adelay=${Math.round(s.voiceStart * 1000)}:all=1[a${i}]`).join(";") +
    ";" + timings.scenes.map((_, i) => `[a${i}]`).join("") + `amix=inputs=${clips.length}:normalize=0,atrim=start=${from}:end=${to},asetpts=PTS-STARTPTS,apad,loudnorm=I=-16:TP=-1.5:LRA=11[aout]`;
  const final = join(out, `${name}.mp4`);
  execFileSync("ffmpeg", ["-v", "error", "-y", "-i", silent, ...inputs, "-filter_complex", fc, "-map", "0:v", "-map", "[aout]",
    "-c:v", "copy", "-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-shortest", "-movflags", "+faststart", final]);
  rmSync(silent);
  console.log(`wrote ${final}  (${frames} frames in ${((Date.now() - t0) / 1000).toFixed(0)}s)`);
}
await browser.close(); server.close();
