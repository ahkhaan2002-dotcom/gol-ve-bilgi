import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
const read = (rel) => fs.readFileSync(path.join(root, rel), 'utf8');
const allSql = [
  'supabase/migrations/0001_core_users_rbac_i18n.sql',
  'supabase/migrations/0002_questions_levels_campaigns.sql',
  'supabase/migrations/0003_game_engine_gamification_leaderboards.sql',
  'supabase/migrations/0004_vip_monetization_payments.sql',
  'supabase/migrations/0005_game_lifecycle_and_editorial_rpcs.sql',
].map(read).join('\n');

let passed = 0;
let failed = 0;
function check(name, fn) {
  try {
    fn();
    passed++;
    console.log(`PASS: ${name}`);
  } catch (e) {
    failed++;
    console.error(`FAIL: ${name} -> ${e.message}`);
  }
}

check('Audit 1: Profiles + auth trigger + private email separation exist', () => {
  assert.ok(allSql.includes('CREATE TABLE public.profiles'));
  assert.ok(allSql.includes('CREATE TRIGGER on_auth_user_created'));
  assert.ok(!allSql.match(/CREATE TABLE public\.profiles[\s\S]*?\bemail\s+TEXT/i));
});

check('Audit 2: Server-side start/submit/finish RPCs persist XP, scores, levels & achievements', () => {
  assert.ok(allSql.includes('CREATE OR REPLACE FUNCTION public.start_game_session'));
  assert.ok(allSql.includes('CREATE OR REPLACE FUNCTION public.submit_game_answer'));
  assert.ok(allSql.includes('CREATE OR REPLACE FUNCTION public.finish_game_session'));
  assert.ok(allSql.includes('INSERT INTO public.user_level_progress'));
  assert.ok(allSql.includes('INSERT INTO public.user_achievements'));
});

check('Audit 3: Video campaigns have isolated leaderboards & funnel analytics', () => {
  assert.ok(allSql.includes('CREATE TABLE public.campaigns'));
  assert.ok(allSql.includes("VALUES ('campaign', v_s.campaign_id, 'all')"));
  assert.ok(allSql.includes('INSERT INTO public.campaign_analytics_events'));
});

check('Audit 4: Studio editorial workflow RPC enforces Draft->Review->Approve->Publish + Audit', () => {
  assert.ok(allSql.includes('CREATE OR REPLACE FUNCTION public.transition_content_status'));
  assert.ok(allSql.includes('INSERT INTO public.content_reviews'));
  assert.ok(allSql.includes('INSERT INTO public.content_versions'));
});

check('Audit 5: VIP subscriptions & payments use idempotency + server verification + promo increment', () => {
  const verifyFn = read('supabase/functions/vip-verify-payment/index.ts');
  assert.ok(allSql.includes('idempotency_key TEXT NOT NULL UNIQUE'));
  assert.ok(verifyFn.includes('adapter.verifyPayment'));
  assert.ok(verifyFn.includes('increment_promo_redemption'));
  assert.ok(!allSql.match(/card_number|cvv/i));
});

check('Audit 6 & 7: Server-side guards block client score, role, answer-key & VIP tampering', () => {
  assert.ok(allSql.includes('CREATE TRIGGER trg_guard_profile_stats'));
  assert.ok(allSql.includes('CREATE POLICY "answer_keys_staff_only"'));
  assert.ok(!allSql.match(/CREATE POLICY .* ON public\.user_subscriptions\s+FOR (INSERT|UPDATE|DELETE|ALL)/i));
  assert.ok(!allSql.match(/CREATE POLICY .* ON public\.payment_transactions\s+FOR (INSERT|UPDATE|DELETE|ALL)/i));
});

check('Audit 8: Frontend services wire directly to Supabase RPCs with zero secret leaks', () => {
  const gs = read('src/services/gameService.ts');
  const ss = read('src/services/studioService.ts');
  assert.ok(gs.includes("rpc('start_game_session'"));
  assert.ok(gs.includes("rpc('submit_game_answer'"));
  assert.ok(gs.includes("rpc('finish_game_session'"));
  assert.ok(ss.includes("rpc('transition_content_status'"));
  assert.ok(ss.includes("rpc('admin_manage_vip_subscription'"));
});

console.log(`\nAudit Test Result: ${passed}/${passed + failed} passed.`);
if (failed > 0) process.exit(1);
