export type UsageMetric =
  | "ai_requests"
  | "news_scans"
  | "reports"
  | "score_recalculations";

export async function consumeUsage(
  client: any,
  campaignId: string,
  metric: UsageMetric,
  amount = 1,
) {
  const { data, error } = await client.rpc("consume_campaign_usage", {
    p_campaign_id: campaignId,
    p_metric: metric,
    p_amount: amount,
  });

  if (error) throw new Error(`Falha ao validar limite: ${error.message}`);

  const usage = data?.[0];
  if (!usage?.allowed) {
    const limit = usage?.limit_value ?? 0;
    throw new Error(`Limite mensal de ${metric} atingido (${limit}).`);
  }

  return usage;
}
