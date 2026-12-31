# Audio production: Four Corners Radio voices

Internal production notes for the ARG's radio audio (Captain Overhere serial, 104.9 FM
intercepts). Not player-facing. Canon lives in Drive (_Captain Overhere Master Bible_,
_The Field (MINE) Guide: Getting Drawn Out_); this folder records how the audio is made.

This repo is public: keep puzzle answers out of these files.

## Cast sheet

Voices are ElevenLabs library voices, model `eleven_v4`. Everyone is British except Alan
Smithee. Characters who belong together share an accent and are told apart by age,
pitch and temperament.

| Character                          | Actor (Team Rabbit)       | ElevenLabs voice                                  | Voice ID                                       | Accent                  | Direction                                                                                                                                                   |
| ---------------------------------- | ------------------------- | ------------------------------------------------- | ---------------------------------------------- | ----------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Alan Smithee (announcer)           | Ollie, on the Smithee mic | Danny DJ – Radio Announcer                        | `KLoixBflzS2a9rg6nT8x`                         | American (the only one) | Buttery, soul-dead corporate drawl. Sign-off: "Stay square, Unknown."                                                                                       |
| Captain Overhere                   | Jake (older sister)       | Lyra – South London                               | `pyeo1lgVg7AdcqF0m3kz`                         | South London            | `[commanding, heroic]`: mature, calm authority                                                                                                              |
| Commander Mars                     | Merrick (younger sister)  | Blondie – Intense Woman                           | `si0svtk05vPEuvwAW93c`                         | Southern English        | `[shouting, bratty]`: young, aggressive, vain                                                                                                               |
| Ensign Ollie                       | Ollie                     | Bradley – Presenter                               | `IodXj5ztV6BBsLM59iBW`                         | Essex                   | `[cheeky, like a 1960s pirate radio DJ]`                                                                                                                    |
| Ship's Computer M.I.I.M.E.         | Avery                     | Natalie – Posh British                            | `QMSGabqYzk8YAneQYYvR`                         | Received Pronunciation  | `[flat, deadpan, monotone]` + metallic filter in the mix                                                                                                    |
| Kit                                | Rhonda                    | Taylor – Yorkshire                                | `YMn3eabQ9ed5ysJ8Btcg`                         | Gentle Yorkshire        | `[sweet, sing-song, childlike]`: the sweet, unsettling twin (Bible)                                                                                         |
| Kat                                | Wanda                     | Miri – Yorkshire                                  | `ZR8ruiC9tbg7bV9RmBmC`                         | Yorkshire               | `[low, menacing, gravelly]`: the menacing twin (Bible)                                                                                                      |
| Science Officer Praxis (from Ep 5) | Beatrix                   | Posh Josh (test only, not yet cast in an episode) | `NXaTw4ifg0LAguvKuIwZ`                         | Received Pronunciation  | `[indignant, precise]`; early season `[nervous, quiet]`, late season `[smug, unhurried]`                                                                    |
| MLTK Synth Voice (announcements)   | (unknown)                 | Emma, Daniel and George (Kokoro, not ElevenLabs)  | `bf_emma`, `bm_daniel`, `bm_george`, speed 0.9 | British                 | They pass each line between them, sometimes mid-sentence, so no one can tell who or what MLTK is. Never settle on one, or tie a voice to a named character. |

Not cast yet: Empress G-Retch (Barbara Thorne, remote line from Ep 5; Jake voices her in
the pilot arc).

### Rules learned while casting

- **Twins must not share a pitch.** Two different Yorkshire voices still sounded alike when
  both sat around 215–250 Hz. Wanda (Miri, low and menacing) at ~170–215 Hz against Rhonda
  (Taylor, sweet) at ~235–275 Hz is the current split.
  Direction tags move pitch too: `[sassy, dramatic]` pushed a voice up into its twin's range.
  Check new pairs with `tools/pitch.py` before spending credits on a full take.
- **No unison doubling** for Kit & Kat. They finish each other's sentences or talk about
  themselves in the third person ("Kit has done the maths—" / "—and Kat agrees...").
- **"Their There" slang (Drive: _Main(ish) Characters (Bible)_).** Every Town of There resident
  speaks an adopted era's slang over a British accent: Ollie 50s/60s beatnik, Jake 80s/early 90s
  assertive, Merrick late 90s/2000s internet, Avery 20s/30s concise (sparingly), the twins late
  80s/early 90s Valley Girl. Write lines in that slang.
