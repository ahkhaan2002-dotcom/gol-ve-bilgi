# GOL VE BILGI — Official Football Quiz & Video Challenge Platform

Production architecture for **GOL VE BILGI** combining:
- **Public Levels** (permanent categorized football quiz progression with XP, levels, achievements)
- **YouTube Video Challenges** (`/play/video-xxx` dedicated campaigns with isolated leaderboards & funnel analytics)
- **GOL VE BILGI STUDIO** (`/studio` RBAC workspace for Owner, Reviewer, and Editor)
- **Complete VIP Membership System** (configurable plans, promo discounts, server-verified Iranian/international payment gateways, zero pay-to-win advantage)

---

## 1. Local Setup
```bash
npm install
cp .env.example .env.local
# Fill VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in .env.local
npm run dev
```

## 2. Supabase Database & Edge Functions Setup
1. Create a project at [supabase.com](https://supabase.com).
2. Link and push all 4 migrations in order:
   ```bash
   npx supabase login
   npx supabase link --project-ref YOUR_PROJECT_REF
   npx supabase db push
   ```
3. (Optional) Apply starter seed (VIP plan templates, starter achievements, legal page stubs):
   ```bash
   psql "$DATABASE_URL" -f supabase/seed/seed.sql
   ```
4. Configure **server-side secrets** (NEVER put these in `.env.local` with `VITE_`):
   ```bash
   npx supabase secrets set \
     PAYMENT_DEFAULT_PROVIDER=zarinpal \
     ZARINPAL_MERCHANT_ID=YOUR_MERCHANT_ID \
     ZARINPAL_SANDBOX=true \
     ZARINPAL_CALLBACK_URL=https://your-domain.com/vip/payment-callback
   ```
5. Deploy Edge Functions:
   ```bash
   npx supabase functions deploy vip-create-checkout
   npx supabase functions deploy vip-verify-payment
   ```
6. Promote your first user to `owner` (run once in Supabase SQL Editor):
   ```sql
   INSERT INTO public.user_roles (user_id, role)
   VALUES ('YOUR-USER-UUID', 'owner')
   ON CONFLICT DO NOTHING;
   ```

## 3. Vercel Deployment
1. Push repository to GitHub/GitLab.
2. Import in [vercel.com](https://vercel.com) (Framework preset: **Vite**).
3. Add Environment Variables in Vercel Project Settings:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
   - `VITE_APP_URL`
   - `VITE_DEFAULT_LOCALE=tr`
4. Deploy. Configure SPA fallback (`/* -> /index.html`) if using custom routing rules.

## 4. Verification Tests
```bash
npm run test:phase1
```
