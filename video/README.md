# Voltholm explainer video

A 1:18 animated explainer with voiceover (1920x1080, 30 fps). Nothing in this folder deploys. The site workflow only watches `site/`.

## Files
- `script.json`: approved narration (November 29, 2026), the voice and the speaking rate. It's the single source for the voiceover and the captions.
- `tts.mjs`: Google Cloud Text-to-Speech (project `joinnoi`, Chirp 3 HD voice Charon). Writes `audio/<scene>.wav` and `timings.json`. Each scene runs as long as its narration, plus 0.5 s before and 0.9 s after.
- `scenes.html`: all 10 scenes as SVG, on one GSAP timeline driven by `timings.json`. Open it at `http://localhost:<port>/video/scenes.html?play=1` from the repo root to watch it live. Add `&t=30` to start at 30 s, or `&captions=1` to show captions.
- `render.mjs`: headless Chromium steps through the timeline one frame at a time and pipes the frames to ffmpeg, then adds the narration. Loudness is normalized to -16 LUFS.

## Re-render
```bash
npm install && npx playwright install chromium   # first time only
node tts.mjs            # after any script or voice change (uses your gcloud login)
node render.mjs --stills    # out/stills/*.png and out/storyboard.png
node render.mjs             # out/voltholm-explainer.mp4
node render.mjs --captions  # out/voltholm-explainer-captions.mp4
```
Every render also writes `out/voltholm-explainer.srt`.

## Versions
- Voltholm, BESS and Battery-as-a-Service (current, December 16, 2026: Voltholm owns the battery, plain wording, sharper orange `#FF4900`, Voltholm logo; first cut December 3, 2026): `script.json`. Output goes on the homepage as `site/media/voltholm-bess-explainer.mp4`.
- Voltholm grid services (November 29, 2026): the earlier cut with the line sensor and drone scenes. Its MP4 stays on `/utilities/` as `site/media/voltholm-explainer.mp4`; its script is `grid/script.json` (group line changed December 16, 2026: NOI Energy "designs and builds", not "finances"). The scene code renders it when a script has a `faults` scene: copy `grid/script.json` over `script.json`, run `node tts.mjs` and `node render.mjs`, then restore `script.json` and `timings.json` with git.

## NOI version
The same animation in NOI Energy branding (noisun.com): NOI logo, Fraunces headlines, wording taken from noisun.com. `scenes.html?brand=noi` switches the brand; `noi/script.json` holds the narration (9 scenes: no VPP scene; the audit and aerial thermal scenes replace the line sensor and drone install scenes).
```bash
node tts.mjs --brand noi
node render.mjs --brand noi              # out/noi-explainer.mp4
node render.mjs --brand noi --captions   # out/noi-explainer-captions.mp4
```

## Content rules
- Only say what voltholm.com or an approved script says. No figures without a source.
- The charts in scenes 3 and 4 are illustrative and unitless. They're labeled on screen and must stay that way unless real data replaces them.
- No em-dashes. Solar orange is never used for small text on cream.
- Pronunciation: `pronounce` in script.json maps a written word to how the voice says it. BESS is spoken as one word, "Bess", everywhere. Captions keep the written form.
- Text-to-Speech pricing (checked November 29, 2026): Chirp 3 HD is free for the first 1 million characters a month, then US$30 per 1 million. The full script is 1,250 characters.
