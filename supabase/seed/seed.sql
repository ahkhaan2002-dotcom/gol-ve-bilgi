-- ============================================================================
-- GOL VE BILGI — Initial Clean Seed Data
-- Note: Zero fake user analytics, zero fake leaderboard scores, zero hardcoded
-- immutable prices (VIP plans below are starter templates editable in Studio).
-- ============================================================================

-- Starter VIP Plans (Admin configures final prices & currencies in /studio -> VIP Management)
INSERT INTO public.vip_plans (code, duration_months, duration_days, name_tr, name_en, description_tr, description_en, price_amount, currency, badge_label_tr, badge_label_en, is_featured, sort_order)
VALUES
  ('vip_1m',  1,  30,  '1 Aylık VIP',  '1 Month VIP',  'Özel VIP bölümler, gelişmiş istatistikler ve reklamsız deneyim.', 'Exclusive VIP levels, advanced stats, and ad-free experience.', 0, 'IRR', '', '', FALSE, 1),
  ('vip_3m',  3,  90,  '3 Aylık VIP',  '3 Months VIP', '3 ay boyunca tüm VIP turnuvalar ve profil temaları.', '3 months of all VIP tournaments and custom profile themes.', 0, 'IRR', 'Popüler', 'Popular', TRUE, 2),
  ('vip_6m',  6,  180, '6 Aylık VIP',  '6 Months VIP', 'Uzun dönem avantajlı VIP erişimi ve özel rozetler.', 'Extended value VIP access and exclusive profile badges.', 0, 'IRR', '', '', FALSE, 3),
  ('vip_12m', 12, 365, '12 Aylık VIP', '12 Months VIP', 'Yıllık en avantajlı VIP üyelik paketi.', 'Best annual value VIP membership plan.', 0, 'IRR', 'En Avantajlı', 'Best Value', FALSE, 4)
ON CONFLICT (code) DO NOTHING;

-- Starter Achievements
INSERT INTO public.achievements (code, icon, condition_type, condition_threshold, xp_reward, is_vip_exclusive)
VALUES
  ('first_goal', 'trophy', 'games_completed', 1, 50, FALSE),
  ('football_brain', 'brain', 'correct_answers', 100, 200, FALSE),
  ('perfect_match', 'sparkles', 'perfect_match', 1, 150, FALSE),
  ('speed_master', 'zap', 'fast_answers', 25, 175, FALSE),
  ('video_hunter', 'youtube', 'campaigns_completed', 5, 250, FALSE),
  ('vip_legend', 'crown', 'vip_exclusive', 1, 300, TRUE)
ON CONFLICT (code) DO NOTHING;

-- Starter Legal Pages (Editable from Owner Studio)
INSERT INTO public.legal_pages (slug, title_tr, title_en, content_tr, content_en)
VALUES
  ('privacy', 'Gizlilik Politikası', 'Privacy Policy', 'GOL VE BILGI gizlilik politikası metni yönetim panelinden düzenlenebilir.', 'GOL VE BILGI privacy policy content can be edited from the Owner Studio.'),
  ('terms', 'Kullanım Koşulları', 'Terms of Service', 'GOL VE BILGI kullanım koşulları metni yönetim panelinden düzenlenebilir.', 'GOL VE BILGI terms of service content can be edited from the Owner Studio.'),
  ('cookies', 'Çerez Politikası', 'Cookie Policy', 'GOL VE BILGI çerez politikası metni yönetim panelinden düzenlenebilir.', 'GOL VE BILGI cookie policy content can be edited from the Owner Studio.'),
  ('contact', 'İletişim', 'Contact', 'İletişim bilgileri yönetim panelinden güncellenebilir.', 'Contact information can be updated from the Owner Studio.'),
  ('about', 'Hakkımızda', 'About Us', 'GOL VE BILGI uluslararası futbol bilgi yarışması platformudur.', 'GOL VE BILGI is an international football quiz and challenge platform.')
ON CONFLICT (slug) DO NOTHING;
