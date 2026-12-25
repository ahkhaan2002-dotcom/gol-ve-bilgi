// ============================================================================
// GOL VE BILGI — Modular Server-Side Payment Provider Adapters
// Supports Iranian gateways (ZarinPal, IDPay) and future international providers.
// All credentials are read exclusively from server-side Deno.env secrets.
// ============================================================================

export type SupportedProvider = 'zarinpal' | 'idpay' | 'stripe';

export interface CreatePaymentInput {
  amount: number;
  currency: string;
  description: string;
  callbackUrl: string;
  orderId: string;
  userEmail?: string;
}

export interface CreatePaymentResult {
  authority: string;
  redirectUrl: string;
}

export interface VerifyPaymentInput {
  authority: string;
  expectedAmount: number;
  orderId: string;
}

export interface VerifyPaymentResult {
  verified: boolean;
  refId: string | null;
  rawStatus: string;
}

export interface PaymentProviderAdapter {
  readonly name: SupportedProvider;
  createPayment(input: CreatePaymentInput): Promise<CreatePaymentResult>;
  verifyPayment(input: VerifyPaymentInput): Promise<VerifyPaymentResult>;
}

export class ZarinPalAdapter implements PaymentProviderAdapter {
  readonly name = 'zarinpal' as const;
  private readonly merchantId: string;
  private readonly baseUrl: string;
  private readonly startPayUrl: string;

  constructor() {
    const merchantId = Deno.env.get('ZARINPAL_MERCHANT_ID');
    if (!merchantId) {
      throw new Error('ZARINPAL_MERCHANT_ID is not configured in Supabase Edge Function secrets.');
    }
    const sandbox = Deno.env.get('ZARINPAL_SANDBOX') === 'true';
    this.merchantId = merchantId;
    this.baseUrl = sandbox
      ? 'https://sandbox.zarinpal.com/pg/v4/payment'
      : 'https://api.zarinpal.com/pg/v4/payment';
    this.startPayUrl = sandbox
      ? 'https://sandbox.zarinpal.com/pg/StartPay'
      : 'https://www.zarinpal.com/pg/StartPay';
  }

  async createPayment(input: CreatePaymentInput): Promise<CreatePaymentResult> {
    const res = await fetch(`${this.baseUrl}/request.json`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        merchant_id: this.merchantId,
        amount: Math.round(input.amount),
        description: input.description,
        callback_url: input.callbackUrl,
        metadata: { email: input.userEmail, order_id: input.orderId },
      }),
    });
    const json = await res.json();
    if (!res.ok || !json?.data?.authority) {
      throw new Error(`ZarinPal createPayment failed: ${JSON.stringify(json?.errors ?? json)}`);
    }
    const authority = String(json.data.authority);
    return { authority, redirectUrl: `${this.startPayUrl}/${authority}` };
  }

  async verifyPayment(input: VerifyPaymentInput): Promise<VerifyPaymentResult> {
    const res = await fetch(`${this.baseUrl}/verify.json`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        merchant_id: this.merchantId,
        amount: Math.round(input.expectedAmount),
        authority: input.authority,
      }),
    });
    const json = await res.json();
    const code = Number(json?.data?.code ?? -1);
    const verified = code === 100 || code === 101;
    return {
      verified,
      refId: verified && json?.data?.ref_id ? String(json.data.ref_id) : null,
      rawStatus: String(code),
    };
  }
}

export class IDPayAdapter implements PaymentProviderAdapter {
  readonly name = 'idpay' as const;
  private readonly apiKey: string;
  private readonly sandbox: boolean;

  constructor() {
    const apiKey = Deno.env.get('IDPAY_API_KEY');
    if (!apiKey) {
      throw new Error('IDPAY_API_KEY is not configured in Supabase Edge Function secrets.');
    }
    this.apiKey = apiKey;
    this.sandbox = Deno.env.get('IDPAY_SANDBOX') === 'true';
  }

  async createPayment(input: CreatePaymentInput): Promise<CreatePaymentResult> {
    const res = await fetch('https://api.idpay.ir/v1.1/payment', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-API-KEY': this.apiKey,
        'X-SANDBOX': this.sandbox ? '1' : '0',
      },
      body: JSON.stringify({
        order_id: input.orderId,
        amount: Math.round(input.amount),
        mail: input.userEmail,
        desc: input.description,
        callback: input.callbackUrl,
      }),
    });
    const json = await res.json();
    if (!res.ok || !json?.id || !json?.link) {
      throw new Error(`IDPay createPayment failed: ${JSON.stringify(json)}`);
    }
    return { authority: String(json.id), redirectUrl: String(json.link) };
  }

  async verifyPayment(input: VerifyPaymentInput): Promise<VerifyPaymentResult> {
    const res = await fetch('https://api.idpay.ir/v1.1/payment/verify', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-API-KEY': this.apiKey,
        'X-SANDBOX': this.sandbox ? '1' : '0',
      },
      body: JSON.stringify({ id: input.authority, order_id: input.orderId }),
    });
    const json = await res.json();
    const status = Number(json?.status ?? -1);
    const verified = status === 100 || status === 101;
    return {
      verified,
      refId: verified && json?.track_id ? String(json.track_id) : null,
      rawStatus: String(status),
    };
  }
}

export function resolvePaymentAdapter(provider?: string): PaymentProviderAdapter {
  const active = (provider || Deno.env.get('PAYMENT_DEFAULT_PROVIDER') || 'zarinpal') as SupportedProvider;
  switch (active) {
    case 'zarinpal':
      return new ZarinPalAdapter();
    case 'idpay':
      return new IDPayAdapter();
    default:
      throw new Error(`Payment provider "${active}" is not yet configured on this server.`);
  }
}
