# Store Compliance Runbook

This repo treats Apple App Store privacy labels and Google Play Data safety as release-blocking product metadata. The source of truth is `docs/store-compliance-manifest.json`, with user-facing disclosures in `public/store-data-disclosures.html` and `public/privacy-policy.html`.

## Required Release Check

Run this before every production or store submission:

```bash
npm run compliance:check
```

`npm run build` also runs the same check through `prebuild`, so disclosure drift blocks production builds.

## What Must Be Reviewed

- New, removed, or version-changed runtime dependencies in `package.json`.
- New or removed Supabase tables in `supabase/migrations`.
- Privacy-sensitive code signals such as analytics, diagnostics, Google/YouTube/Drive, push notifications, offline queues, media uploads, calls, story audiences, communities, channels, broadcast lists, pinned chats, starred messages, and message search.
- Public wording in the privacy policy and store data disclosure page.

## Store Console Mapping

Apple privacy labels should currently include:

- Contact Info
- User Content
- Identifiers
- Usage Data
- Diagnostics
- Location only for user-shared location message content

Google Play Data safety should currently include:

- Personal info
- Messages and other user-generated content
- Photos and videos, audio, files and docs
- App activity
- App info and performance diagnostics
- Device or other IDs
- Location only for user-shared location message content

Do not mark advertising tracking unless a future SDK or integration starts tracking users across other companies' apps or websites for advertising, measurement, or data broker purposes.

## Update Steps

1. Inspect the code and SDK change.
2. Update `docs/store-compliance-manifest.json` with dependency, table, or signal changes.
3. Update `public/store-data-disclosures.html` and `public/privacy-policy.html`.
4. Refresh the `lastReviewed` date in the manifest and public disclosure page.
5. Run `npm run compliance:check`, `npm run lint`, and `npm run build`.
