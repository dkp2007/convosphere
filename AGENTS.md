This project uses Supabase as its backend and Socket.IO for realtime invalidation/live events.

When working on backend code:
- Put database changes in `supabase/migrations`.
- Put Supabase Edge Function logic in `supabase/functions`.
- Keep the Socket.IO bridge in `server/socket.js`.
- Keep frontend backend calls routed through `src/lib/supabaseBackend.tsx` and `src/lib/supabaseApi.ts`.
