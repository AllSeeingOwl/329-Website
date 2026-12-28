# Biribi parcel lockers: short design

**Status:** approved by the owner on 2026-12-28, including the hub numbering. Nothing is built yet.
**Canon source:** Drive, _The Biribi Network & Urban Dynamics_.

> This repository is public. Never put live parcel addresses or parcel contents in this file.

## Why

Give the ARG one reusable place to hand out story pieces. An email, broadcast, puzzle or printed
product gives the player an address (hub + door), and the locker rewards them for working it out.
New story can then be released without building a new page each time.

## Goals

- Opening the right door reveals a story piece: a letter, memo, transcript or item description.
- The owner can add, edit and remove parcels from the admin panel, with no deploy.
- Wrong doors are entertaining, in character, and never look like an error.

## Not in this version

- Downloads, discounts or shop perks.
- Tracking who opened what, accounts, or sign-up before playing.
- Images or audio inside parcels. They would need private storage first (see Approaches).
- Bank card suits affecting the odds, Biribi Aero drones, and sound effects.

## It has failed if

- It feels like a second Five Finger Wheel. The wheel is luck; the locker is knowledge, so the same
  address always gives the same kind of result (parcel or no parcel).
- It involves betting, stakes, credits or purchasable spins, even pretend ones.

## What the player sees

Page: `/biribi-lockers`. Corporate (Layer A) startup gloss over a worn locker bank.

    +------------------------------------------+
    |            00  (THE VAULT)               |  green, full width
    +----+-------------------------------------+
    |    |  1   2   3   4   5   6  ...  12     |  small, red / black
    | 0  | 13  14  15  16  17  18  ...  24     |  medium
    |    | 25  26  27  28  29  30  ...  36     |  large
    +----+-------------------------------------+
    |  HUB [ 0 0 0 ]     DOOR [ -- ]   ( PULL )|  Croupier console
    +------------------------------------------+

1. Enter a hub number (1-380) and choose a door.
2. Pull the lever. Lights clatter around the doors, then stop on the chosen one: _THUNK_.
3. One of two things happens:
   - **Parcel:** the door opens on the story piece, with sender and title.
   - **Misdelivery:** a short joke result, such as someone else's rubbish or a boot at 60mph.

The hub's region changes the page's look and its misdelivery jokes. Canon fixes how many hubs each
region has but not their numbers, so the owner approved this numbering:

| Hubs    | Region             | Feel                     |
| ------- | ------------------ | ------------------------ |
| 1-200   | City of Everywhere | Sterile, efficient       |
| 201-300 | Town of There      | Rowdy crowd, taking bets |
| 301-352 | Virtue Villages    | Nosy neighbours          |
| 353-380 | Dead Zones         | Corrupted, dangerous     |

## What the owner does

A "Biribi parcels" section in the admin panel lists every parcel: hub, door, sender, title, text,
on/off, and how many times it has been opened. Hub + door must be unique. The count is a total only
and includes repeat openings; no personal data is stored.

## Rules

- Addresses are checked on the server. The page code never contains or lists them.
- A switched-off parcel gives an ordinary misdelivery, so players can't tell that it exists.
- There are 14,440 addresses (380 x 38). Each connection gets 20 pulls per 15 minutes, then an
  in-character "jammed" message, which makes trying every door slow. It is not a hard lock.
- If parcel storage is unreachable, show "network down", never a misdelivery, so a player with
  the right address isn't told it is wrong.
- Parcel text is shown as plain text, never as HTML.
- Works by keyboard and screen reader: doors are labelled buttons, the hub is a typed field, results
  are announced, and the light sequence is skipped for reduced motion.

## Release

Hold the page back in every current phase and add a new phase, **Phase 2.5: Biribi Network**, which
is Phase 2 plus the lockers. This keeps it clear of the wheel, which is the Phase 2 week 4 reveal.
Admins can preview it earlier. The lever's server request must check the phase itself, because the
existing phase gate only covers page loads. A dashboard tile appears, locked until Phase 2.5.

## Approaches

| Where parcels are kept    | Trade-off                                                            |
| ------------------------- | -------------------------------------------------------------------- |
| **Admin panel and Redis** | More to build, but parcels stay private and need no deploy. **Pick** |
| In the site's code        | Quickest, but the repository is public, so anyone could read them    |
| In Render settings        | Private, but awkward for long text and needs a restart per change    |

On play style, the owner chose the address-based collection point over a daily random spin (too close
to the wheel) and set dressing only (no reward).

## Before launch

- The hub numbering above is approved. Do not change it once any address has been printed.
- Owner writes or approves the first parcels, and approves the misdelivery jokes.
- At least one live clue points to an address. The current zine contains none.

## Left to the builder

Exact styling, animation, storage format, and tests in line with the wheel and radio scanner.
