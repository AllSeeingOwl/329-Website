# Email copy

The copy here is what is built in MailerLite. Change it here first, then in MailerLite.
`__tests__/emailCopyLinks.test.ts` checks every 3minsto9.co.uk link in this folder.

## MailerLite setup (built 2026-12-14, all automations created switched off)

All emails send from the verified address `jake@3minsto9.co.uk` (the only verified sender on the
authenticated `3minsto9.co.uk` domain), using the in-world sender as the display name. Replies go
to the same address. `[SUBSCRIBER_EMAIL]` is the MailerLite merge tag `{$email}`.

MailerLite's block builder doesn't keep emoji in email bodies or `<br>` line breaks, so emoji
were removed from bodies (the Thumb subject line keeps its 🚨) and each line is its own paragraph.

| Group (trigger)                                            | Automation                                                                                | Render env var                  |
| ---------------------------------------------------------- | ----------------------------------------------------------------------------------------- | ------------------------------- |
| Phase 2 - Wheel Outcome: Pinky (`206865820248180612`)      | Phase 2 - Wheel Outcome: Pinky (Public Ledger)                                            | `MAILERLITE_WHEEL_GROUP_PINKY`  |
| Phase 2 - Wheel Outcome: Ring (`206865820824896878`)       | Phase 2 - Wheel Outcome: Ring (Collateral Catastrophe)                                    | `MAILERLITE_WHEEL_GROUP_RING`   |
| Phase 2 - Wheel Outcome: Middle (`206865821433071613`)     | Phase 2 - Wheel Outcome: Middle (Game Master's Judgment)                                  | `MAILERLITE_WHEEL_GROUP_MIDDLE` |
| Phase 2 - Wheel Outcome: Index (`206865821978330681`)      | Phase 2 - Wheel Outcome: Index (Mr. Snail's Guarantee)                                    | `MAILERLITE_WHEEL_GROUP_INDEX`  |
| Phase 2 - Wheel Outcome: Thumb (`206865822493181545`)      | Phase 2 - Wheel Outcome: Thumb (Purge Protocol)                                           | `MAILERLITE_WHEEL_GROUP_THUMB`  |
| Phase 2 - Usher's Handbook Sequence (`206865823105550334`) | Phase 2 - Usher's Handbook Sequence (4 weeks): Week 1 at once, then 7 days between emails | —                               |

The 4-week sequence starts when a subscriber joins its group. The original trigger ("7 days after
`/nova-parent-directory`") isn't tracked by the site, so at Phase 2 launch add the Phase 1
subscribers to that group, and point `MAILERLITE_GROUP_ID` at it if new sign-ups should get it too.
