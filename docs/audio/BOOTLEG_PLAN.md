# Off-air tapes: the bootleg audio tier (plan)

Status: **two tapes built.** The 104.9 tape is live on the shelf on Ollie's scanner page
(`public/off-air/104_9_OFF_AIR_TAPE.mp3`). The Vipers tape waits in Drive until its master goes up. Decided: Team Rabbit
leaks the tapes. Other decisions are listed at the end.

## The idea

Every Four Corners Radio broadcast exists in two versions inside the story:

|                 | **Decrypted master** (official)                                       | **Off-air tape** (bootleg)                                                                                                                                                       |
| --------------- | --------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| In-world source | The real broadcast, encrypted. Only a cleared receiver can decode it. | **Leaked by Team Rabbit.** They can't break the encryption, but they lift the **transcript** from MLTK's own monitoring logs and push it out through a cheap speech synthesiser. |
| Made with       | ElevenLabs (acted, directed takes)                                    | Kokoro, open source (deliberately flat)                                                                                                                                          |
| Sound           | Radio texture, full sound effects                                     | Tape dub: hiss, wow and flutter, dropouts, **no sound effects**                                                                                                                  |
| Clues           | Complete                                                              | Clue lines redacted (see "Puzzle rules")                                                                                                                                         |
| Access          | Behind the puzzle (as now: zine licence + the scanner code)           | Free, a teaser                                                                                                                                                                   |
| Label           | `FOUR CORNERS RADIO // DECRYPTED MASTER // RELAY CLEARANCE VERIFIED`  | `OFF-AIR TAPE // SYNTHETIC RECONSTRUCTION` (wording below)                                                                                                                       |

The flat delivery of the free voices stops being a weakness: the bootleg is _supposed_ to
sound machine-read, and the label saying so is both in-story and honest.

It maps straight onto the Layer A / Layer B rule: the master is MLTK's clean, controlled
broadcast; the tape is a Team Rabbit leak, so it uses Layer B styling (red/pink, glitchy,
"injected"). It also pays off Ollie's line in the intercept: _"Team Rabbit holds the
Frequency!"_

**Why the monitoring logs:** MLTK transcribes everything that goes out on air, including the
pirate intercepts it is trying to stamp out, so Team Rabbit has a source for both official
broadcasts and its own hijacks. The leak is a jab at MLTK: _your own records, read back by a
machine._

## Why the in-world logic holds

- Encryption explains why Team Rabbit has words but not performances, and why the tape has
  no sound effects: sound effects aren't in a transcript.
- MLTK redacting its own logs explains the redacted clue lines: the leak has holes
  where MLTK blacked the transcript out.
- That explains the quality gap without hinting that the masters are human-voiced.
- It gives players a reason to chase the master: the tape is incomplete on purpose.

## Puzzle rules

1. **Sound-effect clues never appear on a tape.** For example, the Vipers hull pings exist
   only on the master. The tape has the dialogue around them, so players know _something_
   happens at that point but can't count it.
2. **Spoken clue lines are "redacted" on a tape.** The synthesiser reaches the line and the
   tape drops out into static with a short tag (see below): MLTK blacked that line out of its
   log before Team Rabbit got to it. The rest of the scene plays.
   Which lines count as clue lines is decided per episode, in the episode's notes in Drive,
   never in this public repo.
3. **A tape never gives away anything the master is gating.** If a tape is free, assume
   everyone has it.
4. **The tape can still carry its own small reward**, such as a line that only exists as a
   "transcription error", if we want one. Optional.

## Labels

All visible wording stays in character (CLAUDE.md: no out-of-world text in ARG copy). The
tape labels are in Team Rabbit's voice but still say plainly that the voices are synthetic.

**On the page (tape card, Layer B styling):**

> 🐇 LEAKED // OFF-AIR TAPE · SYNTHETIC RECONSTRUCTION
> Source: MLTK broadcast monitoring log. Voices machine-generated from the transcript.
> Original broadcast: ENCRYPTED. Sound effects: NOT IN LOG. Redactions: MLTK'S, NOT OURS.

**In the audio itself**, so the label survives if the file is shared on its own: the tape
opens with a synthesised voice (Kokoro, flat) over a burst of Team Rabbit glitch:

> "Team Rabbit relay. Synthetic reconstruction of an MLTK broadcast log. Voices generated
> from transcript."

Where a clue line is cut: two seconds of static, then the same voice: _"Redacted by
MLTK."_

