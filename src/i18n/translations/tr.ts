export const tr = {
  brand: {
    name: 'GOL VE BILGI',
    tagline: 'Uluslararası Futbol Bilgi ve Yarışma Platformu',
  },
  nav: {
    home: 'Ana Sayfa',
    publicLevels: 'Genel Bölümler',
    videoChallenges: 'Video Yarışmaları',
    leaderboard: 'Sıralama',
    vip: 'Kanalımıza Destek Ol',
    studio: 'Yönetim Stüdyosu',
    login: 'Giriş Yap',
    register: 'Kayıt Ol',
    logout: 'Çıkış Yap',
    profile: 'Profilim',
  },
  home: {
    badge: 'RESMİ FUTBOL QUIZ PLATFORMU',
    heroTitle: 'Futbol Bilgini Test Et, Zirveye Yüksel.',
    heroSubtitle:
      'Sürekli açık Genel Bölümlerde seviye atla veya GOL VE BILGI YouTube videolarına özel yarışmalara katılıp liderlik tablosuna gir.',
    ctaPlay: 'Hemen Oyna',
    ctaVideos: 'Video Yarışmaları',
    publicLevelsTitle: 'Genel Bölümler (Public Levels)',
    publicLevelsDesc:
      'Kategorilere ayrılmış, kilitli ve açılabilir futbol seviyeleriyle XP kazan, rekor kır ve başarımlar topla.',
    videoChallengesTitle: 'YouTube Video Yarışmaları',
    videoChallengesDesc:
      'Her YouTube videosuna özel /play/video-xxx bağlantısı, özel sorular ve bağımsız liderlik tablosu.',
    fairPlayNote: 'Adil Rekabet: Tüm quiz ve yarışmalar ücretsiz ve eşit kurallarla herkese açıktır.',
    setupNoticeTitle: 'Supabase Bağlantısı Bekleniyor',
    setupNoticeBody:
      'Gerçek veritabanı, kullanıcı oturumu ve canlı skorlar için .env.local dosyasına Supabase bilgilerinizi ekleyin.',
  },
  auth: {
    loginTitle: 'Hesabına Giriş Yap',
    registerTitle: 'Yeni Hesap Oluştur',
    forgotTitle: 'Şifre Sıfırlama',
    email: 'E-posta Adresi',
    password: 'Şifre',
    username: 'Kullanıcı Adı',
    submitLogin: 'Giriş Yap',
    submitRegister: 'Kayıt Ol',
    submitForgot: 'Sıfırlama Bağlantısı Gönder',
    switchToRegister: 'Hesabın yok mu? Kayıt ol',
    switchToLogin: 'Zaten hesabın var mı? Giriş yap',
    forgotLink: 'Şifremi unuttum',
    supabaseMissing: 'Kimlik doğrulama için Supabase ortam değişkenlerinin yapılandırılması gerekir.',
  },
  vip: {
    title: '❤️ KANALIMIZA DESTEK OL',
    subtitle: 'GOL VE BILGI AİLESİNE KATIL!',
    freeTier: 'Ücretsiz & Gönüllü Destek',
    vipTier: 'YouTube Topluluğu',
    fairPlayGuarantee: 'Adil Oyun: YouTube abonelik, beğeni veya izlenmeleri için puan, XP ya da ödül verilmez.',
    plansTitle: 'Destek Bağlantıları',
    noPlansYet: 'Kanal ve video bağlantıları yönetici panelindeki KANAL DESTEĞİ AYARLARI bölümünden eklenebilir.',
    priceNotSet: 'Tamamen Ücretsiz',
    selectPlan: 'YouTube\'da Aç',
    activeBadge: 'GÖNÜLLÜ DESTEK',
  },
  studio: {
    title: 'GOL VE BILGI STUDIO',
    subtitle: 'İçerik, soru, seviye, video kampanyaları ve kanal desteği yönetim merkezi.',
    accessDenied: 'Bu alana yalnızca yetkili ekip üyeleri (Owner, Reviewer, Editor) erişebilir.',
  },
  footer: {
    privacy: 'Gizlilik Politikası',
    terms: 'Kullanım Koşulları',
    cookies: 'Çerez Politikası',
    contact: 'İletişim',
    about: 'Hakkımızda',
  },
} as const;

export type TranslationSchema = typeof tr;
