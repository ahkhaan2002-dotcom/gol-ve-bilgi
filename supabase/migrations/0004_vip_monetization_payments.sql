-- ============================================================================
-- GOL VE BILGI — Migration 0004: Complete VIP Membership System,
-- Configurable Plans, Promotional Discounts, Multi-Provider Payments & Ads
-- ============================================================================

CREATE TYPE public.subscription_status AS ENUM ('pending', 'active', 'expired', 'cancelled');
CREATE TYPE public.payment_status AS ENUM ('pending', 'verified', 'failed', 'cancelled', 'refunded');
CREATE TYPE public.payment_provider AS ENUM ('zarinpal', 'idpay', 'nextpay', 'stripe', 'manual_admin');

-- 1. Configurable VIP Plans (NO hardcoded prices in frontend — managed by Owner)
CREATE TABLE public.vip_plans (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT NOT NULL UNIQUE, -- vip_1m, vip_3m, vip_6m, vip_12m
  duration_months INT NOT NULL CHECK (duration_months IN (1, 3, 6, 12)),
  duration_days INT NOT NULL CHECK (duration_days > 0),
  name_tr TEXT NOT NULL,
  name_en TEXT NOT NULL,
  description_tr TEXT NOT NULL DEFAULT '',
  description_en TEXT NOT NULL DEFAULT '',
  price_amount NUMERIC(12,2) NOT NULL CHECK (price_amount >= 0),
  currency TEXT NOT NULL DEFAULT 'IRR' CHECK (currency IN ('IRR', 'IRT', 'TRY', 'USD', 'EUR')),
  badge_label_tr TEXT DEFAULT '',
  badge_label_en TEXT DEFAULT '',
  is_featured BOOLEAN NOT NULL DEFAULT FALSE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  sort_order INT NOT NULL DEFAULT 0,
  updated_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TRIGGER trg_vip_plans_updated_at
  BEFORE UPDATE ON public.vip_plans
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 2. Promotional Discounts
CREATE TABLE public.promotional_discounts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT NOT NULL UNIQUE,
  discount_type TEXT NOT NULL CHECK (discount_type IN ('percent', 'fixed')),
  discount_value NUMERIC(12,2) NOT NULL CHECK (discount_value > 0),
  applicable_plan_id UUID REFERENCES public.vip_plans(id) ON DELETE CASCADE, -- NULL = all plans
  max_redemptions INT CHECK (max_redemptions IS NULL OR max_redemptions > 0),
  redemptions_count INT NOT NULL DEFAULT 0 CHECK (redemptions_count >= 0),
  starts_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  ends_at TIMESTAMPTZ,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. User Subscriptions (Server-controlled ONLY — users can never self-activate!)
CREATE TABLE public.user_subscriptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  plan_id UUID REFERENCES public.vip_plans(id) ON DELETE SET NULL,
  status public.subscription_status NOT NULL DEFAULT 'pending',
  starts_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at TIMESTAMPTZ NOT NULL,
  cancelled_at TIMESTAMPTZ,
  auto_renew BOOLEAN NOT NULL DEFAULT FALSE,
  activated_by TEXT NOT NULL DEFAULT 'payment_gateway' CHECK (activated_by IN ('payment_gateway', 'manual_admin')),
  admin_note TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_user_subscriptions_user_active ON public.user_subscriptions(user_id, status, expires_at DESC);

CREATE TRIGGER trg_user_subscriptions_updated_at
  BEFORE UPDATE ON public.user_subscriptions
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 4. Payment Transactions (Zero card numbers stored; Idempotent against duplicate verification)
CREATE TABLE public.payment_transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  plan_id UUID NOT NULL REFERENCES public.vip_plans(id) ON DELETE RESTRICT,
  subscription_id UUID REFERENCES public.user_subscriptions(id) ON DELETE SET NULL,
  discount_id UUID REFERENCES public.promotional_discounts(id) ON DELETE SET NULL,
  provider public.payment_provider NOT NULL,
  idempotency_key TEXT NOT NULL UNIQUE,
  provider_authority TEXT UNIQUE,  -- e.g. ZarinPal Authority / IDPay ID / Stripe Session ID
  provider_ref_id TEXT UNIQUE,     -- Verified reference number from gateway
  original_amount NUMERIC(12,2) NOT NULL CHECK (original_amount >= 0),
  discount_amount NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (discount_amount >= 0),
  final_amount NUMERIC(12,2) NOT NULL CHECK (final_amount >= 0),
  currency TEXT NOT NULL,
  status public.payment_status NOT NULL DEFAULT 'pending',
  gateway_raw_status TEXT,
  verified_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_payment_tx_user ON public.payment_transactions(user_id, created_at DESC);
CREATE INDEX idx_payment_tx_status ON public.payment_transactions(status, created_at DESC);

CREATE TRIGGER trg_payment_transactions_updated_at
  BEFORE UPDATE ON public.payment_transactions
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 5. Subscription Events Audit Trail
CREATE TABLE public.subscription_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  subscription_id UUID NOT NULL REFERENCES public.user_subscriptions(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  event_type TEXT NOT NULL CHECK (event_type IN ('created', 'activated', 'extended', 'expired', 'cancelled', 'manual_override')),
  actor_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  details JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 6. Monetization Infrastructure: Ads & Sponsorships (Ready for real ad network integration)
CREATE TABLE public.ad_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  placement TEXT NOT NULL CHECK (placement IN ('banner', 'display', 'rewarded', 'sponsored_challenge')),
  provider TEXT NOT NULL DEFAULT 'unconfigured',
  event_type TEXT NOT NULL CHECK (event_type IN ('impression', 'click', 'reward_verified')),
  verification_token TEXT UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE public.sponsorships (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  sponsor_name TEXT NOT NULL,
  campaign_id UUID REFERENCES public.campaigns(id) ON DELETE SET NULL,
  logo_asset_id UUID REFERENCES public.media_assets(id) ON DELETE SET NULL,
  target_url TEXT,
  starts_at TIMESTAMPTZ NOT NULL,
  ends_at TIMESTAMPTZ NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- Server-Side VIP Status Helper & Admin Management RPC
-- ============================================================================
CREATE OR REPLACE FUNCTION public.is_user_vip(p_user_id UUID DEFAULT auth.uid())
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_subscriptions
    WHERE user_id = p_user_id
      AND status = 'active'
      AND starts_at <= NOW()
      AND expires_at > NOW()
  );
$$;

CREATE OR REPLACE FUNCTION public.admin_manage_vip_subscription(
  p_target_user_id UUID,
  p_action TEXT, -- 'activate' | 'extend' | 'expire' | 'cancel'
  p_duration_days INT DEFAULT 30,
  p_plan_id UUID DEFAULT NULL,
  p_note TEXT DEFAULT ''
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_sub_id UUID;
BEGIN
  IF NOT public.is_owner(auth.uid()) THEN
    RAISE EXCEPTION 'Owner role required to manage VIP memberships';
  END IF;

  IF p_action IN ('activate', 'extend') THEN
    SELECT id INTO v_sub_id
    FROM public.user_subscriptions
    WHERE user_id = p_target_user_id AND status = 'active' AND expires_at > NOW()
    ORDER BY expires_at DESC LIMIT 1;

    IF v_sub_id IS NOT NULL AND p_action = 'extend' THEN
      UPDATE public.user_subscriptions
      SET expires_at = expires_at + make_interval(days => p_duration_days),
          admin_note = COALESCE(p_note, admin_note)
      WHERE id = v_sub_id;
    ELSE
      INSERT INTO public.user_subscriptions (
        user_id, plan_id, status, starts_at, expires_at, activated_by, admin_note
      ) VALUES (
        p_target_user_id, p_plan_id, 'active', NOW(), NOW() + make_interval(days => p_duration_days), 'manual_admin', p_note
      ) RETURNING id INTO v_sub_id;
    END IF;
  ELSIF p_action IN ('expire', 'cancel') THEN
    UPDATE public.user_subscriptions
    SET status = CASE WHEN p_action = 'expire' THEN 'expired'::public.subscription_status ELSE 'cancelled'::public.subscription_status END,
        expires_at = LEAST(expires_at, NOW()),
        cancelled_at = NOW(),
        admin_note = COALESCE(p_note, admin_note)
    WHERE user_id = p_target_user_id AND status = 'active'
    RETURNING id INTO v_sub_id;
  ELSE
    RAISE EXCEPTION 'Invalid VIP admin action: %', p_action;
  END IF;

  IF v_sub_id IS NOT NULL THEN
    INSERT INTO public.subscription_events (subscription_id, user_id, event_type, actor_id, details)
    VALUES (v_sub_id, p_target_user_id, 'manual_override', auth.uid(), jsonb_build_object('action', p_action, 'days', p_duration_days, 'note', p_note));

    INSERT INTO public.audit_logs (actor_id, action, entity_type, entity_id, details)
    VALUES (auth.uid(), 'vip_' || p_action, 'user_subscription', v_sub_id::text, jsonb_build_object('target_user_id', p_target_user_id, 'days', p_duration_days));
  END IF;

  RETURN v_sub_id;
END;
$$;

-- ============================================================================
-- Row Level Security (CRITICAL: Zero client write access to VIP & Payments!)
-- ============================================================================
ALTER TABLE public.vip_plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.promotional_discounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payment_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subscription_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ad_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sponsorships ENABLE ROW LEVEL SECURITY;

CREATE POLICY "vip_plans_read_active" ON public.vip_plans FOR SELECT USING (is_active = TRUE OR public.is_owner());
CREATE POLICY "vip_plans_manage_owner" ON public.vip_plans FOR ALL USING (public.is_owner()) WITH CHECK (public.is_owner());

CREATE POLICY "discounts_read_owner" ON public.promotional_discounts FOR SELECT USING (public.is_owner());
CREATE POLICY "discounts_manage_owner" ON public.promotional_discounts FOR ALL USING (public.is_owner()) WITH CHECK (public.is_owner());

-- Users can ONLY view their own subscriptions & payment history; NEVER insert/update/delete
CREATE POLICY "user_subs_select_own_or_owner" ON public.user_subscriptions FOR SELECT USING (auth.uid() = user_id OR public.is_owner());
CREATE POLICY "payment_tx_select_own_or_owner" ON public.payment_transactions FOR SELECT USING (auth.uid() = user_id OR public.is_owner());
CREATE POLICY "sub_events_select_own_or_owner" ON public.subscription_events FOR SELECT USING (auth.uid() = user_id OR public.is_owner());

CREATE POLICY "ad_events_select_owner" ON public.ad_events FOR SELECT USING (public.is_owner());
CREATE POLICY "sponsorships_read_active" ON public.sponsorships FOR SELECT USING (is_active = TRUE OR public.is_owner());
CREATE POLICY "sponsorships_manage_owner" ON public.sponsorships FOR ALL USING (public.is_owner()) WITH CHECK (public.is_owner());
