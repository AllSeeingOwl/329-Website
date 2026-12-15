# Five Finger Selection Wheel: Supplementary Outcome Email Templates

**Document Identifier**: `MLTK-EMAIL-SUPPL-FFW-002`  
**Target Utility**: `/mltk-five-finger-wheel` (_Five Finger Selection Utility_)  
**Campaign Phase**: Phase 2 (_Usher's Handbook Pre-Launch_)  
**Automation Engine**: Mailchimp / MailerLite / Webhook Event Trigger  
**Lore / Accord Reference**: _The Five-Finger Fillet Accord_ (`UKN-ACCORD-TRV-48-FINAL`)

---

## Campaign Architecture & Trigger System Overview

When a subscriber interacts with the digital risk assessment tool at `3minsto9.co.uk/mltk-five-finger-wheel`, the system simulates the subterranean **Wheel of Reckoning** (managed by the MLTK quantum supercomputers Michael, Lorraine, Thomas, and Kay).

Upon completing the mandatory 123-cycle probability count, the server picks one of five risk outcomes (Pinky, Ring, Middle, Index, or Thumb) and records it on the subscriber's file. A subscriber's first outcome is final. The server adds them to that outcome's MailerLite group, and the group's "subscriber joins group" automation sends the matching email below. Visitors without a citizen file get an unrecorded spin and no email.

Each template below features:

1. **Automation Metadata**: Trigger hooks, Mailchimp/MailerLite tags, and segmentation logic.
2. **Dual-Layer Narrative Format**: **Layer A** (Sterile, terrifying MLTK corporate/broadcast notices) contrasted with **Layer B** (Team Rabbit terminal hacks and rogue intercepts). Only Team Rabbit members (Jake, Merrick, Beatrix, Ollie, Avery, Rhonda & Wanda) speak inside a Layer B intercept; outsiders such as Kenneth Stanhope, Roxanne Shelley or Daisy Mercury get their own neutral block (UKN live feed, exchange relay).
3. **Interactive Mechanics & Puzzles**: Embedded Dvorak keys, hidden web slugs, Morse code strings, and pre-order integrations for _The Usher's Unhelpful Handbook_.
4. **Fate Colour Code**: each finger has one colour, used on the wheel slice, the on-page result and the email header (red/pink stays reserved for Team Rabbit):

| Finger | Colour | Hex       |
| ------ | ------ | --------- |
| Pinky  | Cyan   | `#33ccff` |
| Ring   | Violet | `#b07cff` |
| Middle | White  | `#f2f2f2` |
| Index  | Orange | `#ff8a00` |
| Thumb  | Amber  | `#ffd23f` |

---

## Outcome 1: The Pinky Finger — The Public Ledger (Public Shaming / Civic Audit)

### Automation Metadata

- **Trigger Event**: subscriber joins the group in `MAILERLITE_WHEEL_GROUP_PINKY` (added by `POST /api/wheel/spin`)
- **Subscriber Tag**: `FFW-Outcome-Pinky`, `Public-Ledger-Oathbreaker`
- **Delay**: Instant (0 minutes)
- **Active Web Unlock**: `3minsto9.co.uk/mltk-surveillance-dashboard` (Public Shaming Ledger)

### Email Header & Copy

- **Puzzle Note (not in email)**: Dvorak cipher from Week 1. Solution: _"This is a work of fiction"_.
- **In-World Sender**: `MLTK Municipal Bureau of Public Integrity <compliance@3minsto9.co.uk>`
- **Subject Line**: `[COMPLIANCE ACTION] Ledger Entry #404: Citizen Status Reclassified to 'Oathbreaker'`
- **Preview Text**: _Your biometric profile has been publicly inscribed. Municipal privileges suspended._

```text
================================================================================
OFFICIAL NOTICE // MLTK MUNICIPAL BUREAU OF PUBLIC INTEGRITY
CITY OF EVERYWHERE • SUB-LEVEL GRID
DOCUMENT REF: MLTK-LEDGER-OATH-404-PINKY
================================================================================

CITIZEN IDENTIFIER: [SUBSCRIBER_EMAIL]
RISK ASSESSMENT OUTCOME: FINGER 1 (THE PINKY)
SEVERITY LEVEL: MUNICIPAL SHAMING & AUDIT

Dear Citizen,

This automated broadcast confirms that your recent interaction with the Five Finger Selection Wheel (/mltk-five-finger-wheel) resulted in a FINGER 1 (PINKY) TERMINATION.

By order of Director G. Meredith and under the binding terms of the Five-Finger Fillet Accord (UKN-ACCORD-TRV-48-FINAL), your refusal to align with MLTK compliance thresholds has been formally registered.

[ SYSTEM ACTION TAKEN ]
1. PUBLIC INSCRIPTION: Your full handle has been permanently etched into the Unknown Public Ledger as an OATHBREAKER.
2. CIVIC DISQUALIFICATION: Your banking instrument ("The Bone") has been demoted to CLUBS status (Matte Composite). Audio feedback on all municipal scanners will henceforth output a HARSH BUZZER.
3. TABOO ENFORCEMENT: Citizens in all 26 Virtue Villages are legally encouraged to shun your presence, ignore your trade bids at the Current Thing Exchange, and assign you the worst seating at the Don't Ask Theatre.

You may inspect your public mark of shame on the MLTK Surveillance Dashboard:
>> https://3minsto9.co.uk/mltk-surveillance-dashboard

Confess your irregularities immediately via the Customer Service Portal:
>> https://3minsto9.co.uk/mltk-customer-service

--------------------------------------------------------------------------------
[ UKN LIVE FEED // STUDIO 4B ]
--------------------------------------------------------------------------------

ROXANNE SHELLEY: TWO MARBLES SAYS THEY CRY BEFORE WEEK 3! CHEER UP, POSER!

--------------------------------------------------------------------------------
[ LAYER B INTERCEPT // TEAM RABBIT BACKDOOR ]
guest@rabbit_hole:~# terminal override engaged...
--------------------------------------------------------------------------------

JAKE_A: Welcome to the club, Oathbreaker! Meredith thinks putting your name on a public ledger scares us. In Unknown, being marked by MLTK just means you're not a square.

BEATRIX: While I must express grave concern regarding your complete lack of analytical discipline during the 123-spin sequence, a Pinky result is statistically the least catastrophic outcome. Do not panic. Simply ensure you do not attempt to use the D.A.T. orchestra pit trapdoor without consulting the Row Locator Wheel.

AVERY_H: Same disclaimer as before. Still typed on my keyboard. Still true:
"Ydco co a ,rpt ru ucjycrb"

-- MLTK Automated Compliance Array v9.4
```

---

## Outcome 2: The Ring Finger — Collateral Catastrophe (Asset Liquidation & Ruin)

### Automation Metadata

- **Trigger Event**: subscriber joins the group in `MAILERLITE_WHEEL_GROUP_RING`
- **Subscriber Tag**: `FFW-Outcome-Ring`, `Asset-Liquidation-Active`
- **Delay**: Instant (0 minutes)
- **Active Asset Payload**: Downloadable `SEEDLESS_GRAPES_MOTEL_BLUEPRINTS.zip` (zine-gated: readers without the zine cookie on this device are sent to `/system-override` first)

### Email Header & Copy

- **In-World Sender**: `MLTK Liquidation & Asset Recovery <seizures@3minsto9.co.uk>`
- **Subject Line**: `[URGENT SEIZURE NOTICE] Asset Liquidation Initiated // Seedless Grapes Edict`
- **Preview Text**: _Your Marbles, Favours, and Motel bookings have been seized under Article III.3.b._

```text
================================================================================
OFFICIAL SEIZURE EDICT // MLTK LIQUIDATION & ASSET RECOVERY
IN COOPERATION WITH THE FOUR COLLATERAL HOLDERS
DOCUMENT REF: MLTK-MAD-RUIN-RING-088
================================================================================

CITIZEN IDENTIFIER: [SUBSCRIBER_EMAIL]
RISK ASSESSMENT OUTCOME: FINGER 2 (THE RING FINGER)
SEVERITY LEVEL: COLLATERAL CATASTROPHE (TOTAL FINANCIAL RUIN)

CITIZEN WARNING:

Your probability calculation on the Wheel of Reckoning has triggered FINGER 2 (THE RING FINGER).

Pursuant to Article III, Section 3, Subsection B of Document UKN-ACCORD-TRV-48-FINAL, the Mutually Assured Destruction (MAD) collateral deposited with the Four Regional Arbiters (Jennie Jerome, Felicity Bearden, Frankie Bearden, and Scout Cadence) HAS BEEN FULLY RELEASED.

[ EXECUTED LIQUIDATION ORDERS ]
• MARBLE SPECIE: All Cat's Eye, Steelie, and Aggie Marbles held in municipal lockers are confiscated. You are reduced to 'Halfies' (opaque mud-brown).
• PAPER FAVOURS: All 'Vandykes' (£5) and 'Prussians' (£10) in your possession are declared counterfeit "Accidents".
• MOTEL EVICTION: Your reservation at the Seedless Grapes Motel cross-section (Room 4B) is revoked. All 26 Virtue Village room keys have been re-keyed.

To inspect the structural cross-sections of the facilities from which you have been banned, extract the classified schematics package:
>> Download Blueprint Package: https://3minsto9.co.uk/SEEDLESS_GRAPES_MOTEL_BLUEPRINTS.zip

To view the 26 Tetromino village corruption profiles that now track your debt:
>> Access Virtue Village Index: https://3minsto9.co.uk/mltk-virtue-village-index

--------------------------------------------------------------------------------
[ CURRENT THING EXCHANGE // SUB-LEVEL C2 ]
--------------------------------------------------------------------------------

DAISY MERCURY (CTE Pit Boss): Listen to me, kid. When MLTK liquidates your paper, you don't go crawling to the municipal clerks. You come down to Sub-Level C2. I'll lend you ten grand in 'Titanium White' Favours, but if you miss a count on the cribbage board, I'm pegging your wrists to the cedar rail.

--------------------------------------------------------------------------------
[ LAYER B INTERCEPT // TEAM RABBIT RELAY ]
--------------------------------------------------------------------------------

MERRICK: They cleaned you out, huh? Classic Bearden move. Flick and Frank probably already divided your Marbles and stored them in their motel 'Bug-Out' fund.

JAKE_A: Grab the motel blueprints ZIP file above before Meredith's ICE software blocks the mirror. The 10-room cutaway shows where the Bearden sisters hide their off-ledger cash.

-- MLTK Asset Recovery Directorate
```

---

## Outcome 3: The Middle Finger — Game Master's Judgment (Feb 29th System Anomaly)

### Automation Metadata

- **Trigger Event**: subscriber joins the group in `MAILERLITE_WHEEL_GROUP_MIDDLE`
- **Subscriber Tag**: `FFW-Outcome-Middle`, `Feb29-Anomaly-Flagged`
- **Delay**: Instant (0 minutes)
- **Active Web Unlock**: `3minsto9.co.uk/mltk-3d-map` (Vector Wireframe Glitch)

### Email Header & Copy

- **In-World Sender**: `MLTK Quantum AI Array (Michael, Lorraine, Thomas, Kay) <sys-admin@3minsto9.co.uk>`
- **Subject Line**: `CRITICAL ERROR // Systemic Anomaly Triggered (Rule Seed #123)`
- **Preview Text**: _Ancient Laws of The Game invoked. Reality calibration failing across all sectors._

```text
================================================================================
SYSTEM DIAGNOSTIC // MLTK QUANTUM SUPERCOMPUTER ARRAY
LOCATION: SUBTERRANEAN CORE (UNDISCLOSED)
DOCUMENT REF: MLTK-GM-JUDGMENT-MIDDLE-123
================================================================================

CITIZEN IDENTIFIER: [SUBSCRIBER_EMAIL]
RISK ASSESSMENT OUTCOME: FINGER 3 (THE MIDDLE FINGER)
SEVERITY LEVEL: GAME MASTER'S JUDGMENT (SYSTEMIC REALITY RESET)

>>> ERROR 0x7F: GAME LAWS VIOLATED
>>> ANOMALY DETECTED: FEB 29TH PENDULUM SWING RE-ALIGNMENT

You have drawn FINGER 3 (THE MIDDLE FINGER) on the Wheel of Reckoning.

The MLTK Quantum Supercomputers (Michael, Lorraine, Thomas, Kay) have evaluated your playstyle and declared your actions an explicit breach of "The Game of Unknown."

[ SYSTEMIC CONSEQUENCES ]
1. REALITY WARP: Your local grid coordinates have been shifted into the wireframe vector prototype. The City of Everywhere, Town of There, and 26 Virtue Villages are rendering in 16-bit retro-graphics.
2. D.O.L.B.Y. BACKUP INTERVENTION: The Digital Operational Logic Backup Yardstick has been staged for a cold reboot.
3. THE REFINED LEXICON LOCK: You are temporarily barred from using basic English. All submissions to municipal terminals must adhere to six-syllable corporate Latinate prose.

Observe the glitched wireframe topology of the island:
>> MLTK 3D Vector Map Prototype: https://3minsto9.co.uk/mltk-3d-map

--------------------------------------------------------------------------------
[ UKN LIVE FEED // STUDIO 4B ]
--------------------------------------------------------------------------------

KENNETH STANHOPE: Good evening, unfortunate soul. Drawing the Middle Finger is a profoundly embarrassing display of ludological incompetence. You have managed to offend not merely the municipal authorities, but the cold quantum logic of MLTK itself.

ROXANNE SHELLEY: (Slamming turnip on desk) SHUT UP, WORDSWORTH! IF REALITY IS RESETTING, I'M TAKING MY TURNIP AND HEADING TO THE DON'T ASK THEATRE!

--------------------------------------------------------------------------------
[ LAYER B INTERCEPT // TEAM RABBIT ]
--------------------------------------------------------------------------------

BEATRIX CANDELA: (Panicked, shouting at the UKN feed) Kenneth, stop grandstanding! The system is executing a Feb 29th Pendulum Swing recalibration! My 'Space' card is glitching!

OLLIE RADIAN: Hey daddy-o, if your screen is flickering green, you're picking up Four Corners Radio on 104.9 FM! Spin your Code Wheel to align the frequencies!

-- MLTK Core Logic Subroutine (D.O.L.B.Y. Backup Pending)
```

---

## Outcome 4: The Index Finger — Mr. Snail's Guarantee (Slow-Burn Containment)

### Automation Metadata

- **Trigger Event**: subscriber joins the group in `MAILERLITE_WHEEL_GROUP_INDEX`
- **Subscriber Tag**: `FFW-Outcome-Index`, `Snail-Contract-Active`
- **Delay**: Instant (0 minutes)
- **Active Web Unlock**: `3minsto9.co.uk/ollies-radio-scanner` (104.9 FM Pirate Frequency)

### Email Header & Copy

- **In-World Sender**: `Snail Courier & Audit Services <do-not-reply@3minsto9.co.uk>`
- **Subject Line**: `[DISPATCH CONFIRMED] Mr. Snail Has Accepted Your File // Estimated Arrival: Inevitable`
- **Preview Text**: _The telepathic assassin has been dispatched. Pace: 0.003 mph. Outcome: Certain._

```text
================================================================================
DISPATCH NOTICE // SNAIL COURIER & AUDIT SERVICES
CONTRACT GUARANTOR: MR. SNAIL
DOCUMENT REF: UKN-SNAIL-GUARANTEE-INDEX-004
================================================================================

CITIZEN IDENTIFIER: [SUBSCRIBER_EMAIL]
RISK ASSESSMENT OUTCOME: FINGER 4 (THE INDEX FINGER)
SEVERITY LEVEL: MR. SNAIL'S GUARANTEE (SLOW-BURN TERMINATION)

NOTICE OF ENGAGEMENT:

Your spin on the Wheel of Reckoning landed on FINGER 4 (THE INDEX FINGER).

Pursuant to Article III.3.d of the Five-Finger Fillet Accord, the pre-arranged enforcement contract with the entity known as **MR. SNAIL** has been automatically activated.

[ TRACKING PARAMETERS ]
• TARGET PROFILE: [SUBSCRIBER_EMAIL]
• ASSASSIN VELOCITY: 0.003 Miles Per Hour
• TELEPATHIC RANGE: Unrestricted (Island-Wide)
• COLLATERAL CLAUSE: If primary target vacates the island, associates and contacts are designated as secondary targets.
• ESTIMATED TIME TO CONVERGENCE: Unknown, but mathematically inevitable.

Mr. Snail does not run. Mr. Snail does not sleep. He leaves a faint, silver trail of acoustic disturbance that can be heard on specific radio frequencies.

Track the approaching acoustic signal on Ollie's Radio Scanner (104.9 FM):
>> https://3minsto9.co.uk/ollies-radio-scanner

--------------------------------------------------------------------------------
[ LAYER B INTERCEPT // AVERY'S SURVIVAL PROTOCOL ]
--------------------------------------------------------------------------------

AVERY HECTARE: (Small, Monospace Terminal)
Observation. You have been targeted by Mr. Snail.
Do not panic. Panic increases heart rate, making your telepathic signature easier to trace.
Follow three rules:
1. Do not remain in Room 4B of the Seedless Grapes Motel for more than 48 hours.
2. Carry a bag of crushed eggshells or sea salt to disrupt his locomotion.
3. Keep *The Usher's Unhelpful Handbook* close. The 3-disc "Apparatus" Code Wheel contains a frequency dampener on Wheel 3 (Inner Sanctum).

JAKE_A: We're keeping a pirate radio uplink open for you. If you hear a low, rhythmic hum on 104.9 FM... move.

-- Snail Courier & Audit Services (A Subsidiary of MLTK Data Operations)
```

---

## Outcome 5: The Thumb Finger — The Purge Protocol (72-Hour Revocation of State Protection)

### Automation Metadata

- **Trigger Event**: subscriber joins the group in `MAILERLITE_WHEEL_GROUP_THUMB`
- **Subscriber Tag**: `FFW-Outcome-Thumb`, `Purge-Protocol-Active`
- **Delay**: Instant (0 minutes)
- **Active Web Unlock**: `3minsto9.co.uk/system-override` (Team Rabbit Safe House Uplink); pre-orders via `/secure-data-drop-page`

### Email Header & Copy

- **In-World Sender**: `UnKnNet Emergency Broadcast Network <red-alert@3minsto9.co.uk>`
- **Subject Line**: `🚨 [RED ALERT] The Purge Protocol Is Active // 72-Hour Window Engaged`
- **Preview Text**: _State protection suspended for 72 hours. The populace has been notified._

```text
================================================================================
UNKNNET EMERGENCY BROADCAST // RED ALERT LEVEL 5
THE UNKNOWN KNOWN NETWORK • ALL VIRTUE VILLAGES
DOCUMENT REF: UKN-PURGE-PROTOCOL-THUMB-005
================================================================================

CITIZEN IDENTIFIER: [SUBSCRIBER_EMAIL]
RISK ASSESSMENT OUTCOME: FINGER 5 (THE THUMB)
SEVERITY LEVEL: THE PURGE PROTOCOL (72-HOUR REVOCATION OF STATE PROTECTION)

*** CITIZENS OF UNKNOWN, THIS IS AN EMERGENCY BROADCAST ***

The Wheel of Reckoning has stopped on FINGER 5 (THE THUMB).

The Five-Finger Fillet Accord (UKN-ACCORD-TRV-48-FINAL) has decreed a **72-HOUR PURGE PERIOD** against the breaching party.

[ PURGE RULES & STIPULATIONS ]
1. PROTECTION REVOKED: All municipal protections for the breaching party are void for 72 hours.
2. CITIZEN CLEARANCE: Residents, brawlers in the Town of There, enforcers in the Virtue Villages, and traders at the Current Thing Exchange may pursue the breaching party by ludological means only: games, wagers, and paperwork.
3. NO WEAKNESS ALLOWED: Surrender is forbidden under MFW Match Rules. Surrendering in the Refined Lexicon results in immediate "Spite Splash" penalties.
4. DURATION: 72 Hours from receipt of this broadcast.

[ SURVIVAL ACTIONS REQUIRED ]
• EVACUATE THE CITY OF EVERYWHERE IMMEDIATELY.
• SEEK SHELTER IN THE ST. FRANKLY O'SCARY CHURCH BASEMENT (TEAM RABBIT SAFE HOUSE).
• PRE-ORDER THE USHER'S UNHELPFUL HANDBOOK & PHYSICAL CODE WHEEL HARDWARE TO ACCESS D.A.T. TRAPDOOR EXIT ROUTES.

Access the Team Rabbit Emergency Uplink & Safe House Coordinates:
>> https://3minsto9.co.uk/system-override

Fund the Resistance & Pre-Order The Usher's Unhelpful Handbook:
>> https://3minsto9.co.uk/secure-data-drop-page

--------------------------------------------------------------------------------
[ LAYER B INTERCEPT // TEAM RABBIT FULL MOBILIZATION ]
--------------------------------------------------------------------------------

JAKE_A: RED ALERT! They spun the Thumb! Every Viper, Hawk, and bored municipal clerk in the 26 Virtue Villages is coming for you!

MERRICK: GET TO THE CHURCH NOW, POSER! The Twins and I are barricading the doors with wrestling turnbuckles and heavy sound gear!

RHONDA & WANDA: (Dropping from ceiling) WE'VE GOT THE SCAFFOLDING READY! BRING YOUR STEELIE MARBLES!

OLLIE: Don't forget your Code Wheel, daddy-o! If you get cornered in the Don't Ask Theatre, aligning 'Row Fifteen' with 'Your Left' triggers the emergency exit to the Mini Rail tracks!

--------------------------------------------------------------------------------
[ UKN LIVE FEED // ON AIR ]
--------------------------------------------------------------------------------

KENNETH STANHOPE: Godspeed, unfortunate citizen. The truth is not what occurs, but what survives the 11 o'clock edit.

-- UnKnNet Emergency Transmission System
================================================================================
```

---

## Summary Matrix: Outcome Email Trigger & Flow

| Outcome / Finger     | Trigger Tag          | Primary Web Unlock                            | Narrative Focus / Key Lore                                                  | Call to Action (CTA)                            |
| :------------------- | :------------------- | :-------------------------------------------- | :-------------------------------------------------------------------------- | :---------------------------------------------- |
| **Finger 1: Pinky**  | `FFW-Outcome-Pinky`  | `/mltk-surveillance-dashboard`                | Public shaming, Bone card demoted to Clubs, Dvorak cipher.                  | Inspect Mark of Shame on Surveillance Dashboard |
| **Finger 2: Ring**   | `FFW-Outcome-Ring`   | `SEEDLESS_GRAPES_MOTEL_BLUEPRINTS.zip`        | Asset liquidation, Bearden Bug-Out fund, motel room bans.                   | Download Motel Blueprints ZIP                   |
| **Finger 3: Middle** | `FFW-Outcome-Middle` | `/mltk-3d-map`                                | Feb 29th system anomaly, D.O.L.B.Y. cold reboot, retro vector map.          | View Wireframe Map & Reset Reality              |
| **Finger 4: Index**  | `FFW-Outcome-Index`  | `/ollies-radio-scanner`                       | Mr. Snail dispatched, 0.003 mph telepathic tracking, 104.9 FM.              | Track Acoustic Signal on Pirate Radio           |
| **Finger 5: Thumb**  | `FFW-Outcome-Thumb`  | `/system-override` & `/secure-data-drop-page` | 72-Hour Purge Protocol, Team Rabbit Safe House, Usher's Handbook pre-order. | Access Safe House Uplink & Pre-Order Handbook   |

---
