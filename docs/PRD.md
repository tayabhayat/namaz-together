# Product requirements
## Goals
Make five daily prayers easy to record, review and voluntarily share with registered friends and family. Encourage consistency without ranking worship. Self-reported activity is not evidence of religious merit.
## Scope
Phase 1 accounts, onboarding, dashboard, history, privacy, community. Phase 2 analytics, circles, reactions, prayer times. Phase 3 challenges, private Qaza, reminders, moderation and operational hardening. All phases form the complete product; release incrementally.
## User journeys
New member registers, verifies email, selects timezone/city and prayer method, chooses sharing (off by default), then logs a prayer. Returning member edits past records, views own history and sees consenting members. Circle owner invites members; invitee accepts and chooses circle sharing. Member revokes sharing, blocks another member or deletes account.
## Roles
Guest: landing/auth only. Member: own records and authorized summaries. Circle owner: membership administration only. Admin: moderation and aggregate operations, not private worship logs.
## Acceptance
Five prayers per local date; edits persist across sessions; unknown is not missed; no future prayer completion; private data inaccessible across accounts; responsive at 320px through desktop; keyboard accessible; no ads or subscriptions.
## Non-goals
Native apps, PWA installation, public internet profiles, public leaderboards, direct messaging, precise location collection, monetization.
## Success measures
Aggregate active members, successful log saves, retention and error rates; no third-party tracking by default. No religious performance targets imposed on individuals.
