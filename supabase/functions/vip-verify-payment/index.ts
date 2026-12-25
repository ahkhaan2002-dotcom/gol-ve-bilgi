// ============================================================================
// Edge Function: vip-verify-payment
// Verifies payment directly with the gateway server-to-server, prevents
// duplicate processing, activates user_subscriptions, and logs audit events.
// NEVER trusts a client-side "Status=OK" query parameter without gateway verify.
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
    const { transactionId, authority, cancelled } = await req.json();
    if (!transactionId || !authority) {
      return Response.json({ error: 'transactionId and authority are required' }, { status: 400, headers: corsHeaders });
    }

    const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);

    const { data: tx, error: txErr } = await admin
      .from('payment_transactions')
      .select('*, vip_plans(*)')
      .eq('id', transactionId)
      .eq('provider_authority', authority)
      .single();

    if (txErr || !tx) {
      return Response.json({ error: 'Transaction not found' }, { status: 404, headers: corsHeaders });
    }

    // Idempotency guard: already verified
    if (tx.status === 'verified') {
      return Response.json({ status: 'verified', refId: tx.provider_ref_id, alreadyProcessed: true }, { status: 200, headers: corsHeaders });
    }

    if (cancelled) {
      await admin.from('payment_transactions').update({ status: 'cancelled' }).eq('id', tx.id);
      return Response.json({ status: 'cancelled' }, { status: 200, headers: corsHeaders });
    }

    const adapter = resolvePaymentAdapter(tx.provider);
    const verification = await adapter.verifyPayment({
      authority,
      expectedAmount: Number(tx.final_amount),
      orderId: tx.id,
    });

    if (!verification.verified) {
      await admin
        .from('payment_transactions')
        .update({ status: 'failed', gateway_raw_status: verification.rawStatus })
        .eq('id', tx.id);
      return Response.json({ status: 'failed', gatewayStatus: verification.rawStatus }, { status: 400, headers: corsHeaders });
    }

    // Calculate subscription window (extend if user already has active VIP)
    const { data: existing } = await admin
      .from('user_subscriptions')
      .select('*')
      .eq('user_id', tx.user_id)
      .eq('status', 'active')
      .gt('expires_at', new Date().toISOString())
      .order('expires_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    const durationDays = Number(tx.vip_plans?.duration_days ?? 30);
    const startBase = existing ? new Date(existing.expires_at) : new Date();
    const expiresAt = new Date(startBase.getTime() + durationDays * 24 * 60 * 60 * 1000);

    const { data: sub, error: subErr } = await admin
      .from('user_subscriptions')
      .insert({
        user_id: tx.user_id,
        plan_id: tx.plan_id,
        status: 'active',
        starts_at: new Date().toISOString(),
        expires_at: expiresAt.toISOString(),
        activated_by: 'payment_gateway',
      })
      .select()
      .single();

    if (subErr || !sub) throw new Error(subErr?.message || 'Failed to activate subscription');

    await admin
      .from('payment_transactions')
      .update({
        status: 'verified',
        subscription_id: sub.id,
        provider_ref_id: verification.refId,
        gateway_raw_status: verification.rawStatus,
        verified_at: new Date().toISOString(),
      })
      .eq('id', tx.id);

    if (tx.discount_id) {
      await admin.rpc('increment_promo_redemption', { p_discount_id: tx.discount_id });
    }

    await admin.from('subscription_events').insert({
      subscription_id: sub.id,
      user_id: tx.user_id,
      event_type: existing ? 'extended' : 'activated',
      details: { provider: tx.provider, ref_id: verification.refId, duration_days: durationDays },
    });

    await admin.from('notifications').insert({
      user_id: tx.user_id,
      type: 'vip_status_changed',
      title_tr: 'VIP Üyeliğiniz Aktif!',
      title_en: 'Your VIP Membership is Active!',
      body_tr: `VIP erişiminiz ${expiresAt.toISOString().slice(0, 10)} tarihine kadar aktiftir.`,
      body_en: `Your VIP access is active until ${expiresAt.toISOString().slice(0, 10)}.`,
    });

    return Response.json(
      { status: 'verified', refId: verification.refId, expiresAt: expiresAt.toISOString() },
      { status: 200, headers: corsHeaders }
    );
  } catch (err) {
    return Response.json({ error: (err as Error).message }, { status: 500, headers: corsHeaders });
  }
});
