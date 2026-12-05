# Notes: running the Animated Shorts Kit in this repo

Third-party kit (free download by @styxscales), unpacked here as `stickman/`. Our changes:
- `code/src/videos/02_canton/`: the Secret Santa of Canton video (stage, takes, set, look, timeline, voice/).
- `engine/chars/charparts.ts` + `chars_full/`: new characters `stone`, `girl1..3`, `gup`.
- `engine/render/Video.tsx`: optional `TITLE` export in a story's set.tsx draws a two-line title on frame 0
  (fades at 1.5-1.9 s), because Facebook does not let us upload covers.
- `engine/kits/downtown/townData.ts`: the newspaper office sign reads THE REPOSITORY.

## Workflow (cloud container)
```bash
cd stickman/code && npm install                      # once, ~10 s
export VIDEO=02_canton
python3 src/engine/tools/timeline.py <script.txt with [shot] marks> <words.json {w,s,e}> <voice_pad.wav> src/videos/$VIDEO/timeline.ts
npx tsx --tsconfig src/videos/$VIDEO/tsconfig.json src/engine/check/gates.ts   # must PASS before rendering
B=/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell
npx remotion bundle src/index.ts --out-dir <bundle>                             # bundle once, then stills are fast
npx remotion still <bundle> Preview out/f.png --frame=N --browser-executable=$B --gl=swiftshader
npx remotion render <bundle> Video out/x.mp4 --codec h264 --crf 18 --concurrency=4 --browser-executable=$B --gl=swiftshader --timeout=300000
```
Speed here: ~1 s/frame at 540×960 (Preview), ~3.3 s/frame at 1080×1920: a 45 s video takes ~75 min in Full HD.
Voice: `scripts/tts.py` + `scripts/voice_fit.py` as for the sims; sound: `sfx/cues/canton.py`; mux with ffmpeg.
Camera subjects: a character id, `prop:<name>` (PROPS in takes.ts), `arms:<id>`, `hand:<id>`.
