import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
const sql0002 = fs.readFileSync(path.join(root, 'supabase/migrations/0002_questions_levels_campaigns.sql'), 'utf8');
const sql0007 = fs.readFileSync(path.join(root, 'supabase/migrations/0007_persian_studio_extensions.sql'), 'utf8');
const constants = fs.readFileSync(path.join(root, 'src/features/studio/studioConstants.ts'), 'utf8');
const api = fs.readFileSync(path.join(root, 'src/features/studio/studioApi.ts'), 'utf8');
const studioPage = fs.readFileSync(path.join(root, 'src/pages/StudioPage.tsx'), 'utf8');
const appTsx = fs.readFileSync(path.join(root, 'src/App.tsx'), 'utf8');

let pass = 0;
function check(name, fn) {
  fn();
  pass++;
  console.log(`PASS: ${name}`);
}

check('Migration 0007 adds the 4 new question types and rejected status', () => {
  assert.ok(sql0007.includes('match_player_club'), 'missing match_player_club');
  assert.ok(sql0007.includes('match_player_position'), 'missing match_player_position');
  assert.ok(sql0007.includes('odd_one_out'), 'missing odd_one_out');
  assert.ok(sql0007.includes('find_mistake'), 'missing find_mistake');
  assert.ok(sql0007.includes("'rejected'"), 'missing rejected status');
  assert.ok(sql0002.includes('CREATE TYPE public.question_type'), 'missing base enum in 0002');
});

check('Migration 0007 adds audio/silhouette/blurred media categories and 10MB limit', () => {
  assert.ok(sql0007.includes("'audio'"), 'missing audio category');
  assert.ok(sql0007.includes("'silhouette'"), 'missing silhouette category');
  assert.ok(sql0007.includes("'blurred'"), 'missing blurred category');
  assert.ok(sql0007.includes('10485760') || sql0007.includes('10 * 1024 * 1024'), 'missing 10MB cap');
  assert.ok(sql0007.includes('folder_name'), 'missing folder_name');
});

check('Migration 0007 creates studio_settings, blocks self-approval/self-publish, and adds duplicate_level_quiz', () => {
  assert.ok(sql0007.includes('CREATE TABLE IF NOT EXISTS public.studio_settings'), 'missing studio_settings table');
  assert.ok(sql0007.includes('CREATE OR REPLACE FUNCTION public.transition_content_status'), 'missing tightened transition_content_status');
  assert.ok(sql0007.includes('CREATE OR REPLACE FUNCTION public.duplicate_level_quiz'), 'missing duplicate_level_quiz RPC');
  assert.ok(/self|created_by\s*=\s*auth\.uid\(\)/i.test(sql0007), 'missing self-approval guard');
});

check('studioConstants.ts defines all 13 Persian dashboard sections', () => {
  const requiredSections = [
    'داشبورد اصلی',
    'ساخت کوییز جدید',
    'مدیریت کوییزها',
    'بانک سؤالات',
    'مدیریت تصاویر و فایل‌ها',
    'مسابقات و کمپین‌ها',
    'پیش‌نویس‌ها',
    'در انتظار تأیید',
    'تأییدشده‌ها',
    'منتشرشده‌ها',
    'آمار و گزارش‌ها',
    'مدیریت ادیتورها',
    'تنظیمات',
  ];
  for (const label of requiredSections) {
    assert.ok(constants.includes(label), `Missing Persian section: ${label}`);
  }
});

check('studioConstants.ts defines 18 distinct question types', () => {
  const blockMatch = constants.match(/QUESTION_TYPES_18[\s\S]*?\];/);
  assert.ok(blockMatch, 'QUESTION_TYPES_18 array not found');
  const ids = [...blockMatch[0].matchAll(/id:\s*'([^']+)'/g)].map((m) => m[1]);
  assert.equal(new Set(ids).size, 18, `Expected 18 unique question types, got ${new Set(ids).size}`);
});

check('Zero localStorage usage in Studio API and Persian StudioPage', () => {
  assert.ok(!/localStorage\s*\./.test(api), 'studioApi.ts must not call localStorage');
  assert.ok(!/localStorage\s*\./.test(studioPage), 'StudioPage.tsx must not call localStorage');
});

check('StudioPage uses RTL Persian layout and connects to Supabase studioApi', () => {
  assert.ok(studioPage.includes('dir="rtl"'), 'StudioPage missing dir="rtl"');
  assert.ok(studioPage.includes('lang="fa"'), 'StudioPage missing lang="fa"');
  assert.ok(studioPage.includes("from '@/features/studio/studioApi'"), 'StudioPage missing studioApi import');
});

check('App.tsx mounts StudioPage inside RequireStaff on /studio route', () => {
  assert.ok(appTsx.includes("import { StudioPage } from '@/pages/StudioPage'"), 'App.tsx missing StudioPage import');
  assert.ok(appTsx.includes('<StudioPage />'), 'App.tsx does not render <StudioPage />');
  assert.ok(appTsx.includes('<RequireStaff>'), 'App.tsx missing <RequireStaff> guard');
});

console.log(`\nPersian Studio Test Result: ${pass}/8 passed.`);
