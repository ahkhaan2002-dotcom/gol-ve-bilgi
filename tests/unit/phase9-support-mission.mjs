import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
const sql = fs.readFileSync(path.join(root, 'supabase/migrations/0006_youtube_support_daily_mission.sql'), 'utf8');
const svc = fs.readFileSync(path.join(root, 'src/services/supportMissionService.ts'), 'utf8');

let pass = 0;
function check(name, fn) { fn(); pass++; console.log(`PASS: ${name}`); }

check('YouTube featured videos table exists and is Owner-managed via RLS', () => {
  assert.ok(sql.includes('CREATE TABLE public.youtube_featured_videos'));
  assert.ok(sql.includes('CREATE POLICY "yt_videos_manage_owner"'));
});

check('Zero rewards/XP/points are linked to YouTube clicks, watches, or likes', () => {
  assert.ok(!svc.match(/award.*youtube|reward.*like|xp.*watch/i));
  assert.ok(!sql.match(/CREATE TABLE .*youtube.*reward/i));
});

check('Daily mission defaults to 240s (4 minutes) and uses server-side NOW() validation', () => {
  assert.ok(sql.includes('required_duration_sec INT NOT NULL DEFAULT 240'));
  assert.ok(sql.includes('EXTRACT(EPOCH FROM (NOW() - v_run.started_at))'));
  assert.ok(sql.includes('IF v_elapsed < v_mission.required_duration_sec THEN'));
  assert.ok(sql.includes('IF v_server_correct < v_mission.min_correct_answers THEN'));
});

check('Mission runs are strictly read-only for clients (all mutations via RPC)', () => {
  assert.ok(sql.includes('ALTER TABLE public.user_daily_mission_runs ENABLE ROW LEVEL SECURITY;'));
  assert.ok(!sql.match(/CREATE POLICY .* ON public\.user_daily_mission_runs\s+FOR (INSERT|UPDATE|DELETE|ALL)/i));
});

console.log(`\nSupport & Mission Test Result: ${pass}/4 passed.`);
