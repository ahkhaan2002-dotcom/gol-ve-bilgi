import { supabase } from '@/lib/supabase';

export interface ChannelSupportSettings {
  id: number;
  title_tr: string;
  subtitle_tr: string;
  message_tr: string;
  cover_image_url: string;
  youtube_channel_url: string;
  subscribe_url: string;
  videos_url: string;
  subscribe_btn_label: string;
  subscribe_btn_enabled: boolean;
  channel_btn_label: string;
  channel_btn_enabled: boolean;
  videos_btn_label: string;
  videos_btn_enabled: boolean;
  updated_at?: string;
}

export interface ChannelSupportVideo {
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

export const DEFAULT_CHANNEL_SUPPORT_MESSAGE_TR = `⚽ Türkiye'nin en büyük futbol quiz kanalı olma yolunda bizimle birlikte yürümeye ne dersin?

Bizi desteklemek için yapabileceğin küçük ama çok değerli şeyler var:

❤️ Kanalımıza abone ol!
👍 Videolarımızı beğenmeyi unutma!
💬 Yorumlarını bizimle paylaş!
🔔 Yeni videolarımızı kaçırmamak için bildirimleri aç!

Her beğeni, her yorum ve her abonelik bizim için çok değerli.
Senin desteğinle daha fazla futbol quiz'i hazırlayabilir, daha büyük yarışmalar düzenleyebilir ve birlikte Türkiye'nin en büyük futbol quiz kanalı olabiliriz!

UNUTMA: BU AİLENİN BİR PARÇASI DA SENSİN! ❤️⚽`;

export const DEFAULT_CHANNEL_SUPPORT_SETTINGS: ChannelSupportSettings = {
  id: 1,
  title_tr: '❤️ KANALIMIZA DESTEK OL',
  subtitle_tr: 'GOL VE BILGI AİLESİNE KATIL!',
  message_tr: DEFAULT_CHANNEL_SUPPORT_MESSAGE_TR,
  cover_image_url: '/assets/gol_ve_bilgi_banner.jpg',
  youtube_channel_url: '',
  subscribe_url: '',
  videos_url: '',
  subscribe_btn_label: 'ABONE OL',
  subscribe_btn_enabled: true,
  channel_btn_label: 'YOUTUBE KANALIMIZ',
  channel_btn_enabled: true,
  videos_btn_label: 'VİDEOLARIMIZI KEŞFET',
  videos_btn_enabled: true,
};

/** Validates that a URL is an explicit http(s) YouTube URL (empty string allowed). */
export function normalizeOptionalUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return '';
  } catch {
    return '';
  }
}

export function extractYouTubeVideoId(rawUrl: string): string {
  try {
    const url = new URL(rawUrl.trim());
    if (url.hostname.includes('youtu.be')) {
      return url.pathname.replace(/^\//, '').split('/')[0] || '';
    }
    const v = url.searchParams.get('v');
    if (v) return v;
    const parts = url.pathname.split('/').filter(Boolean);
    const idx = parts.findIndex((p) => p === 'shorts' || p === 'embed' || p === 'live');
    if (idx >= 0 && parts[idx + 1]) return parts[idx + 1];
    return '';
  } catch {
    return '';
  }
}

export async function fetchChannelSupportSettings(): Promise<ChannelSupportSettings> {
  if (!supabase) return DEFAULT_CHANNEL_SUPPORT_SETTINGS;
  const { data, error } = await supabase
    .from('channel_support_settings')
    .select('*')
    .eq('id', 1)
    .maybeSingle();
  if (error || !data) return DEFAULT_CHANNEL_SUPPORT_SETTINGS;
  return {
    ...DEFAULT_CHANNEL_SUPPORT_SETTINGS,
    ...(data as Partial<ChannelSupportSettings>),
  };
}

export async function updateChannelSupportSettings(
  patch: Partial<Omit<ChannelSupportSettings, 'id' | 'updated_at'>>
): Promise<ChannelSupportSettings> {
  if (!supabase) throw new Error('Supabase bağlantısı yapılandırılmamış.');
  const { data: userRes } = await supabase.auth.getUser();
  const payload = {
    ...patch,
    youtube_channel_url:
      patch.youtube_channel_url !== undefined
        ? normalizeOptionalUrl(patch.youtube_channel_url)
        : undefined,
    subscribe_url:
      patch.subscribe_url !== undefined ? normalizeOptionalUrl(patch.subscribe_url) : undefined,
    videos_url:
      patch.videos_url !== undefined ? normalizeOptionalUrl(patch.videos_url) : undefined,
    updated_at: new Date().toISOString(),
    updated_by: userRes.user?.id ?? null,
  };
  const { data, error } = await supabase
    .from('channel_support_settings')
    .update(payload)
    .eq('id', 1)
    .select('*')
    .single();
  if (error) throw new Error(error.message);
  return data as ChannelSupportSettings;
}

/** Public voluntary showcase — NEVER grants points, XP, or achievements. */
export async function fetchActiveSupportVideos(): Promise<ChannelSupportVideo[]> {
  if (!supabase) return [];
  const { data, error } = await supabase
    .from('youtube_featured_videos')
    .select('*')
    .eq('is_active', true)
    .order('sort_order', { ascending: true });
  if (error) throw new Error(error.message);
  return (data ?? []) as ChannelSupportVideo[];
}

export async function fetchAllSupportVideosAdmin(): Promise<ChannelSupportVideo[]> {
  if (!supabase) return [];
  const { data, error } = await supabase
    .from('youtube_featured_videos')
    .select('*')
    .order('sort_order', { ascending: true });
  if (error) throw new Error(error.message);
  return (data ?? []) as ChannelSupportVideo[];
}

export async function addSupportVideoAdmin(input: {
  title_tr: string;
  youtube_url: string;
  thumbnail_url?: string;
  description_tr?: string;
  sort_order?: number;
}): Promise<ChannelSupportVideo> {
  if (!supabase) throw new Error('Supabase bağlantısı yapılandırılmamış.');
  const safeUrl = normalizeOptionalUrl(input.youtube_url);
  if (!safeUrl) throw new Error('Geçerli bir YouTube video URL adresi girin.');
  const videoId = extractYouTubeVideoId(safeUrl);
  if (!videoId) throw new Error('YouTube video kimliği (ID) bağlantıda bulunamadı.');
  const { data, error } = await supabase
    .from('youtube_featured_videos')
    .insert({
      youtube_video_id: videoId,
      youtube_url: safeUrl,
      thumbnail_url: normalizeOptionalUrl(input.thumbnail_url ?? ''),
      title_tr: input.title_tr.trim(),
      title_en: input.title_tr.trim(),
      description_tr: (input.description_tr ?? '').trim(),
      description_en: (input.description_tr ?? '').trim(),
      sort_order: input.sort_order ?? 0,
      is_active: true,
    })
    .select('*')
    .single();
  if (error) throw new Error(error.message);
  return data as ChannelSupportVideo;
}

export async function toggleSupportVideoAdmin(id: string, is_active: boolean): Promise<void> {
  if (!supabase) throw new Error('Supabase bağlantısı yapılandırılmamış.');
  const { error } = await supabase
    .from('youtube_featured_videos')
    .update({ is_active })
    .eq('id', id);
  if (error) throw new Error(error.message);
}

export async function deleteSupportVideoAdmin(id: string): Promise<void> {
  if (!supabase) throw new Error('Supabase bağlantısı yapılandırılmamış.');
  const { error } = await supabase.from('youtube_featured_videos').delete().eq('id', id);
  if (error) throw new Error(error.message);
}
