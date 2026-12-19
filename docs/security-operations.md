# Security Operations Runbook

## Observability

Required runtime variables:

- `VITE_GLITCHTIP_DSN`: frontend error monitoring DSN.
- `VITE_GLITCHTIP_SECURITY_ENDPOINT`: CSP report endpoint used by Vite preview/dev headers.
- `VITE_APP_ENV`: `development`, `staging`, or `production`.
- `VITE_APP_VERSION`: release identifier shown in GlitchTip/Sentry events.
- `VITE_SENTRY_TRACES_SAMPLE_RATE`: production default should stay low, for example `0.01`.

Every production release should confirm:

- A controlled UI error is captured in GlitchTip.
- A CSP violation is visible in the Security Ops audit log.
- Production responses include an enforced `Content-Security-Policy` header from Vite/Netlify `_headers`; development may keep a report-only HMR policy with `unsafe-eval`, but production script sources must not include `unsafe-inline` or `unsafe-eval`.
- `securityAuditLogs`, `botDetections`, and `rateLimitBuckets` are being written and cleaned up by cron.
- Admin-only Security Ops is reachable only for moderator/admin users.
- `npm run compliance:check` passes so Apple privacy labels and Google Play Data safety stay aligned with SDKs, Supabase tables, and privacy-sensitive product surfaces.

## Store Compliance

Before every Apple App Store or Google Play submission:

1. Review the latest official Apple privacy and Google Play Data safety guidance.
2. Run `npm run compliance:check`.
3. If the check fails, update `docs/store-compliance-manifest.json`, `public/store-data-disclosures.html`, and `public/privacy-policy.html`.
4. Re-run `npm run compliance:check`, `npm run lint`, and `npm run build`.
5. Copy the current declarations from `public/store-data-disclosures.html` into App Store Connect and Play Console.

Any runtime SDK change, Supabase table change, analytics/diagnostics change, connected service change, or new data-bearing feature must include a disclosure review in the same release.

## Secret Rotation Drill

Rotate one secret class at a time. Record every drill in Settings -> Security ops.

1. Create the replacement secret in the provider console.
2. Add the new value to the deployment environment.
3. Deploy and confirm health checks, auth, push, media, and Google/YouTube flows.
4. Revoke the old value.
5. Record evidence with the affected secret class, deploy timestamp, verification result, and rollback decision.

High-priority secrets:

- Supabase deployment credentials and environment variables.
- Google OAuth client values.
- YouTube API values.
- Push/VAPID keys.
- GlitchTip/PostHog tokens.
- TURN/SFU credentials when call infrastructure is deployed.

## Authentication Delegation

The app uses Supabase Auth for email/password and Google sign-in, then links that identity to an app session token used by the existing messaging functions.

Supported provider environment variables:

- `SUPABASE_URL`.
- `SUPABASE_SERVICE_ROLE_KEY`.

Migration checklist:

1. Configure email/password and Google providers in the production Supabase project.
2. Keep the service-role key server-side in Supabase Edge Functions only.
3. Call `auth.signInWithExternalProvider` after Supabase sign-in to create or link the ConvoSphere profile and receive the app session token used by existing functions.
4. Turn on Supabase MFA and recovery policies before announcing delegated auth.
5. Keep legacy app session-token cleanup enabled until all active sessions have rotated through Supabase Auth.

New app sessions expire after 30 days. Existing sessions without `expiresAt` remain valid for backward compatibility until users rotate through sign-in/sign-out.

## E2EE Forward Secrecy Roadmap

New encrypted messages use a hybrid CEK envelope with a per-message ephemeral sender key. This reduces long-term sender-key exposure because the recipient unwraps the content key with the one-time public key embedded in the envelope rather than the sender's stable device public key.

This is not a complete Double Ratchet implementation yet. The next protocol migration should add per-conversation ratchet state, skipped-message key storage, root-chain advancement, and device-key change handling before claiming full forward secrecy.

## Backup And Restore Drill

Run at least monthly for production data.

1. Export the production Supabase database and storage buckets.
2. Restore into a staging deployment, never directly over production.
3. Verify user, chat, message, media metadata, moderation, audit, and settings tables.
4. Run app smoke tests against staging.
5. Record restore duration, data freshness, failed tables, and evidence URL in Security Ops.

Suggested evidence:

- Export job ID.
- Restore target deployment.
- Row/table count comparison.
- Smoke-test checklist result.

## Penetration Testing Drill

Run before major launch and after auth, media, calls, or moderation changes.

Core scope:

- Auth brute force and account enumeration.
- Session token theft/replay.
- Supabase function authorization.
- File upload malware and oversized media.
- Messaging spam, block evasion, and report abuse.
- CSP bypass, token leakage, and XSS.
- WebRTC call signaling, TURN abuse, and group-call access.
- Backup disclosure and restore permissions.

Record each test in Security Ops with status, scope, summary, evidence URL, and remediation owner. Failed drills should remain visible until the fix has shipped and a retest is recorded.
