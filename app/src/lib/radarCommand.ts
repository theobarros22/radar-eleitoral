import { supabase } from "~/lib/supabase";
import { invokeEdgeFunction } from "~/lib/edgeHelpers";

interface ConversationMessage {
  role: "user" | "model";
  content: string;
}

interface InvokeRadarCommandArgs {
  campaignId: string;
  message: string;
  conversation: ConversationMessage[];
}

const RADAR_CACHE_PREFIX = "radar_copilot_cache_v1";
const RADAR_CACHE_TTL_MS = 5 * 60 * 1000;

function normalizeCacheKey(input: string): string {
  return input
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, " ")
    .replace(/[^\p{L}\p{N}\s]/gu, "")
    .slice(0, 180);
}

function getCacheStorageKey(campaignId: string, message: string) {
  return `${RADAR_CACHE_PREFIX}:${campaignId}:${normalizeCacheKey(message)}`;
}

export function getRadarCachedResponse(campaignId: string, message: string): string | null {
  if (typeof window === "undefined") return null;
  const raw = window.localStorage.getItem(getCacheStorageKey(campaignId, message));
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as { value?: string; createdAt?: number };
    if (!parsed?.value || !parsed.createdAt) return null;
    if (Date.now() - parsed.createdAt > RADAR_CACHE_TTL_MS) {
      window.localStorage.removeItem(getCacheStorageKey(campaignId, message));
      return null;
    }
    return parsed.value;
  } catch {
    return null;
  }
}

export function setRadarCachedResponse(campaignId: string, message: string, value: string) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      getCacheStorageKey(campaignId, message),
      JSON.stringify({ value, createdAt: Date.now() }),
    );
  } catch {
    // Cache best-effort only.
  }
}

export async function invokeRadarCommand({
  campaignId,
  message,
  conversation,
}: InvokeRadarCommandArgs): Promise<string> {
  const { data, error } = await invokeEdgeFunction("radar-command-router", {
    body: {
      campaign_id: campaignId,
      message,
      conversation,
    },
  });

  if (error) {
    throw new Error(error.message || "Falha ao acionar o roteador do Radar.");
  }

  if (data?.error) {
    throw new Error(data.error);
  }

  const text = data?.response_markdown;
  if (!text) {
    throw new Error("O roteador do Radar retornou resposta vazia.");
  }

  setRadarCachedResponse(campaignId, message, text);
  return text;
}
