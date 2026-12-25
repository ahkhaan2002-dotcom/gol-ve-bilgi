export type LocaleCode = 'tr' | 'en';
export type AppRole = 'user' | 'editor' | 'reviewer' | 'owner';
export type ContentStatus =
  | 'draft'
  | 'in_review'
  | 'changes_requested'
  | 'rejected'
  | 'approved'
  | 'published'
  | 'archived';

export type QuestionType =
  | 'text'
  | 'image'
  | 'player_id'
  | 'club_logo'
  | 'national_flag'
  | 'silhouette'
  | 'blurred_image'
  | 'guess_player'
  | 'guess_club'
  | 'guess_country'
  | 'career_path'
  | 'multiple_clues'
  | 'true_false'
  | 'custom';

export type DifficultyLevel = 'easy' | 'medium' | 'hard' | 'legend';
export type AttemptType = 'official' | 'practice';
export type SubscriptionStatus = 'pending' | 'active' | 'expired' | 'cancelled';
export type PaymentStatus = 'pending' | 'verified' | 'failed' | 'cancelled' | 'refunded';
export type PaymentProvider = 'zarinpal' | 'idpay' | 'nextpay' | 'stripe' | 'manual_admin';

export interface UserProfile {
  id: string;
  username: string;
  display_name: string;
  avatar_url: string | null;
  bio: string;
  xp: number;
  user_level: number;
  total_score: number;
  total_games: number;
  total_correct: number;
  total_wrong: number;
  completed_levels_count: number;
  current_streak: number;
  best_streak: number;
  best_score: number;
  last_active_at: string | null;
  created_at: string;
}

export interface VipPlan {
  id: string;
  code: string;
  duration_months: 1 | 3 | 6 | 12;
  duration_days: number;
  name_tr: string;
  name_en: string;
  description_tr: string;
  description_en: string;
  price_amount: number;
  currency: 'IRR' | 'IRT' | 'TRY' | 'USD' | 'EUR';
  badge_label_tr: string;
  badge_label_en: string;
  is_featured: boolean;
  is_active: boolean;
  sort_order: number;
}

export interface UserSubscription {
  id: string;
  user_id: string;
  plan_id: string | null;
  status: SubscriptionStatus;
  starts_at: string;
  expires_at: string;
  cancelled_at: string | null;
  activated_by: 'payment_gateway' | 'manual_admin';
}

export interface SubmitAnswerResponse {
  is_correct: boolean;
  is_timeout: boolean;
  points_awarded: number;
  correct_option_id: string | null;
  explanation: string;
}
