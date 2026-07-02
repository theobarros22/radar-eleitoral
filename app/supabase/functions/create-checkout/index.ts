import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { corsHeaders } from "../_shared/cors.ts";

type Plan = {
  name: string;
  description: string;
  amountCents: number;
  billingPeriod: "one_time" | "quarterly";
  durationDays: number;
  limits: Record<string, number>;
};

const PLANS: Record<string, Plan> = {
  diagnostico_express: {
    name: "Diagnostico Express Radar Eleitoral",
    description: "Diagnostico estrategico inicial do Radar Eleitoral.",
    amountCents: 99700,
    billingPeriod: "one_time",
    durationDays: 14,
    limits: {
      users: 1,
      campaigns: 1,
      municipalities: 3,
      reports: 1,
      ai_requests: 20,
      news_scans: 3,
      score_recalculations: 10,
    },
  },
  radar_starter: {
    name: "Radar Starter Trimestral",
    description: "Licenca de 90 dias do Radar Eleitoral Starter.",
    amountCents: 449700,
    billingPeriod: "quarterly",
    durationDays: 90,
    limits: {
      users: 3,
      campaigns: 1,
      municipalities: 15,
      reports: 12,
      ai_requests: 300,
      news_scans: 30,
      score_recalculations: 200,
    },
  },
  radar_campanha: {
    name: "Radar Campanha Trimestral",
    description: "Licenca de 90 dias do Radar Eleitoral Campanha.",
    amountCents: 899700,
    billingPeriod: "quarterly",
    durationDays: 90,
    limits: {
      users: 8,
      campaigns: 1,
      municipalities: 75,
      reports: 36,
      ai_requests: 1200,
      news_scans: 90,
      score_recalculations: 800,
    },
  },
  war_room: {
    name: "Radar War Room Trimestral",
    description: "Licenca de 90 dias do Radar War Room.",
    amountCents: 1499700,
    billingPeriod: "quarterly",
    durationDays: 90,
    limits: {
      users: 15,
      campaigns: 2,
      municipalities: 200,
      reports: 90,
      ai_requests: 3000,
      news_scans: 270,
      score_recalculations: 2000,
    },
  },
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

function normalizeEmail(email: unknown) {
  return String(email ?? "").trim().toLowerCase();
}

function normalizePhone(phone: unknown) {
  const digits = String(phone ?? "").replace(/\D/g, "");
  return digits || undefined;
}

async function asaasFetch(path: string, init: RequestInit) {
  const baseUrl = Deno.env.get("ASAAS_API_URL") ?? "https://sandbox.asaas.com/api/v3";
  const apiKey = Deno.env.get("ASAAS_API_KEY");
  if (!apiKey) throw new Error("ASAAS_API_KEY nao configurada");

  const response = await fetch(`${baseUrl}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      "access_token": apiKey,
      ...(init.headers ?? {}),
    },
  });

  const text = await response.text();
  const data = text ? JSON.parse(text) : {};
  if (!response.ok) {
    throw new Error(data?.errors?.[0]?.description ?? data?.message ?? "Falha na API Asaas");
  }
  return data;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Metodo nao permitido" }, 405);

  const admin = createClient(
    Deno.env.get("SUPABASE_URL")!,
    (Deno.env.get("SB_SECRET_KEY") ?? Deno.env.get("SUPABASE_SERVICE_ROLE_KEY"))!,
  );

  try {
    const body = await req.json();
    const email = normalizeEmail(body.email);
    const planCode = String(body.plan_code ?? body.planCode ?? "").trim();
    const plan = PLANS[planCode];
    if (!email || !email.includes("@")) return json({ error: "E-mail invalido" }, 400);
    if (!plan) return json({ error: "Plano invalido" }, 400);

    const successUrl = String(body.success_url ?? Deno.env.get("PAYMENT_SUCCESS_URL") ?? "https://radareleitoral.ia.br/login?mode=activate");
    const dueDate = new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

    const normalizedPhone = normalizePhone(body.phone);

    const { data: existingCustomer } = await admin
      .from("payment_customers")
      .select("id, provider_customer_id")
      .eq("provider", "asaas")
      .eq("email", email)
      .maybeSingle();

    let customer = null;
    let providerCustomerId = existingCustomer?.provider_customer_id ?? null;

    if (providerCustomerId) {
      customer = { id: providerCustomerId };
    } else {
      customer = await asaasFetch("/customers", {
        method: "POST",
        body: JSON.stringify({
          name: body.name ?? email,
          email,
          mobilePhone: normalizedPhone,
        }),
      });
      providerCustomerId = customer.id;
    }

    const { data: localCustomer, error: customerError } = await admin
      .from("payment_customers")
      .upsert(
        {
          id: existingCustomer?.id,
          email,
          name: body.name ?? null,
          phone: normalizedPhone ?? null,
          provider: "asaas",
          provider_customer_id: providerCustomerId,
          raw_payload: customer,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "provider,email" },
      )
      .select("id")
      .single();
    if (customerError) throw customerError;

    const paymentPayload = {
      customer: providerCustomerId,
      billingType: "UNDEFINED",
      value: plan.amountCents / 100,
      dueDate,
      description: plan.description,
      externalReference: `${planCode}:${email}:${crypto.randomUUID()}`,
    };

    const payment = await asaasFetch("/payments", {
      method: "POST",
      body: JSON.stringify(paymentPayload),
    });

    const checkoutUrl = payment.invoiceUrl ?? payment.bankSlipUrl ?? payment.transactionReceiptUrl ?? successUrl;
    const { data: order, error: orderError } = await admin
      .from("payment_orders")
      .insert({
        customer_id: localCustomer.id,
        email,
        product: "radar_eleitoral",
        plan_code: planCode,
        billing_type: "UNDEFINED",
        provider: "asaas",
        provider_customer_id: providerCustomerId,
        provider_payment_id: payment.id,
        checkout_url: checkoutUrl,
        amount_cents: plan.amountCents,
        currency: "BRL",
        billing_period: plan.billingPeriod,
        duration_days: plan.durationDays,
        plan_snapshot: {
          name: plan.name,
          description: plan.description,
          billing_period: plan.billingPeriod,
          duration_days: plan.durationDays,
          limits: plan.limits,
        },
        status: "created",
        expires_at: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
        raw_payload: payment,
      })
      .select("id")
      .single();
    if (orderError) throw orderError;

    await admin.from("audit_logs").insert({
      acao: "payment:create_checkout",
      tabela: "payment_orders",
      registro_id: order.id,
      dados_novos: { email, plan_code: planCode, provider_payment_id: payment.id },
    });

    return json({
      ok: true,
      order_id: order.id,
      checkout_url: checkoutUrl,
      provider_payment_id: payment.id,
    });
  } catch (error) {
    return json({ error: error instanceof Error ? error.message : "Falha ao criar checkout" }, 500);
  }
});
