// ============================================================
// HELPERS DE ERRO DE DB — Radar Eleitoral
// Mata a classe de bug "query falha silenciosamente e cai em fallback"
// (caso nm_municipio em varrer-noticias, 17/07/2026).
// Regra: NENHUMA query supabase-js dentro de edge function pode ignorar
// res.error. Use mustData() quando o dado e obrigatorio, checkError()
// quando a query e opcional mas o erro precisa aparecer no log.
// ============================================================

type QueryResult<T> = { data: T | null; error: { message: string } | null };

// Lanca erro se a query falhou OU retornou vazio. Use para dados obrigatorios.
export function mustData<T>(res: QueryResult<T>, ctx: string): T {
  if (res.error) throw new Error(`[db:${ctx}] ${res.error.message}`);
  if (res.data == null) throw new Error(`[db:${ctx}] query retornou vazio`);
  return res.data;
}

// Loga o erro (sem lancar) e retorna o data (podendo ser null).
// Use para queries opcionais onde fallback e aceitavel — mas o erro
// NUNCA pode ser invisivel.
export function checkError<T>(res: QueryResult<T>, ctx: string): T | null {
  if (res.error) console.error(`[db:${ctx}] ${res.error.message}`);
  return res.data;
}
