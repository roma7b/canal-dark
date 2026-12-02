# Feed: weekly image posts

Generates a weekly batch of original image posts (1080×1350) in the channel's look, plus a
posting board. Facebook does not let tools publish to a personal profile through its API, so
the last step is manual: someone schedules each post in Facebook / Meta Business Suite.

Ideas borrowed from open-source projects: slot-based batches with a status per post and an
append-only history (rekanara/content-generator), validate the whole batch before rendering
anything (MoneyPrinterTurbo's batch mode), cards as pure templates (vercel/satori), and
platform limits kept as data (postiz-agent).

## Files

| Path | What |
|---|---|
| `config.json` | Profile, audience, time slots, formats, themes, pillars, text limits, no-go phrases, rules |
| `card.js`, `card.css` | Card templates `fact` and `myth` (`wyr` kept but disabled in config: it asks for comments), characters from `sims/franklin/stick.js` |
| `render.mjs` | Validates a batch, renders every card to `images/`, writes `posts.md`, updates history |
| `board.mjs` | Builds `board.html`: times (Brasília and New York), image, copy buttons, "scheduled" checkbox |
| `history.jsonl` | Every topic ever used, so batches never repeat one |
| `batches/<first-day>/manifest.json` | The batch: one entry per post |

## Weekly workflow

1. Write `batches/<first-day>/manifest.json` (14 posts, two a day). Facts come with sources.
2. `node feed/render.mjs feed/batches/<id> --dry` to validate, then without `--dry` to render.
3. Look at the images; fix and re-render single posts with `--only p03,p07`.
4. `node feed/board.mjs feed/batches/<id>` and publish `board.html` with `images/` beside it.
5. Schedule each post from the board; tick "Agendado". After a week, compare earnings per post
   with Reels in the Professional Dashboard and adjust pillars and formats.

## A post

`id`, `slot` (ISO with offset), `pillar`, `format`, `theme`, `status` (draft → exported → posted),
`topic` (unique key), text fields per format (`tag`, `headline`, `big`, `body` · `a`, `b` ·
`myth`, `fact`; `*word*` is highlighted), `char` (look, expression, arms, prop, side),
`source` (printed on the card), `sources` (full list), `caption` (10–50 characters, a statement,
no question), optional `comment` (an extra fact the profile posts, never a question).

## Rules

Original wording and art only; other pages can inspire a topic, never the text or image.
Every card has a source. No investment advice or promises of gains. Nothing that asks for
comments, likes or shares (engagement bait): the validator rejects questions in captions.
