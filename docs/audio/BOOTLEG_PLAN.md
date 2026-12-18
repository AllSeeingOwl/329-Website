# Off-air tapes: the bootleg audio tier (plan)

Status: **plan, nothing built yet.** Decisions still to make are listed at the end.

## The idea

Every Four Corners Radio broadcast exists in two versions inside the story:

|                 | **Decrypted master** (official)                                       | **Off-air tape** (bootleg)                                                                                                                |
| --------------- | --------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| In-world source | The real broadcast, encrypted. Only a cleared receiver can decode it. | A listener caught the broadcast but couldn't decrypt it. All they got was the **transcript**, so a cheap speech synthesiser read it back. |
| Made with       | ElevenLabs (acted, directed takes)                                    | Kokoro, open source (deliberately flat)                                                                                                   |
| Sound           | Radio texture, full sound effects                                     | Tape dub: hiss, wow and flutter, dropouts, **no sound effects**                                                                           |
| Clues           | Complete                                                              | Clue lines unrecoverable (see "Puzzle rules")                                                                                             |
| Access          | Behind the puzzle (as now: zine licence + the scanner code)           | Free, a teaser                                                                                                                            |
| Label           | `FOUR CORNERS RADIO // DECRYPTED MASTER // RELAY CLEARANCE VERIFIED`  | `OFF-AIR TAPE // SYNTHETIC RECONSTRUCTION` (wording below)                                                                                |

The flat delivery of the free voices stops being a weakness: the bootleg is _supposed_ to
sound machine-read, and the label saying so is both in-story and honest.

It maps onto the Layer A / Layer B rule: the master is clean and controlled (MLTK); the tape
is rough and passed hand to hand (Team Rabbit's world).

## Why the in-world logic holds

- Encryption explains why bootleggers have words but not performances, and why the tape has
  no sound effects: sound effects aren't in a transcript.
- That explains the quality gap without hinting that the masters are human-voiced.
- It gives players a reason to chase the master: the tape is incomplete on purpose.

## Puzzle rules

1. **Sound-effect clues never appear on a tape.** For example, the Vipers hull pings exist
   only on the master. The tape has the dialogue around them, so players know _something_
   happens at that point but can't count it.
2. **Spoken clue lines are "unrecoverable" on a tape.** The synthesiser reaches the line and
   the tape drops out into static with a short tag (see below). The rest of the scene plays.
   Which lines count as clue lines is decided per episode, in the episode's notes in Drive,
   never in this public repo.
3. **A tape never gives away anything the master is gating.** If a tape is free, assume
   everyone has it.
4. **The tape can still carry its own small reward**, such as a line that only exists as a
   "transcription error", if we want one. Optional.

## Labels

All visible wording stays in character (CLAUDE.md: no out-of-world text in ARG copy).

**On the page (tape card):**

> OFF-AIR TAPE · SYNTHETIC RECONSTRUCTION
> Voices machine-generated from an intercepted transcript.
> Original broadcast: ENCRYPTED. Sound effects: NOT RECOVERED.

**In the audio itself**, so the label survives if the file is shared on its own: the tape
opens with a synthesised announcer (Kokoro, flat):

> "Synthetic reconstruction. Voices generated from intercepted transcript. Original
> broadcast encrypted."

Where a clue line is cut: two seconds of static, then the same voice: _"Segment
unrecoverable."_

**In the file's tags:** artist `Unknown taper`, comment `Synthetic reconstruction from
transcript`.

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

- **Ollie's radio scanner page** gets an "Off-air tapes" shelf: a short list of tape cards,
  each with a player. Free to everyone, so it also works as a hook towards the zine sign-up.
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
- **Script:** the episode's transcript, with clue lines swapped for the "unrecoverable" tag.
- **Mix:** a new `build-tape.sh` per episode, or one shared tool. It levels the takes, adds the
  announcer, the static drop-outs and a tape treatment, and leaves the sound effects out.
- **Cost:** none. The 104.9 intercept took 12 seconds on the session's CPU.
- **Tools to add:** `docs/audio/tools/oss-voice.py` (Kokoro, from a lines file) and the tape
  build script. The models download from Hugging Face; the 329-Website cloud environment now
  allows that.
- **Raw files:** keep tape takes with the masters' takes in the private Drive folder
  ("Unknown ARG – raw voice takes (private)"), not in this repo.

## Suggested first build

1. A tape for the **104.9 intercept**: all five lines, with whichever ones are clue lines
   "unrecoverable".
2. A tape for **Vipers of Sector 4**: all dialogue, no hull pings, no Dvorak bursts.
3. The tape shelf on Ollie's scanner page.
4. The studio-side credits note.

## Decisions for the owner

1. **Who made the tapes, in-world?** Options: Ollie's scanner reconstructs them itself (fits
   his page), an anonymous "taper", or Team Rabbit leaking them.
2. **Which lines are clue lines** in each episode (kept in Drive, not here).
3. **When does a tape appear:** before its master as a teaser, or alongside it?
4. **Is a tape free to everyone, or only to zine licence holders?**
5. **Where does the studio-side credit go:** the releases page, a new credits page, or the
   footer?
