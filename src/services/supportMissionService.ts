import { supabase } from '@/lib/supabase';

export interface FeaturedYouTubeVideo {
  id: string;
  youtube_video_id: string;
  youtube_url: string;
  thumbnail_url: string;
  title_tr: string;
  title_en: string;
  description_tr: string;
  description_en: string;
  sort_order: number;
  is_active: boolean;
}

export interface DailyMission {
  id: string;
  code: string;
  title_tr: string;
  title_en: string;
  description_tr: string;
  description_en: string;
  required_duration_sec: number;
  min_correct_answers: number;
  xp_reward: number;
  score_reward: number;
  is_active: boolean;
}

// Voluntary YouTube Support Showcase — NEVER grants rewards, XP, or points
export async function fetchFeaturedYouTubeVideos(): Promise<FeaturedYouTubeVideo[]> {
  if (!supabase) return [];
  const { data, error } = await supabase
    .from('youtube_featured_videos')
    .select('*')
    .eq('is_active', true)
    .order('sort_order', { ascending: true });
  if (error) throw new Error(error.message);
  return (data ?? []) as FeaturedYouTubeVideo[];
}

export async function fetchActiveDailyMissions(): Promise<DailyMission[]> {
  if (!supabase) return [];
  const { data, error } = await supabase
    .from('daily_missions')
    .select('*')
    .eq('is_active', true);
  if (error) throw new Error(error.message);
  return (data ?? []) as DailyMission[];
}

export async function startDailyMission(missionId: string) {
  if (!supabase) throw new Error('Supabase is not configured.');
  const { data, error } = await supabase.rpc('start_daily_mission', {
    p_mission_id: missionId,
  });
  if (error) throw new Error(error.message);
  return data;
}

export async function claimDailyMissionReward(runId: string) {
  if (!supabase) throw new Error('Supabase is not configured.');
  const { data, error } = await supabase.rpc('claim_daily_mission_reward', {
    p_run_id: runId,
  });
  if (error) throw new Error(error.message);
  return data;
}
