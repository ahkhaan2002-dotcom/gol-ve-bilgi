import { supabase } from '@/lib/supabase';

export type MapDisplayMode = 'adventure' | 'grid';

export interface PublicCategoryTr {
  id: string;
  slug: string;
  icon: string;
  sort_order: number;
  title_tr: string;
  description_tr: string;
}

export interface PublicLevelTr {
  id: string;
  category_id: string;
  slug: string;
  level_number: number;
  difficulty: 'easy' | 'medium' | 'hard' | 'legend';
  time_limit_sec: number;
  total_time_limit_sec: number | null;
  points_per_question: number;
  pass_min_score: number;
  star_1_min_score: number;
  star_2_min_score: number;
  star_3_min_score: number;
  prerequisite_level_id: string | null;
  min_unlock_score: number;
  allow_practice_replay: boolean;
  max_official_attempts: number | null;
  title_tr: string;
  description_tr: string;
  question_count: number;
  is_unlocked: boolean;
  is_completed: boolean;
  best_score: number;
  attempts_used: number;
  stars_earned: number;
}

export interface PublicCampaignTr {
  id: string;
  campaign_code: string;
  slug: string;
  difficulty: 'easy' | 'medium' | 'hard' | 'legend';
  time_limit_sec: number;
  points_per_question: number;
  max_official_attempts: number;
  allow_practice_replay: boolean;
  title_tr: string;
  description_tr: string;
  youtube_url: string;
  thumbnail_url: string;
  question_count: number;
  is_completed: boolean;
  best_score: number;
}

export interface PublicGameMapData {
  map_display_mode: MapDisplayMode;
  categories: PublicCategoryTr[];
  levels: PublicLevelTr[];
  campaigns: PublicCampaignTr[];
}

export interface ServerUnlockStatus {
  unlocked: boolean;
  reason?: string;
  is_completed?: boolean;
  best_score?: number;
  stars_earned?: number;
  attempts_used?: number;
  max_attempts?: number | null;
  allow_retry?: boolean;
}

/**
 * Fetches strictly Turkish public game map data from Supabase RPC.
 * Internal Persian staff notes are NEVER queried or returned here.
 */
export async function fetchPublicGameMap(): Promise<PublicGameMapData> {
  if (!supabase) {
    return { map_display_mode: 'adventure', categories: [], levels: [], campaigns: [] };
  }
  const { data, error } = await supabase.rpc('get_public_game_map');
  if (error) throw new Error(error.message);
  const raw = (data ?? {}) as Partial<PublicGameMapData>;
  return {
    map_display_mode: raw.map_display_mode === 'grid' ? 'grid' : 'adventure',
    categories: raw.categories ?? [],
    levels: raw.levels ?? [],
    campaigns: raw.campaigns ?? [],
  };
}

/** Server-side verification of whether a level is unlocked for the current player. */
export async function verifyLevelUnlockedServer(levelId: string): Promise<ServerUnlockStatus> {
  if (!supabase) return { unlocked: false, reason: 'supabase_unconfigured' };
  const { data, error } = await supabase.rpc('check_level_unlocked', { p_level_id: levelId });
  if (error) throw new Error(error.message);
  return (data ?? { unlocked: false }) as ServerUnlockStatus;
}
