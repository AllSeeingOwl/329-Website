# Email copy

The copy here is what is built in MailerLite. Change it here first, then in MailerLite.
`__tests__/emailCopyLinks.test.ts` checks every 3minsto9.co.uk link in this folder.

## MailerLite setup (built 2026-12-14, all automations created switched off)

All emails send from the verified address `jake@3minsto9.co.uk` (the only verified sender on the
authenticated `3minsto9.co.uk` domain), using the in-world sender as the display name. Replies go
to the same address. `[SUBSCRIBER_EMAIL]` is the MailerLite merge tag `{$email}`.

### Styling

Each email body is custom HTML (not MailerLite's block builder), styled to the ARG's two layers:

- **Layer A (MLTK / UnKnNet / D.A.T.):** black panel, green `Courier New` terminal text
  (`#33ff66`, labels `#1f9e4a`, border `#00b33c`), square outlined `>> BUTTON` links.
- **Layer B (Team Rabbit):** intercept blocks on `#14000a` with a dashed `#ff2a6d` top border and
  pink text; Week 2 (Merrick's broadcast) is Layer B throughout.
- Each has a hidden preheader `<div>` matching the preview text (MailerLite can't set the
  preheader field on custom-HTML emails), and a plain-text version written in-world
  (MailerLite caps it at 1000 characters, so it is a condensed cut ending in `{$unsubscribe}`).
- **Fate colours:** each outcome email's header uses its finger's colour (Pinky cyan `#33ccff`,
  Ring violet `#b07cff`, Middle white `#f2f2f2`, Index orange `#ff8a00`, Thumb amber `#ffd23f`),
  matching the wheel on `/mltk-five-finger-wheel`. Week 4's finger list uses the same colours.
- **Red means Team Rabbit.** Only Team Rabbit members speak in a red intercept block. Outsiders
  (Kenneth, Roxanne, Daisy, …) get a grey `#101010` block with a dotted border, labelled
  `UKN LIVE FEED` or similar.
- The footer uses the studio's PO Box postal address (the same one MailerLite holds for the
  account), never a home address.
- Emoji appear only in the Thumb subject line. The footer keeps the legally required sender
  address and unsubscribe link, in small grey sans-serif.

To edit an email body, change the HTML in MailerLite's HTML editor (or via the API) rather than
switching it back to the drag-and-drop builder, which would discard the styling.

An email that has an HTML body can't have its subject changed through the API; to change one,
rebuild that automation (as was done for Thumb on 2026-12-14).

| Group (trigger)                                            | Automation                                                                                | Render env var                  |
| ---------------------------------------------------------- | ----------------------------------------------------------------------------------------- | ------------------------------- |
| Phase 2 - Wheel Outcome: Pinky (`206865820248180612`)      | Phase 2 - Wheel Outcome: Pinky (Public Ledger)                                            | `MAILERLITE_WHEEL_GROUP_PINKY`  |
| Phase 2 - Wheel Outcome: Ring (`206865820824896878`)       | Phase 2 - Wheel Outcome: Ring (Collateral Catastrophe)                                    | `MAILERLITE_WHEEL_GROUP_RING`   |
| Phase 2 - Wheel Outcome: Middle (`206865821433071613`)     | Phase 2 - Wheel Outcome: Middle (Game Master's Judgment)                                  | `MAILERLITE_WHEEL_GROUP_MIDDLE` |
| Phase 2 - Wheel Outcome: Index (`206865821978330681`)      | Phase 2 - Wheel Outcome: Index (Mr. Snail's Guarantee)                                    | `MAILERLITE_WHEEL_GROUP_INDEX`  |
| Phase 2 - Wheel Outcome: Thumb (`206865822493181545`)      | Phase 2 - Wheel Outcome: Thumb (Purge Protocol), automation `206869434440091428`          | `MAILERLITE_WHEEL_GROUP_THUMB`  |
| Phase 2 - Usher's Handbook Sequence (`206865823105550334`) | Phase 2 - Usher's Handbook Sequence (4 weeks): Week 1 at once, then 7 days between emails | —                               |

The 4-week sequence starts when a subscriber joins its group. The original trigger ("7 days after
`/nova-parent-directory`") isn't tracked by the site, so at Phase 2 launch add the Phase 1
subscribers to that group, and point `MAILERLITE_GROUP_ID` at it if new sign-ups should get it too.
