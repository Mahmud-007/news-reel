---
name: news-reel
description: Turn a BanglaPapers or Domka Bangla story into a finished vertical Bangla news reel (reel.mp4, caption.txt, sources.txt). Use when the user pastes a banglapapersbd.com or domkabangla.onrender.com/story link, or asks for a reel, short or video from a story on either site. The link is the only input needed: articles, images and videos are fetched from it.
---

# News reel from a BanglaPapers or Domka Bangla story

The reel carries the brand of the site the link is from. Copy `brand` from `story.json` into `script.json` (leave it out when `story.json` has none). For Domka Bangla (`"brand": "domka"`) end the outro with "চোখ রাখুন দমকা বাংলায়" and use `#DomkaBangla` wherever these steps say `#BanglaPapers`. Domka Bangla pages list no videos, so use images, and they may group loosely related articles: use only those about the headline event.

Commands are written `news-reel <command>`:

- **Installed copy** (you came here from a skill file written by the installer): run them the way that file says.
- **Repository checkout:** run `npx tsx src/cli.ts <command>` from the root of the repository. If `node_modules` or `.env` is missing, do the Setup steps in `README.md` first; the user fills in the keys in `.env` themselves.

Use the absolute story dir that `fetch` prints as `<dir>`, and absolute paths for `ffmpeg`. Other files named here, such as `src/types.ts`, are relative to the folder that holds this copy's `package.json`, three levels above this file's folder.
Review mode is on when the user said "review" or passed `--review`.

## Steps

1. **Fetch.** Run `news-reel fetch "<url>"`. The link is all the user has to give; it works with or without the story title at the end (`.../<run>/<page>/<index>/`). Never ask the user for articles, images or clips. It prints the story dir (`<storyKey>` in the reels folder) and saves the article images and the story's YouTube videos under `<dir>/media`, listed in `<dir>/media.json`. Anything an outlet refuses is skipped with a warning; do not work around a refusal. Read `<dir>/story.json`: headline `label`, `summary`, and every article body (`articles[].body` is the excerpt and `articles[].page_text` the text of the article page, or null; ignore unrelated lines such as "আরও পড়ুন" links in it), with `domain_name`, `article_link`, `published_on`. Then **look at the media**: open every image, and sample frames from each video (`news-reel ffmpeg -ss <s> -i <file> -frames:v 1 <out.png>`) before choosing any. Video descriptions in `media.json` can point to an angle the articles also cover, but facts are still cited from articles.

2. **Write `<dir>/script.json`** in the schema of `src/types.ts` (`Script`, `Scene`, `Quote`, `Evidence`). Worked example: `examples/drone-script.json`. Follow these rules (spec §8) exactly:
   - **Length:** 110–140 spoken Bangla words (about 45–60 s). Scenes: hook (≤ 3 s) → what happened → response → counter-claim/other side (often a `quote` card) → timeline → latest → outro. Scenes with nothing to say for this story (e.g. no counter-claim) are dropped. The first scene is type `headline`, the last is type `outro`.
   - **Spoken broadcast Bangla:** standard (প্রমিত) register as used by BD TV news, short sentences, one idea per sentence, active voice. Numbers written the way they should be said ("নয়টি", "সাত ডিসেম্বর"), never digits. No English words where a common Bangla one exists; keep accepted terms (ড্রোন).
   - **Attribution:** every contested claim is attributed ("আইএসপিআর জানিয়েছে", "ভারতের দাবি"). No claim appears unless it is in at least one article. Prefer facts reported by 2 or more outlets.
   - **Neutral tone:** no adjectives taking sides, no speculation, no calls to action beyond following the brand.
   - **Latest first:** if the story has moved on, the hook leads with the newest development, but the first event is still explained.
   - **Self-check:** list each factual sentence with the article(s) that support it, stored in `script.json` as `evidence` (`{ sentence, sources: [article_link, ...] }`, sentence written without the final । ? !). If a sentence has no support, rewrite or remove it. Every narration sentence needs an evidence entry.
   - **`broll_query`:** English, abstract or establishing shots only: sky, clouds, city skyline, map/radar graphics, government buildings in general, newsroom/desk, flags waving. Never identifiable faces, weapons in action, protests, police/military operations, or anything that could pass as footage of the actual event. Avoid any people, conflict, weapon or disaster imagery in the query. The validator rejects block-listed whole words: military, soldier(s), army, troops, protest, protesters, riot, explosion, bomb, police, weapon(s), gun(s), missile, crash, war, blood, fire, attack, combat, tank, rifle, terror, terrorist. Queries must be ASCII. Outro scenes need no query.
   - **`source_media`:** set `{ "id": "img-1" }` or `{ "id": "vid-1", "start_s": 12, "end_s": 18 }` on a scene to show the story's own image or video, credited to its outlet on screen. Prefer it over stock when it fits the sentence being spoken. For a video, `end_s` is required: sample a frame every second around the shot and end before the next cut to unrelated footage. A shot shorter than its scene loops, so prefer one of 4 s or more. Pick media that matches the scene, do not repeat one in neighbouring scenes, avoid frames with the outlet's own captions, presenters or graphic injury, and never imply that a file picture shows the event. Use `null` for the outro. `broll_query` is still required as the fallback. Reel sound is always the narration; source videos are muted.
   - **Scene ids and `on_screen`:** every scene `id` is unique and matches `^[a-z0-9_-]+$` (e.g. `hook`, `what`, `quote`); the validator rejects duplicates and other characters (rule 9). Narration may contain no digits at all (rule 10). Set `on_screen` to `null` on every scene; it is currently unused.
   - **Card and source rules (validator):** a `timeline` scene needs 2–4 rows, and at least 15 words of narration so the rows can be read; a `quote` scene needs non-empty `text`, `speaker`, `role` and `outlet`; `sources_used` must be non-empty, and every link there and in `evidence` must be an `article_link` taken from `story.json`.

   Additional rules:
   - **(a) Quotes are copied by program, never retyped.** The validator requires `quote.text` to appear verbatim in an article's `body` or `page_text` from `quote.outlet` (that article's `domain_name`, exactly as stored, e.g. `www.jugantor.com` or `prothomalo`), character for character (the check is exact, so retyping drifts, e.g. য়/ড় can be one code point or two). Run `news-reel quote <dir> <outlet> "<start>" "<end>"` with a few words from the start and the end of the sentence wanted. It prints the exact text and saves it to `<dir>/quote.txt`; copy it into `script.json` from that file with a program, because some Windows shells garble printed Bangla. The same quote text must also appear in `evidence` (cited from an article of that outlet).
   - **(b) Numbers and dates in narration are written as spoken:** "সাত ডিসেম্বর", not "৭ ডিসেম্বর"; "নয়টি", not "৯টি" (digits in narration are read badly). On-screen timeline rows (`time_bn`, `text`) may use digits, with a time-of-day word (সকাল/দুপুর/বিকেল/সন্ধ্যা/রাত) and times given in Asia/Dhaka time (convert from the `published_on` timestamps).
   - **(c) Every fact must come from the `story.json` articles (`body` or `page_text`).** Nothing from memory or general knowledge. Prefer facts reported by 2 or more outlets.

