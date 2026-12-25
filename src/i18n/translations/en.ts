import type { TranslationSchema } from './tr';

export const en: TranslationSchema = {
  brand: {
    name: 'GOL VE BILGI',
    tagline: 'International Football Quiz & Challenge Platform',
  },
  nav: {
    home: 'Home',
    publicLevels: 'Public Levels',
    videoChallenges: 'Video Challenges',
    leaderboard: 'Leaderboard',
    vip: 'Kanalımıza Destek Ol',
    studio: 'Studio',
    login: 'Sign In',
    register: 'Sign Up',
    logout: 'Sign Out',
    profile: 'Profile',
  },
  home: {
    badge: 'OFFICIAL FOOTBALL QUIZ PLATFORM',
    heroTitle: 'Test Your Football IQ. Climb the Ranks.',
    heroSubtitle:
      'Progress through permanent Public Levels or join dedicated GOL VE BILGI YouTube Video Challenges with independent leaderboards.',
    ctaPlay: 'Play Now',
    ctaVideos: 'Video Challenges',
    publicLevelsTitle: 'Public Levels',
    publicLevelsDesc:
      'Unlock football categories level by level, earn XP, track accuracy, and collect achievements.',
    videoChallengesTitle: 'YouTube Video Challenges',
    videoChallengesDesc:
      'Dedicated /play/video-xxx links for every YouTube episode with exclusive questions and standalone leaderboards.',
    fairPlayNote: 'Fair Play Guarantee: All quizzes and competitions are free and equal for everyone.',
    setupNoticeTitle: 'Supabase Connection Required',
    setupNoticeBody:
      'Add your Supabase credentials to .env.local to activate live authentication, database queries, and server-side scoring.',
  },
  auth: {
    loginTitle: 'Sign In to Your Account',
    registerTitle: 'Create Your Account',
    forgotTitle: 'Reset Your Password',
    email: 'Email Address',
    password: 'Password',
    username: 'Username',
    submitLogin: 'Sign In',
    submitRegister: 'Create Account',
    submitForgot: 'Send Reset Link',
    switchToRegister: 'New here? Create an account',
    switchToLogin: 'Already have an account? Sign in',
    forgotLink: 'Forgot password?',
    supabaseMissing: 'Configure Supabase environment variables to enable authentication.',
  },
  vip: {
    title: '❤️ KANALIMIZA DESTEK OL',
    subtitle: 'GOL VE BILGI AİLESİNE KATIL!',
    freeTier: 'Free & Voluntary Support',
    vipTier: 'YouTube Community',
    fairPlayGuarantee: 'Fair Play: No points, XP, or rewards are given for YouTube subscriptions, likes, or views.',
    plansTitle: 'Support Links',
    noPlansYet: 'Channel and video links can be configured in the owner dashboard under KANAL DESTEĞİ AYARLARI.',
    priceNotSet: 'Completely Free',
    selectPlan: 'Open on YouTube',
    activeBadge: 'VOLUNTARY SUPPORT',
  },
  studio: {
    title: 'GOL VE BILGI STUDIO',
    subtitle: 'Centralized content, question builder, level, campaign, and channel support management.',
    accessDenied: 'Access restricted to authorized staff members (Owner, Reviewer, Editor).',
  },
  footer: {
    privacy: 'Privacy Policy',
    terms: 'Terms of Service',
    cookies: 'Cookie Policy',
    contact: 'Contact',
    about: 'About Us',
  },
};
