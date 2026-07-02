import { createHash, randomBytes } from "node:crypto";

const email = process.argv[2]?.trim().toLowerCase();
const campaignId = process.argv[3]?.trim();
const role = process.argv[4]?.trim() || "leitura";
const allowedRoles = ["admin", "coordenador", "juridico", "marketing", "trafego", "equipe_rua", "leitura", "partido"];
if (!email || !campaignId || !allowedRoles.includes(role)) {
  console.error("Uso: node scripts/generate-access-key.mjs cliente@email.com CAMPANHA_UUID [role]");
  process.exit(1);
}

const key = `RADAR-${randomBytes(24).toString("base64url")}`;
const hash = createHash("sha256").update(key).digest("hex");
const safeEmail = email.replaceAll("'", "''");
const safeCampaignId = campaignId.replaceAll("'", "''");
const safeRole = role.replaceAll("'", "''");

console.log("\nCHAVE PARA ENVIAR AO CLIENTE (exibida somente agora):");
console.log(key);
console.log("\nSQL PARA EXECUTAR NO SUPABASE:");
console.log(`INSERT INTO access_keys (code_hash, email, campaign_id, role) VALUES ('${hash}', '${safeEmail}', '${safeCampaignId}', '${safeRole}');`);