**In the file's tags:** artist `Team Rabbit`, comment `Synthetic reconstruction from MLTK
broadcast log`.

**On the master (player card after the scanner unlock):**

> FOUR CORNERS RADIO · DECRYPTED MASTER
> Relay clearance verified.

## Real-world disclosure (studio side, out of character)

Both tiers are AI-voiced. The contrast must not suggest the masters are human, so the studio
side gets a plain note, for example on the releases page or a credits page:

> Voices in the _Unknown_ audio are AI-generated. Official broadcasts: ElevenLabs.
> Off-air tapes: Kokoro (Apache 2.0) and Chatterbox (MIT), open-source models.

This also covers the attribution the licences ask for. ElevenLabs' free plan requires
attribution and doesn't allow commercial use, so the masters need a paid plan before
launch (see "Licence" in `README.md`).

## Where the tapes live

- **Ollie's radio scanner page** gets an "Off-air tapes" shelf, styled as a Team Rabbit
  module injected into the page: a short list of tape cards, each with a player. Free to
  everyone, so it also works as a hook towards the zine sign-up.
- If a tape gets a tile on the surveillance dashboard, it's a rogue tile (`isRogue: true`).
- Files live under `public/off-air/` (for example `public/off-air/104_9_OFF_AIR_TAPE.mp3`).
  They're free, so they need no entry in `PROTECTED_DOWNLOADS`. Leave them out of the
  sitemap so they stay something players find.
- Masters stay exactly as now: gated by `src/radioUnlock.ts` and `src/phaseAccess.ts`.
- Each tape belongs to a phase like any module: add it to `MLTK_PHASES` so it appears when
  its broadcast does.

## Production

- **Voices:** Kokoro, using the British voices for the British cast and an American voice
  for Alan Smithee, matching the cast sheet. Chatterbox is kept in reserve for a "cleaner
  bootleg" if we ever want a middle tier.
- **Script:** the episode's transcript, with clue lines swapped for the "redacted" tag.
- **Tools:** `tools/oss-voice.py` voices a lines file with Kokoro, and
  `tools/build-tape.sh <lines.tsv> <out.mp3> [title]` builds the tape from it: the relay
  voice's notice over a glitch burst, each segment levelled, every `REDACT` segment turned
  into static plus "Redacted by MLTK.", then a tape treatment (dub EQ, wow and flutter, hiss,
  two dropouts), no broadcast sound effects. The relay voice is Kokoro's `af_sky`, which is
  never used for a cast member.
- **Lines files** (`<name>  <voice>  <speed>  <text>`, tab-separated) mark the clue segments, so
  they live in the private Drive folder beside the episode's takes, not here.
- **Setup:** `pip install kokoro-onnx soundfile`, then download `kokoro-v1.0.onnx` and
  `voices-v1.0.bin` from the kokoro-onnx GitHub release `model-files-v1.0` into a folder and
  point `KOKORO_DIR` at it.
- **Cost:** none. The 104.9 tape builds in about 20 seconds on the session's CPU.
- **Raw files:** keep tape takes with the masters' takes in the private Drive folder
  ("Unknown ARG – raw voice takes (private)"), not in this repo.

## Suggested first build

1. ~~A tape for the **104.9 intercept**~~ **Built** (1:08). Saved privately in Drive
   (`finished-mixes/104_9_OFF_AIR_TAPE.mp3`, lines file in `104.9-pirate-intercept/`).
2. ~~A tape for **Vipers of Sector 4**~~ **Built** (3:12; no hull pings, no Dvorak bursts).
   Saved privately in Drive (`finished-mixes/VIPERS_OF_SECTOR_4_OFF_AIR_TAPE.mp3`, lines file in
   `vipers-of-sector-4/`). The twins share one Kokoro voice pitched apart (`@` in the lines
   file), since Kokoro has only four British female voices for five roles.
3. ~~The Team Rabbit tape shelf on Ollie's scanner page~~ **Built**, with the 104.9 tape.
4. ~~The studio-side credits note~~ **Built**: "About the Unknown audio" on the releases page.
   Add Chatterbox to it if a Chatterbox tape ever goes live.

## Decisions for the owner

1. ~~Who made the tapes, in-world?~~ **Decided: Team Rabbit leaks them.**
2. **Which lines are clue lines** in each episode (kept in Drive, not here). 104.9 intercept:
   confirmed by the owner (see its lines file in Drive). Vipers of Sector 4: confirmed by the owner
   (see its lines file in Drive).
3. ~~When does a tape appear?~~ **Default: alongside its master** (owner can change).
4. ~~Free to everyone, or zine holders only?~~ **Default: free to everyone.**
5. ~~Where does the studio-side credit go?~~ **Default: the releases page.**
