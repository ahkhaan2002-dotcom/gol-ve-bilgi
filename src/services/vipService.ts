import { supabase } from '@/lib/supabase';
import type { PaymentProvider, VipPlan } from '@/types/database';

export async function fetchActiveVipPlans(): Promise<VipPlan[]> {
  if (!supabase) return [];
  const { data, error } = await supabase
    .from('vip_plans')
    .select('*')
    .eq('is_active', true)
    .order('sort_order', { ascending: true });

  if (error) throw error;
  return (data ?? []) as VipPlan[];
}

export async function initiateVipCheckout(params: {
  planId: string;
  promoCode?: string;
  provider?: PaymentProvider;
}): Promise<{ transactionId: string; redirectUrl: string; provider: string }> {
  if (!supabase) {
    throw new Error('Supabase & Payment Edge Functions must be configured before starting checkout.');
  }

  const idempotencyKey = crypto.randomUUID();
  const { data, error } = await supabase.functions.invoke('vip-create-checkout', {
    body: { ...params, idempotencyKey },
  });

  if (error) throw new Error(error.message);
  if (data?.error) throw new Error(data.error);
  return data;
}

export async function verifyVipPaymentCallback(params: {
  transactionId: string;
  authority: string;
  cancelled?: boolean;
}) {
  if (!supabase) throw new Error('Supabase is not configured.');
  const { data, error } = await supabase.functions.invoke('vip-verify-payment', {
    body: params,
  });
  if (error) throw new Error(error.message);
  if (data?.error) throw new Error(data.error);
  return data;
}
