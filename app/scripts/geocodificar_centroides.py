#!/usr/bin/env python3
"""
Geocodifica locais de votacao sem lat/lng usando centroides municipais do IBGE.
Busca coordenadas via API do IBGE e faz UPDATE no Supabase.

Uso: python geocodificar_centroides.py --uf PR
"""
import os, sys, time, requests, argparse
from pathlib import Path
from dotenv import load_dotenv

load_dotenv(Path(__file__).parent / ".env")

SUPABASE_URL = os.getenv("SUPABASE_URL", "https://oshiovjmopuyrxzborli.supabase.co")
SUPABASE_KEY = os.getenv("SUPABASE_SERVICE_ROLE_KEY", "")
HEADERS = {
    "apikey": SUPABASE_KEY,
    "Authorization": f"Bearer {SUPABASE_KEY}",
    "Content-Type": "application/json",
    "Prefer": "return=minimal"
}

def supabase_get(path, params=""):
    r = requests.get(f"{SUPABASE_URL}/rest/v1/{path}{params}", headers={**HEADERS, "Prefer": "count=exact"})
    r.raise_for_status()
    return r.json(), r.headers.get("content-range", "")

def supabase_patch(path, data):
    r = requests.patch(f"{SUPABASE_URL}/rest/v1/{path}", headers=HEADERS, json=data)
    return r.status_code

def buscar_centroides_ibge(uf: str) -> dict:
    """Retorna dict {cd_municipio_tse: (lat, lng, nome)} via IBGE Malha + Localidades."""
    print(f"  Buscando municipios {uf} via IBGE...")
    # Lista de municipios do estado
    r = requests.get(f"https://servicodados.ibge.gov.br/api/v1/localidades/estados/{uf}/municipios", timeout=30)
    r.raise_for_status()
    municipios = r.json()
    print(f"  {len(municipios)} municipios encontrados")

    centroides = {}
    erros = 0
    for i, mun in enumerate(municipios):
        ibge_id = mun["id"]
        nome = mun["nome"]
        # Coordenadas via malha municipal simplificada
        try:
            geo = requests.get(
                f"https://servicodados.ibge.gov.br/api/v3/malhas/municipios/{ibge_id}?formato=application/json&qualidade=minima",
                timeout=15
            )
            if geo.ok:
                coords = geo.json()
                # Pega centroide das coordenadas do polígono
                features = coords.get("features", [])
                if features:
                    geom = features[0].get("geometry", {})
                    coords_list = geom.get("coordinates", [])
                    if coords_list:
                        # Calcula centroide simples da bbox
                        flat = []
                        def flatten(c):
                            if isinstance(c[0], (int, float)):
                                flat.append(c)
                            else:
                                for item in c:
                                    flatten(item)
                        flatten(coords_list)
                        if flat:
                            lngs = [p[0] for p in flat]
                            lats = [p[1] for p in flat]
                            lat = sum(lats) / len(lats)
                            lng = sum(lngs) / len(lngs)
                            centroides[ibge_id] = (round(lat, 6), round(lng, 6), nome)
        except Exception:
            erros += 1
        if (i + 1) % 50 == 0:
            print(f"  {i+1}/{len(municipios)} processados ({erros} erros)", end="\r")
        time.sleep(0.05)  # respeita rate limit IBGE

    print(f"\n  {len(centroides)} centroides calculados | {erros} erros")
    return centroides

def mapear_codigo_tse_ibge(uf: str) -> dict:
    """Retorna {cd_municipio_tse: ibge_id} via correspondencia TSE-IBGE."""
    # Busca municipios com seu codigo TSE via Supabase
    rows, _ = supabase_get(f"tse_locais_votacao", f"?select=cd_municipio,nm_municipio&sg_uf=eq.{uf}&latitude=is.null&limit=1000")
    # Cria mapa nome -> cd_municipio_tse
    mapa_nome_tse = {}
    for r in rows:
        nm = r.get("nm_municipio", "").upper().strip()
        cd = r.get("cd_municipio")
        if nm and cd:
            mapa_nome_tse[nm] = cd
    return mapa_nome_tse

def geocodificar(uf: str):
    if not SUPABASE_KEY:
        print("ERRO: SUPABASE_SERVICE_ROLE_KEY nao configurada")
        sys.exit(1)

    print(f"\n=== Geocodificando {uf} ===")

    # Buscar centroides IBGE
    centroides_ibge = buscar_centroides_ibge(uf)

    # Buscar mapeamento nome->codigo TSE
    mapa_nome_tse = mapear_codigo_tse_ibge(uf)

    # Municipios unicos sem coords
    rows_sem, cr = supabase_get("tse_locais_votacao", f"?select=cd_municipio,nm_municipio&sg_uf=eq.{uf}&latitude=is.null&limit=5000")
    total_sem = int(cr.split("/")[-1]) if "/" in cr else len(rows_sem)
    print(f"  {total_sem} locais sem coords no Supabase")

    # Municipios unicos
    municipios_unicos = {}
    for r in rows_sem:
        cd = r.get("cd_municipio")
        nm = r.get("nm_municipio", "").upper().strip()
        if cd and cd not in municipios_unicos:
            municipios_unicos[cd] = nm

    print(f"  {len(municipios_unicos)} municipios unicos")

    # Para cada municipio, encontrar centroide via nome
    atualizados = 0
    nao_encontrados = []

    # Buscar lista IBGE para fazer matching por nome
    ibge_r = requests.get(f"https://servicodados.ibge.gov.br/api/v1/localidades/estados/{uf}/municipios", timeout=30)
    ibge_muns = ibge_r.json()
    ibge_por_nome = {m["nome"].upper(): m["id"] for m in ibge_muns}

    for cd_tse, nm in municipios_unicos.items():
        # Encontrar IBGE ID pelo nome
        ibge_id = ibge_por_nome.get(nm)
        if not ibge_id:
            # Tentativa fuzzy: remover acentos ou variações comuns
            for ibge_nm, ibge_id_cand in ibge_por_nome.items():
                if nm in ibge_nm or ibge_nm in nm:
                    ibge_id = ibge_id_cand
                    break

        if ibge_id and ibge_id in centroides_ibge:
            lat, lng, _ = centroides_ibge[ibge_id]
            # UPDATE no Supabase
            status = supabase_patch(
                f"tse_locais_votacao?sg_uf=eq.{uf}&cd_municipio=eq.{cd_tse}&latitude=is.null",
                {"latitude": lat, "longitude": lng}
            )
            if status in (200, 204):
                atualizados += 1
            print(f"  {atualizados}/{len(municipios_unicos)} | {nm} -> ({lat},{lng})", end="\r")
        else:
            nao_encontrados.append(nm)

    print(f"\n  OK {atualizados} municipios geocodificados")
    if nao_encontrados:
        print(f"  Nao encontrados ({len(nao_encontrados)}): {', '.join(nao_encontrados[:10])}")

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--ufs", nargs="+", default=["PR"])
    args = parser.parse_args()
    for uf in args.ufs:
        geocodificar(uf.upper())

if __name__ == "__main__":
    main()
