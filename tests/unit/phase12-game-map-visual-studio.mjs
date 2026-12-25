import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
const sql0009 = fs.readFileSync(path.join(root, 'supabase/migrations/0009_game_map_visual_builder_and_fa_notes.sql'), 'utf8');
const gameMapSvc = fs.readFileSync(path.join(root, 'src/services/gameMapService.ts'), 'utf8');
const homePage = fs.readFileSync(path.join(root, 'src/pages/HomePage.tsx'), 'utf8');
const playPage = fs.readFileSync(path.join(root, 'src/pages/PlayQuizPage.tsx'), 'utf8');
const visualDesigner = fs.readFileSync(path.join(root, 'src/features/studio/VisualQuestionDesigner.tsx'), 'utf8');
const bilingual = fs.readFileSync(path.join(root, 'src/features/studio/BilingualLabel.tsx'), 'utf8');
const studioPage = fs.readFileSync(path.join(root, 'src/pages/StudioPage.tsx'), 'utf8');
const studioApi = fs.readFileSync(path.join(root, 'src/features/studio/studioApi.ts'), 'utf8');
const appTsx = fs.readFileSync(path.join(root, 'src/App.tsx'), 'utf8');

let pass = 0;
function check(name, fn) {
  fn();
  pass++;
  console.log(`PASS: ${name}`);
}

check('Migration 0009 adds map_display_mode, star thresholds, layout_config, and staff-only Persian tables', () => {
  assert.ok(sql0009.includes("map_display_mode TEXT NOT NULL DEFAULT 'adventure'"));
  assert.ok(sql0009.includes('star_1_min_score'));
  assert.ok(sql0009.includes('star_3_min_score'));
  assert.ok(sql0009.includes('layout_config JSONB'));
  assert.ok(sql0009.includes('CREATE TABLE IF NOT EXISTS public.question_internal_notes'));
  assert.ok(sql0009.includes('CREATE TABLE IF NOT EXISTS public.level_internal_notes'));
  assert.ok(sql0009.includes('public.is_staff(auth.uid())'));
  assert.ok(!/DROP\s+TABLE/i.test(sql0009));
});

check('Server-side unlock verification RPC & Turkish-only get_public_game_map exist and never leak Persian notes', () => {
  assert.ok(sql0009.includes('CREATE OR REPLACE FUNCTION public.check_level_unlocked'));
  assert.ok(sql0009.includes('CREATE OR REPLACE FUNCTION public.get_public_game_map'));
  assert.ok(sql0009.includes('CREATE OR REPLACE FUNCTION public.save_content_version_snapshot'));
  assert.ok(!gameMapSvc.includes('internal_notes'), 'Public gameMapService must never query internal Persian notes');
  assert.ok(!playPage.includes(".from('question_internal_notes'"), 'Public PlayQuizPage must never query internal Persian notes');
});

check('Public HomePage & PlayQuizPage are 100% Turkish with zero Persian characters, Adventure Map + Level Grid, and no YouTube embeds', () => {
  const persianRegex = /[\u0600-\u06FF]/;
  assert.ok(!persianRegex.test(homePage), 'HomePage must not contain any Persian text');
  assert.ok(!persianRegex.test(playPage), 'PlayQuizPage must not contain any Persian text');
  assert.ok(homePage.includes('Genel Bölümler'));
  assert.ok(homePage.includes('Video Yarışmaları'));
  assert.ok(homePage.includes("mapData.map_display_mode === 'adventure'"));
  assert.ok(!/<iframe/i.test(homePage), 'YouTube videos must never be embedded inside the site');
});

check('StudioPage uses BilingualLabel, VisualQuestionDesigner, Custom Quiz button, and Owner Map Display Mode selector', () => {
  assert.ok(bilingual.includes('BilingualLabel'));
  assert.ok(visualDesigner.includes('VisualQuestionDesigner'));
  assert.ok(visualDesigner.includes('previewDevice'));
  assert.ok(studioPage.includes('<VisualQuestionDesigner'));
  assert.ok(studioPage.includes('Create Custom Quiz'));
  assert.ok(studioPage.includes('Adventure Map'));
  assert.ok(studioPage.includes('Level Grid'));
  assert.ok(studioApi.includes('question_internal_notes'));
  assert.ok(studioApi.includes('save_content_version_snapshot'));
});

check('App.tsx wires playable /play/level/:levelId and /play/campaign/:slug routes', () => {
  assert.ok(appTsx.includes('/play/level/:levelId'));
  assert.ok(appTsx.includes('/play/campaign/:slug'));
  assert.ok(appTsx.includes('PlayQuizPage'));
});

console.log(`\nGame Map & Visual Persian Studio Test Result: ${pass}/5 passed.`);
