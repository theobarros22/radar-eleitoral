type AccessEmailInput = {
  accessKey: string;
  checkoutUrl?: string | null;
  durationDays: number;
  email: string;
  planName: string;
};

function escapeHtml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function renderAccessEmail(input: AccessEmailInput) {
  const loginUrl = Deno.env.get("PAYMENT_SUCCESS_URL") ?? "https://radareleitoral.ia.br/login?mode=activate";
  const supportEmail = Deno.env.get("PAYMENT_SUPPORT_EMAIL") ?? "contato@sinalverde.ia.br";

  return `
    <div style="background:#041109;padding:32px 16px;font-family:Arial,sans-serif;color:#e7f8ed">
      <div style="max-width:640px;margin:0 auto;background:#08180f;border:1px solid #193525;border-radius:16px;padding:32px">
        <p style="margin:0 0 8px;color:#58ff3a;font-size:12px;letter-spacing:.12em;text-transform:uppercase">Radar Eleitoral</p>
        <h1 style="margin:0 0 16px;font-size:28px;line-height:1.1">Pagamento confirmado</h1>
        <p style="margin:0 0 16px;color:#b7d0c0">
          Seu acesso ao plano <strong>${escapeHtml(input.planName)}</strong> foi liberado.
        </p>
        <p style="margin:0 0 8px;color:#b7d0c0">Chave de acesso:</p>
        <div style="margin:0 0 20px;padding:18px;border-radius:12px;background:#021007;border:1px solid #2f5d42;font-size:24px;font-weight:700;letter-spacing:.08em;color:#58ff3a;text-align:center">
          ${escapeHtml(input.accessKey)}
        </div>
        <p style="margin:0 0 8px;color:#b7d0c0">Como ativar:</p>
        <ol style="margin:0 0 24px;padding-left:20px;color:#dceee3">
          <li>Acesse o portal de ativação.</li>
          <li>Informe o mesmo e-mail usado na compra.</li>
          <li>Defina sua senha e cole a chave acima.</li>
        </ol>
        <a href="${escapeHtml(loginUrl)}" style="display:inline-block;padding:14px 22px;border-radius:10px;background:#58ff3a;color:#021007;text-decoration:none;font-weight:700">
          Ativar acesso agora
        </a>
        <p style="margin:24px 0 0;color:#8fb09d;font-size:13px">
          Vigência da licença: ${input.durationDays} dias.
          ${input.checkoutUrl ? `Seu checkout Asaas: <a href="${escapeHtml(input.checkoutUrl)}" style="color:#58ff3a">abrir fatura</a>.` : ""}
        </p>
        <p style="margin:16px 0 0;color:#6f9180;font-size:12px">
          Se precisar de suporte, responda este e-mail ou fale com ${escapeHtml(supportEmail)}.
        </p>
      </div>
    </div>
  `;
}

export async function sendPaymentAccessEmail(input: AccessEmailInput) {
  const apiKey = Deno.env.get("RESEND_API_KEY");
  if (!apiKey) {
    return { ok: false as const, skipped: true as const, reason: "RESEND_API_KEY nao configurada" };
  }

  const from = Deno.env.get("PAYMENT_FROM_EMAIL") ?? "Radar Eleitoral <onboarding@resend.dev>";
  const subject = `Radar Eleitoral: sua chave de acesso foi liberada`;

  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from,
      to: [input.email],
      subject,
      html: renderAccessEmail(input),
    }),
  });

  const text = await response.text();
  const payload = text ? JSON.parse(text) : {};

  if (!response.ok) {
    throw new Error(payload?.message ?? "Falha ao enviar email transacional");
  }

  return { ok: true as const, id: payload?.id ?? null };
}
