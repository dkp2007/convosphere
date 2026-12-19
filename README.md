# ConvoSphere

ConvoSphere is a Supabase-native social messaging workspace built with React, TypeScript, Tailwind CSS, Socket.IO, and Framer Motion.

## What's Included

- Email/password auth backed by Supabase-hosted sessions
- Realtime direct and group chats
- Friend requests and social graph management
- Story publishing with reactions and view tracking
- Profile editing and workspace settings
- Animated onboarding and responsive glassmorphism UI

## Stack

- React 18
- TypeScript
- Supabase
- Socket.IO
- Tailwind CSS
- Framer Motion
- React Router
- Lucide React

## Local Setup

1. Install dependencies:
   ```bash
   npm install
   ```
2. Ensure `.env.local` contains your Supabase deployment values:
   ```env
   VITE_SUPABASE_URL=https://your-project.supabase.co
   VITE_SUPABASE_ANON_KEY=your-public-anon-key
   VITE_SUPABASE_FUNCTIONS_URL=https://your-project.functions.supabase.co/convosphere
   VITE_SUPABASE_CAPTCHA_PROVIDER=hcaptcha
   VITE_SUPABASE_CAPTCHA_SITE_KEY=your-auth-captcha-site-key
   VITE_SOCKET_IO_URL=http://localhost:8787
   VITE_GLITCHTIP_DSN=https://public-key@your-glitchtip-domain/project-id
   VITE_GLITCHTIP_SECURITY_ENDPOINT=https://your-glitchtip-domain/api/project-id/security/
   VITE_APP_ENV=development
   VITE_APP_RELEASE=convosphere@local
   ```
3. Start the Socket.IO bridge in one terminal if needed:
   ```bash
   npm run socket
   ```
4. Start the app:
   ```bash
   npm run dev
   ```

## Build

```bash
npm run build
```

`npm run build` runs `npm run compliance:check` first. If runtime SDKs, Supabase data tables, or privacy-sensitive features change, update `docs/store-compliance-manifest.json`, `public/store-data-disclosures.html`, and `public/privacy-policy.html` before building a store release.

## Error Monitoring

ConvoSphere reports client crashes, unhandled promise rejections, security-policy violations, push setup failures, upload failures, and failed message sends to GlitchTip through the Sentry-compatible browser SDK. Keep the GlitchTip DSN and security report endpoint in environment variables, not source code.

## Store Compliance

```bash
npm run compliance:check
```

This checks Apple privacy label and Google Play Data safety alignment against the current runtime dependencies, Supabase schema tables, and privacy-sensitive code signals.

## Structure

```text
supabase/  Supabase migrations and Edge Functions
server/    Socket.IO realtime bridge
src/       Supabase-native React app
public/    Static assets
```
