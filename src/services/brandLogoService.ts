import { supabase } from '@/lib/supabase';

const LOGO_STORAGE_PATH = 'brand/site-logo';
const LOGO_UPDATED_EVENT = 'gvb:logo-updated';
const ALLOWED_LOGO_MIME = ['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml'];
const MAX_LOGO_BYTES = 5 * 1024 * 1024;

export function getSiteLogoUrl(cacheBust?: number): string | null {
  if (!supabase) return null;
  const { data } = supabase.storage.from('studio-media').getPublicUrl(LOGO_STORAGE_PATH);
  if (!data?.publicUrl) return null;
  return cacheBust ? `${data.publicUrl}?v=${cacheBust}` : data.publicUrl;
}

export async function uploadSiteLogo(file: File): Promise<string> {
  if (!supabase) throw new Error('اتصال به Supabase برقرار نیست.');
  if (!ALLOWED_LOGO_MIME.includes(file.type)) {
    throw new Error('فرمت لوگو مجاز نیست. فقط PNG، JPG، WEBP یا SVG آپلود کنید.');
  }
  if (file.size > MAX_LOGO_BYTES) {
    throw new Error('حجم فایل لوگو نباید بیشتر از ۵ مگابایت باشد.');
  }

  const { error } = await supabase.storage
    .from('studio-media')
    .upload(LOGO_STORAGE_PATH, file, {
      contentType: file.type,
      upsert: true,
      cacheControl: '60',
    });

  if (error) {
    throw new Error(`خطا در آپلود لوگو: ${error.message}`);
  }

  const freshUrl = getSiteLogoUrl(Date.now());
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(LOGO_UPDATED_EVENT, { detail: freshUrl }));
  }
  return freshUrl || '';
}

export async function resetSiteLogo(): Promise<void> {
  if (!supabase) throw new Error('اتصال به Supabase برقرار نیست.');
  const { error } = await supabase.storage.from('studio-media').remove([LOGO_STORAGE_PATH]);
  if (error) {
    throw new Error(`خطا در حذف لوگو: ${error.message}`);
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(LOGO_UPDATED_EVENT, { detail: null }));
  }
}

export function onSiteLogoUpdated(handler: (url: string | null) => void): () => void {
  if (typeof window === 'undefined') return () => {};
  const listener = (ev: Event) => {
    const custom = ev as CustomEvent<string | null>;
    handler(custom.detail ?? null);
  };
  window.addEventListener(LOGO_UPDATED_EVENT, listener);
  return () => window.removeEventListener(LOGO_UPDATED_EVENT, listener);
}
