// ============================================================================
// Edge Function: vip-create-checkout
// Computes final plan price server-side (with optional promo code), creates a
// pending idempotent payment_transactions record, and returns gateway redirect URL.
// ============================================================================
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.45.4';
import { resolvePaymentAdapter } from '../_shared/payment-providers.ts';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });

  try {
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) return Response.json({ error: 'Unauthorized' }, { status: 401, headers: corsHeaders });

    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const anonKey = Deno.env.get('SUPABASE_ANON_KEY')!;

    // Verify caller JWT
    const userClient = createClient(supabaseUrl, anonKey, { global: { headers: { Authorization: authHeader } } });
    const { data: { user }, error: authErr } = await userClient.auth.getUser();
    if (authErr || !user) return Response.json({ error: 'Invalid session' }, { status: 401, headers: corsHeaders });

    const { planId, promoCode, provider, idempotencyKey } = await req.json();
    if (!planId || !idempotencyKey) {
      return Response.json({ error: 'planId and idempotencyKey are required' }, { status: 400, headers: corsHeaders });
    }

    const admin = createClient(supabaseUrl, serviceRoleKey);

    // 1. Read authoritative plan price from database (never trust client price)
    const { data: plan, error: planErr } = await admin
      .from('vip_plans')
      .select('*')
      .eq('id', planId)
      .eq('is_active', true)
      .single();

    if (planErr || !plan) {
      return Response.json({ error: 'VIP plan not found or disabled' }, { status: 404, headers: corsHeaders });
    }

    if (Number(plan.price_amount) <= 0) {
      return Response.json(
        { error: 'This VIP plan price has not been configured by the administrator yet.' },
        { status: 400, headers: corsHeaders }
      );
    }

    // 2. Apply optional promotional discount server-side
    let discountAmount = 0;
    let discountId: string | null = null;
    if (promoCode) {
      const { data: promo } = await admin
        .from('promotional_discounts')
        .select('*')
        .eq('code', String(promoCode).trim().toUpperCase())
        .eq('is_active', true)
        .single();

      if (promo && (!promo.ends_at || new Date(promo.ends_at) > new Date())) {
        if (!promo.max_redemptions || promo.redemptions_count < promo.max_redemptions) {
          if (!promo.applicable_plan_id || promo.applicable_plan_id === plan.id) {
            discountId = promo.id;
            discountAmount =
              promo.discount_type === 'percent'
                ? Math.round((Number(plan.price_amount) * Number(promo.discount_value)) / 100)
                : Math.min(Number(plan.price_amount), Number(promo.discount_value));
          }
        }
      }
    }

    const finalAmount = Math.max(0, Number(plan.price_amount) - discountAmount);
    const adapter = resolvePaymentAdapter(provider);
    const callbackUrl = Deno.env.get('ZARINPAL_CALLBACK_URL') || `${Deno.env.get('VITE_APP_URL')}/vip/payment-callback`;

    // 3. Insert pending transaction (idempotency_key prevents duplicate charges)
    const { data: tx, error: txErr } = await admin
      .from('payment_transactions')
      .insert({
        user_id: user.id,
        plan_id: plan.id,
        discount_id: discountId,
        provider: adapter.name,
        idempotency_key: idempotencyKey,
        original_amount: plan.price_amount,
        discount_amount: discountAmount,
        final_amount: finalAmount,
        currency: plan.currency,
        status: 'pending',
      })
      .select()
      .single();

    if (txErr || !tx) {
      return Response.json({ error: txErr?.message || 'Could not create payment transaction' }, { status: 409, headers: corsHeaders });
    }

    const gatewayRes = await adapter.createPayment({
      amount: finalAmount,
      currency: plan.currency,
      description: `GOL VE BILGI — ${plan.name_en}`,
      callbackUrl: `${callbackUrl}?tx_id=${tx.id}`,
      orderId: tx.id,
      userEmail: user.email,
    });

    await admin
      .from('payment_transactions')
      .update({ provider_authority: gatewayRes.authority })
      .eq('id', tx.id);

    return Response.json(
      { transactionId: tx.id, redirectUrl: gatewayRes.redirectUrl, provider: adapter.name },
      { status: 200, headers: corsHeaders }
    );
  } catch (err) {
    return Response.json({ error: (err as Error).message }, { status: 500, headers: corsHeaders });
  }
});