3. **Validate.** Run `news-reel validate <dir>`. It prints `OK` or one error per line. Fix and repeat until `OK`.

4. **Show the script in chat** (headline, each scene's narration, timeline, quote, caption, hashtags). **(d) In review mode, stop here** and wait for the user's approval before continuing.

5. **Finish.** Run `news-reel finish <dir>` (validate → voice → footage → render → package; stops at the first failure). The Azure voice needs `AZURE_SPEECH_KEY` and `AZURE_SPEECH_REGION` in `.env`; without them Gemini narrates, which needs `GEMINI_API_KEY` and estimates word timing within a sentence. Say which voice was used. Gemini's free tier allows about 10 narrations a day and `finish` uses one or two each time, so when only media or layout changed, run `footage`, `render` and `package` instead and keep the existing voice; after a Gemini narration, check that scene lengths in `voice.json` fit their word counts (about 2 to 3 words a second), because Gemini can misread a script; each Gemini take is also transcribed and rejected if English is heard, so if the voice step warns that it could not check the narration, tell the user to listen before posting; on HTTP 429, tell the user the daily quota is used up. `PEXELS_API_KEY` is needed only when a scene has no `source_media`. A missing key is reported by name, so tell the user to add it. Pick the voice with `finish <dir> --voice pradeep|nabanita|gemini|gemini-male`, or set `REEL_VOICE` in `.env` (default Nabanita). `finish` checks the keys it needs before the voice step and lists every missing one. An original music bed ships in `assets/music/bed.mp3` (made by `scripts/make_bed.py`) and plays quietly under the voice; to change it, replace the file and record its licence in `assets/music/LICENSE.txt`.
   - **(e)** If `finish` fails at the voice step with "Narration is …s", the narration is over the 59.5 s cap (voice plus the 0.5 s tail must stay within 60 s): cut 10–15 words from `script.json` (keep evidence in step), then rerun from step 3 (validate), not from the failing step.
   - **(f)** If the voice step warns that narration is under the 45 s target, lengthen the script by 10–15 words (keep evidence in step), then re-validate (step 3) and rerun `finish`.

6. **Report** the absolute paths of `<dir>/reel.mp4`, `<dir>/caption.txt` and `<dir>/sources.txt`.

## Hard rules

- Outlet images and videos appear only through `source_media`, which adds the outlet credit. When reporting, list which outlets' media the reel uses, so the user can decide about permission before posting.
- Do not state anything the articles do not support, and do not present one side's claim as fact.
- Hashtags: 5–8, including the brand's hashtag (`#BanglaPapers` or `#DomkaBangla`). Do not commit anything under `out/`.
