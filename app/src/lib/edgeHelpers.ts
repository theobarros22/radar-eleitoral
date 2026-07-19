import { supabase } from "~/lib/supabase";
import type { FunctionInvokeOptions } from "@supabase/supabase-js";

export async function invokeEdgeFunction<T = any>(
  functionName: string,
  options?: FunctionInvokeOptions
): Promise<{ data: T | null; error: Error | null }> {
  const { data, error } = await supabase.functions.invoke<T>(functionName, options);

  if (error) {
    let mensagemReal: string | undefined;
    try {
      if (error?.context?.json) {
        const body = await error.context.json();
        mensagemReal = body?.error;
      }
    } catch {
      // Ignorar se context não for JSON
    }

    if (mensagemReal?.includes("GEMINI_API_KEY")) {
      return {
        data: null,
        error: new Error("MOTOR DE IA NÃO CONFIGURADO: Chave GEMINI_API_KEY ausente nas secrets.")
      };
    } else if (error.message?.includes("Function not found") || error.status === 404) {
      return {
        data: null,
        error: new Error(`MOTOR DE IA NÃO CONFIGURADO: A função edge '${functionName}' não foi deployada.`)
      };
    } else {
      return {
        data: null,
        error: new Error(mensagemReal || error.message || `Erro desconhecido ao consultar a função ${functionName}.`)
      };
    }
  }

  return { data, error: null };
}
