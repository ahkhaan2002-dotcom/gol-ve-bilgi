-- ============================================================================
-- GOL VE BILGI - Migration 0008: Channel Support Settings (Kanalımıza Destek Ol)
-- Additive migration: preserves all existing tables, game data, accounts,
-- scores, achievements, and Studio workflows without dropping prior tables.
-- Voluntary YouTube support ONLY — zero payments, zero subscriptions, zero XP.
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.channel_support_settings (
  id SMALLINT PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  title_tr TEXT NOT NULL DEFAULT '❤️ KANALIMIZA DESTEK OL',
  subtitle_tr TEXT NOT NULL DEFAULT 'GOL VE BILGI AİLESİNE KATIL!',
  message_tr TEXT NOT NULL DEFAULT E'⚽ Türkiye''nin en büyük futbol quiz kanalı olma yolunda bizimle birlikte yürümeye ne dersin?\n\nBizi desteklemek için yapabileceğin küçük ama çok değerli şeyler var:\n\n❤️ Kanalımıza abone ol!\n👍 Videolarımızı beğenmeyi unutma!\n💬 Yorumlarını bizimle paylaş!\n🔔 Yeni videolarımızı kaçırmamak için bildirimleri aç!\n\nHer beğeni, her yorum ve her abonelik bizim için çok değerli.\nSenin desteğinle daha fazla futbol quiz''i hazırlayabilir, daha büyük yarışmalar düzenleyebilir ve birlikte Türkiye''nin en büyük futbol quiz kanalı olabiliriz!\n\nUNUTMA: BU AİLENİN BİR PARÇASI DA SENSİN! ❤️⚽',
  cover_image_url TEXT NOT NULL DEFAULT '/assets/gol_ve_bilgi_banner.jpg',
  youtube_channel_url TEXT NOT NULL DEFAULT '',
  subscribe_url TEXT NOT NULL DEFAULT '',
  videos_url TEXT NOT NULL DEFAULT '',
  subscribe_btn_label TEXT NOT NULL DEFAULT 'ABONE OL',
  subscribe_btn_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  channel_btn_label TEXT NOT NULL DEFAULT 'YOUTUBE KANALIMIZ',
  channel_btn_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  videos_btn_label TEXT NOT NULL DEFAULT 'VİDEOLARIMIZI KEŞFET',
  videos_btn_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL
);

INSERT INTO public.channel_support_settings (id)
VALUES (1)
ON CONFLICT (id) DO NOTHING;

ALTER TABLE public.channel_support_settings ENABLE ROW LEVEL SECURITY;

-- Public read so every visitor sees the Owner-configured Turkish support page
DROP POLICY IF EXISTS "channel_support_public_read" ON public.channel_support_settings;
CREATE POLICY "channel_support_public_read" ON public.channel_support_settings
  FOR SELECT USING (TRUE);

-- Only OWNER can modify channel support settings
DROP POLICY IF EXISTS "channel_support_owner_update" ON public.channel_support_settings;
CREATE POLICY "channel_support_owner_update" ON public.channel_support_settings
  FOR UPDATE USING (public.has_role(auth.uid(), 'owner'))
  WITH CHECK (public.has_role(auth.uid(), 'owner'));
