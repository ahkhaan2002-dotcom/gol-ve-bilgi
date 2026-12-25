import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
const results = [];

function test(name, fn) {
  try {
    fn();
    results.push({ name, passed: true });
    console.log(`PASS: ${name}`);
  } catch (err) {
    results.push({ name, passed: false, error: err.message });
    console.error(`FAIL: ${name} -> ${err.message}`);
  }
}

test('Required Phase 1 project files exist', () => {
  const required = [
    'package.json',
    'tsconfig.json',
    'vite.config.ts',
    'tailwind.config.ts',
    '.env.example',
    'README.md',
    'supabase/migrations/0001_core_users_rbac_i18n.sql',
    'supabase/migrations/0002_questions_levels_campaigns.sql',
    'supabase/migrations/0003_game_engine_gamification_leaderboards.sql',
    'supabase/migrations/0004_vip_monetization_payments.sql',
    'supabase/functions/_shared/payment-providers.ts',
    'supabase/functions/vip-create-checkout/index.ts',
    'supabase/functions/vip-verify-payment/index.ts',
    'src/lib/supabase.ts',
    'src/i18n/I18nContext.tsx',
    'src/i18n/translations/tr.ts',
    'src/i18n/translations/en.ts',
    'src/features/auth/AuthContext.tsx',
    'src/features/auth/RouteGuards.tsx',
  ];
  for (const rel of required) {
    assert.ok(fs.existsSync(path.join(root, rel)), `Missing file: ${rel}`);
  }
});

test('All 14 required question types exist in SQL schema', () => {
  const sql = fs.readFileSync(path.join(root, 'supabase/migrations/0002_questions_levels_campaigns.sql'), 'utf8');
  const types = [
    'text', 'image', 'player_id', 'club_logo', 'national_flag', 'silhouette',
    'blurred_image', 'guess_player', 'guess_club', 'guess_country',
    'career_path', 'multiple_clues', 'true_false', 'custom',
  ];
  for (const t of types) {
    assert.ok(sql.includes(`'${t}'`), `Missing question_type: ${t}`);
  }
});

test('Security: question_answer_keys is restricted to staff only (never players)', () => {
  const sql = fs.readFileSync(path.join(root, 'supabase/migrations/0002_questions_levels_campaigns.sql'), 'utf8');
  assert.ok(sql.includes('ALTER TABLE public.question_answer_keys ENABLE ROW LEVEL SECURITY;'));
  assert.ok(sql.includes('CREATE POLICY "answer_keys_staff_only" ON public.question_answer_keys'));
  assert.ok(!sql.includes('ON public.question_answer_keys FOR SELECT USING (TRUE)'));
});

test('Security: VIP subscriptions & payments have RLS and zero client write policies', () => {
  const sql = fs.readFileSync(path.join(root, 'supabase/migrations/0004_vip_monetization_payments.sql'), 'utf8');
  assert.ok(sql.includes('ALTER TABLE public.user_subscriptions ENABLE ROW LEVEL SECURITY;'));
  assert.ok(sql.includes('ALTER TABLE public.payment_transactions ENABLE ROW LEVEL SECURITY;'));
  assert.ok(!sql.match(/CREATE POLICY .* ON public\.user_subscriptions\s+FOR (INSERT|UPDATE|DELETE|ALL)/i));
  assert.ok(!sql.match(/CREATE POLICY .* ON public\.payment_transactions\s+FOR (INSERT|UPDATE|DELETE|ALL)/i));
});

test('Security: No SUPABASE_SERVICE_ROLE_KEY or payment secrets referenced in frontend src/', () => {
  const walk = (dir) =>
    fs.readdirSync(dir, { withFileTypes: true }).flatMap((d) =>
      d.isDirectory() ? walk(path.join(dir, d.name)) : [path.join(dir, d.name)]
    );
  const files = walk(path.join(root, 'src'));
  for (const f of files) {
    const content = fs.readFileSync(f, 'utf8');
    assert.ok(!content.includes('SERVICE_ROLE_KEY'), `Service role key leaked in ${f}`);
    assert.ok(!content.includes('ZARINPAL_MERCHANT_ID'), `ZarinPal secret leaked in ${f}`);
    assert.ok(!content.includes('IDPAY_API_KEY'), `IDPay secret leaked in ${f}`);
  }
});

test('i18n: TR and EN translation files have matching top-level and nested keys', () => {
  const extractKeys = (src) => [...src.matchAll(/^\s*([a-zA-Z0-9_]+)\s*:/gm)].map((m) => m[1]);
  const trKeys = extractKeys(fs.readFileSync(path.join(root, 'src/i18n/translations/tr.ts'), 'utf8'));
  const enKeys = extractKeys(fs.readFileSync(path.join(root, 'src/i18n/translations/en.ts'), 'utf8'));
  assert.deepEqual(trKeys, enKeys, 'TR and EN translation keys diverge');
});

const failed = results.filter((r) => !r.passed);
console.log(`\nSummary: ${results.length - failed.length}/${results.length} tests passed.`);
if (failed.length > 0) process.exit(1);
