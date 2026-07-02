#!/usr/bin/env python3
"""
Geocodificação robusta com checkpoint — pode ser interrompida e retomada.
Usa centroides do IBGE para municípios PR.
Salva progresso em geocod_checkpoint.json.

Uso:
  python geocodificar_pr_checkpoint.py          # retoma do checkpoint
  python geocodificar_pr_checkpoint.py --reset  # reinicia do zero
"""
import os, sys, json, time, requests, argparse
from pathlib import Path

sys.stdout.reconfigure(encoding='utf-8')

try:
    from supabase import create_client
    from dotenv import load_dotenv
except ImportError:
    os.system("pip install supabase python-dotenv --break-system-packages -q")
    from supabase import create_client
    from dotenv import load_dotenv

load_dotenv(Path(__file__).parent / ".env")
SUPABASE_URL = os.getenv("SUPABASE_URL", "https://oshiovjmopuyrxzborli.supabase.co")
SUPABASE_KEY = os.getenv("SUPABASE_SERVICE_ROLE_KEY", "")

CHECKPOINT_FILE = Path(__file__).parent / "geocod_checkpoint.json"
BATCH_SIZE = 50
DELAY_IBGE = 0.3  # segundos entre chamadas IBGE

# ── IBGE Localidades API ──────────────────────────────────────
def buscar_centroide_ibge(cd_municipio: int) -> tuple[float, float] | None:
    """Busca centroide via API do IBGE."""
    url = f"https://servicodados.ibge.gov.br/api/v1/localidades/municipios/{cd_municipio}"
    try:
        r = requests.get(url, timeout=8)
        if r.status_code != 200:
            return None
        data = r.json()
        lat = data.get("centroide", {}).get("latitude") or data.get("latitude")
        lng = data.get("centroide", {}).get("longitude") or data.get("longitude")
        if lat and lng:
            return float(lat), float(lng)
        return None
    except Exception:
        return None

def buscar_nome_nominatim(nm_municipio: str) -> tuple[float, float] | None:
    """Fallback: Nominatim OpenStreetMap."""
    query = f"{nm_municipio}, Paraná, Brasil"
    url = "https://nominatim.openstreetmap.org/search"
    params = {"q": query, "format": "json", "limit": 1, "countrycodes": "br"}
    headers = {"User-Agent": "RadarEleitoral/1.0 (theobarrosfotografo@gmail.com)"}
    try:
        r = requests.get(url, params=params, headers=headers, timeout=8)
        if r.status_code != 200: return None
        results = r.json()
        if results:
            return float(results[0]["lat"]), float(results[0]["lon"])
        return None
    except Exception:
        return None

# ── Checkpoint ────────────────────────────────────────────────
def load_checkpoint() -> dict:
    if CHECKPOINT_FILE.exists():
        return json.loads(CHECKPOINT_FILE.read_text(encoding="utf-8"))
    return {"processados": [], "falhas": [], "total": 0}

def save_checkpoint(data: dict):
    CHECKPOINT_FILE.write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8")

# ── Main ──────────────────────────────────────────────────────
def geocodificar(reset=False):
    sb = create_client(SUPABASE_URL, SUPABASE_KEY)

    chk = {} if reset else load_checkpoint()
    processados = set(chk.get("processados", []))
    falhas      = set(chk.get("falhas", []))

    print("Buscando locais sem coordenadas...")

    # Busca cd_municipio únicos sem coordenadas
    r = sb.table("tse_locais_votacao") \
        .select("cd_municipio,nm_municipio") \
        .eq("sg_uf", "PR") \
        .is_("latitude", "null") \
        .execute()

    todos = r.data or []
    # Deduplicar por cd_municipio
    municipios = {}
    for row in todos:
        cd = row["cd_municipio"]
        if cd not in municipios:
            municipios[cd] = row["nm_municipio"] or ""

    pendentes = {cd: nm for cd, nm in municipios.items()
                 if cd not in processados and cd not in falhas}

    print(f"Total sem coords: {len(municipios)} | Pendentes: {len(pendentes)} | Já feitos: {len(processados)} | Falhas: {len(falhas)}")

    if not pendentes:
        print("✅ Todos os municípios já geocodificados!")
        return

    ok = 0
    erro = 0
    total_pendentes = len(pendentes)

    for i, (cd_municipio, nm_municipio) in enumerate(pendentes.items(), 1):
        print(f"  [{i}/{total_pendentes}] {nm_municipio} ({cd_municipio})...", end=" ", flush=True)

        # 1. Tenta IBGE
        coords = buscar_centroide_ibge(cd_municipio)
        fonte = "IBGE"

        if not coords and nm_municipio:
            time.sleep(DELAY_IBGE)
            coords = buscar_nome_nominatim(nm_municipio)
            fonte = "Nominatim"

        if coords:
            lat, lng = coords
            print(f"✅ {lat:.4f}, {lng:.4f} [{fonte}]")

            # Atualiza TODOS os locais do município
            sb.table("tse_locais_votacao").update({
                "latitude": lat,
                "longitude": lng,
            }).eq("cd_municipio", cd_municipio).eq("sg_uf", "PR").execute()

            processados.add(cd_municipio)
            ok += 1
        else:
            print("❌ Não encontrado")
            falhas.add(cd_municipio)
            erro += 1

        # Salvar checkpoint a cada 10 municípios
        if i % 10 == 0:
            save_checkpoint({
                "processados": list(processados),
                "falhas": list(falhas),
                "total": len(municipios),
                "ultima_atualizacao": time.strftime("%Y-%m-%d %H:%M:%S"),
            })
            print(f"    💾 Checkpoint salvo ({ok} ok, {erro} erros)")

        time.sleep(DELAY_IBGE)

    # Checkpoint final
    save_checkpoint({
        "processados": list(processados),
        "falhas": list(falhas),
        "total": len(municipios),
        "ultima_atualizacao": time.strftime("%Y-%m-%d %H:%M:%S"),
    })

    print(f"\n✅ Geocodificação concluída: {ok} municípios | {erro} falhas")
    print(f"💾 Checkpoint: {CHECKPOINT_FILE}")

    if falhas:
        print(f"\nMunicípios sem coords ({len(falhas)}): {sorted(falhas)[:10]}...")

def main():
    parser = argparse.ArgumentParser(description="Geocodificação PR com checkpoint")
    parser.add_argument("--reset", action="store_true", help="Reinicia do zero")
    args = parser.parse_args()

    print(f"=== GEOCODIFICAÇÃO PR · {time.strftime('%d/%m/%Y %H:%M:%S')} ===")
    geocodificar(reset=args.reset)

if __name__ == "__main__":
    main()