- **Ollie's slang slip.** Beatnik ("dig it", "daddy-o", "groovy cats") is his default. When he's
  flustered, caught out or sincere, his own British phrasing breaks through ("wotcha", "my lovelies",
  "you lot", "sorry, sorry"), sometimes with a self-correction: "Stay tuned, groovy cats — sorry,
  sorry — don't touch that dial, you lot!" Once or twice per appearance at most, never in a clue line.
- **Twins follow the Bible:** Rhonda is the sweet, childlike one and Wanda the menacing one.

## Making an episode

1. **Script** the episode in its folder (`SCRIPT.md`), following the Bible's five-beat skeleton.
2. **Record one take per character**: all of a character's lines in one `creative_generate_speech`
   call, lines separated by `[long pause]`, each line starting with its direction tag. One take
   per character costs about 1 credit per character of text; ask for `generations_count: 1`.
   Never repeat a call to retry: it charges again. A "free generations are busy" refusal
   charges nothing; wait for running takes to finish, then try once more.
3. **Download** each take. If `elevenlabsusercontent.com` is blocked, use the
   `fallback_download_url` (storage.googleapis.com).
4. **Cut lines** with `tools/cut-lines.sh cuts.txt <takes dir> <clips dir>`. Cut times come
   from the take's word timestamps: first spoken word to last, skipping `[tags]` (they are
   not spoken; their timestamps collapse to a few milliseconds).
5. **Mix** with the episode's `build.sh <clips dir> <out.mp3>`. Output: 128 kbps mono MP3,
   about -16 to -17 LUFS, true peak under -1.5 dBFS. Needs `ffmpeg`, `bc`, `python3` with `numpy`.

**Off-air tapes** (the free Team Rabbit bootlegs, see `BOOTLEG_PLAN.md`) are voiced with
Kokoro instead: `tools/build-tape.sh <lines.tsv> <out.mp3> [title]`.

Finished MP3s are not committed here. When one is final, it goes in `public/` under the name
the site expects (see below), except the 104.9 pirate intercept: that is a zine download, so upload
it under "Zine files" in the admin panel and never commit it.

## Episodes and files

| Folder                    | Output                                                                                                   | State                                                                                                                                                                                                                           |
| ------------------------- | -------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `vipers-of-sector-4/`     | _Captain Overhere Vs. The Vipers of Sector 4_ (pilot)                                                    | v6, 3:42 (Drive spec: 3:42, click puzzle near 2:00). Clicks start at 2:03. Adds the Bible's full Triad motto, Mars's cannon tantrum, the Captain's speech and Dvorak static bursts.                                             |
| `104.9-pirate-intercept/` | `104_9_PIRATE_INTERCEPT.mp3` (admin panel upload, `src/zineFiles.ts`)                                    | 1:02, recorded word for word from the transcript in `src/radioUnlock.ts` with the cast above (Alan, Ollie, the Captain); Ollie's first line is beatnik and his second has the slang slip and self-correction. Not yet uploaded. |
| `mltk-orientation-tape/`  | `mltk-orientation-side-a.mp3`, `mltk-orientation-side-b.mp3` ("Extra files": Phase 2, anyone, link only) | Script approved, page built. MLTK voiced by `build-mltk-voice.sh`; Beatrix not recorded.                                                                                                                                        |
| `rogue-relay-intercept/`  | `ROGUE_RELAY_INTERCEPT.mp3` ("Zine files"; needs a solved scanner, from Phase 2)                         | Script approved, scanner built. Not recorded. Its transcript is also in `src/rogueRelayTranscript.ts`.                                                                                                                          |

## Open decisions

- **Click puzzle answer.** The asteroid-belt clicks are disguised as debris pinging off the hull
  (`tools/hull-pings.py`): one group of bright "tinks" per digit, like a rotary dial (0 = ten
  pings), with thuds and creaks as decoys. `build.sh` takes the digits as `PINGS` (placeholder
  `25` for now; never commit the real answer). `/api/radio/tune` accepts only the 104.9 code
  today, so a second answer needs server work. A four-digit answer adds about 8 s, so the
  episode runs about 3:50 instead of 3:42.
- **Phase.** Whether the pilot MP3 ships in Phase 1 or 1.5 (`docs/PHASE1_GAP_REPORT.md`, M2).
- **Licence.** As far as we know, the ElevenLabs free tier does not cover commercial use and
  requires attribution. Check ElevenLabs' current terms, and expect to need a paid plan, before
  anything made with it is published.
