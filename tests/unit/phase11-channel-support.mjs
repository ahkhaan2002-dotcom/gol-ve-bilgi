import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
const sql0008 = fs.readFileSync(path.join(root, 'supabase/migrations/0008_channel_support_settings.sql'), 'utf8');
const svc = fs.readFileSync(path.join(root, 'src/services/channelSupportService.ts'), 'utf8');
const page = fs.readFileSync(path.join(root, 'src/pages/ChannelSupportPage.tsx'), 'utf8');
const panel = fs.readFileSync(path.join(root, 'src/features/studio/ChannelSupportSettingsPanel.tsx'), 'utf8');
const studioPage = fs.readFileSync(path.join(root, 'src/pages/StudioPage.tsx'), 'utf8');
const studioConst = fs.readFileSync(path.join(root, 'src/features/studio/studioConstants.ts'), 'utf8');
const mainLayout = fs.readFileSync(path.join(root, 'src/layouts/MainLayout.tsx'), 'utf8');
const homePage = fs.readFileSync(path.join(root, 'src/pages/HomePage.tsx'), 'utf8');
const appTsx = fs.readFileSync(path.join(root, 'src/App.tsx'), 'utf8');
const tr = fs.readFileSync(path.join(root, 'src/i18n/translations/tr.ts'), 'utf8');
const en = fs.readFileSync(path.join(root, 'src/i18n/translations/en.ts'), 'utf8');

let pass = 0;
function check(name, fn) {
  fn();
  pass++;
  console.log(`PASS: ${name}`);
}

check('Migration 0008 is additive with Owner-only write RLS and no invented YouTube URLs', () => {
  assert.ok(sql0008.includes('CREATE TABLE IF NOT EXISTS public.channel_support_settings'));
  assert.ok(sql0008.includes('channel_support_public_read'));
  assert.ok(sql0008.includes('channel_support_owner_update'));
  assert.ok(!/DROP\s+TABLE/i.test(sql0008), '0008 must not drop existing tables');
  assert.ok(!/youtube\.com\/(?!@)/i.test(sql0008), '0008 must not contain invented YouTube URLs');
});

check('ChannelSupportPage contains exact Turkish heading, subtitle, message, and 3 buttons', () => {
  assert.ok(page.includes('lang="tr"'));
  assert.ok(svc.includes('❤️ KANALIMIZA DESTEK OL'));
  assert.ok(svc.includes('GOL VE BILGI AİLESİNE KATIL!'));
  assert.ok(svc.includes("Türkiye'nin en büyük futbol quiz kanalı olma yolunda"));
  assert.ok(svc.includes("UNUTMA: BU AİLENİN BİR PARÇASI DA SENSİN! ❤️⚽"));
  assert.ok(page.includes('ABONE OL'));
  assert.ok(page.includes('YOUTUBE KANALIMIZ'));
  assert.ok(page.includes('VİDEOLARIMIZI KEŞFET'));
});

check('Zero payments, prices, subscriptions, or YouTube XP rewards in support flow', () => {
  assert.ok(!/price_amount|checkout|zarinpal|idpay|subscribe\s*now|buy\s*vip/i.test(page));
  assert.ok(!/price_amount|checkout|zarinpal|idpay/i.test(svc));
  assert.ok(!/xp_reward|score_reward/i.test(page));
  assert.ok(!/https?:\/\/(www\.)?youtube\.com\/@/i.test(svc), 'Do not hardcode/invent a YouTube channel URL');
});

check('Owner dashboard mounts KANAL DESTEĞİ AYARLARI with all required controls', () => {
  assert.ok(studioConst.includes("KANAL DESTEĞİ AYARLARI"));
  assert.ok(studioConst.includes("id: 'channel_support', labelFa: 'KANAL DESTEĞİ AYARLARI', ownerOnly: true"));
  assert.ok(studioPage.includes('ChannelSupportSettingsPanel'));
  assert.ok(panel.includes('message_tr'));
  assert.ok(panel.includes('youtube_channel_url'));
  assert.ok(panel.includes('cover_image_url'));
  assert.ok(panel.includes('subscribe_btn_enabled'));
  assert.ok(panel.includes('channel_btn_enabled'));
  assert.ok(panel.includes('videos_btn_enabled'));
  assert.ok(panel.includes('addSupportVideoAdmin'));
});

check('Navigation, translations, and App routes replace VIP labels with Kanalımıza Destek Ol (/destek)', () => {
  assert.ok(mainLayout.includes('to="/destek"'));
  assert.ok(!mainLayout.includes('> VIP'));
  assert.ok(homePage.includes('to="/destek"'));
  assert.ok(appTsx.includes('path="/destek"'));
  assert.ok(appTsx.includes('Navigate to="/destek"'));
  assert.ok(tr.includes("vip: 'Kanalımıza Destek Ol'"));
  assert.ok(en.includes("vip: 'Kanalımıza Destek Ol'"));
});

console.log(`\nChannel Support Test Result: ${pass}/5 passed.`);
