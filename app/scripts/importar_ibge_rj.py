#!/usr/bin/env python3
"""
PEDIDO 07 — Camada socioeconomica IBGE (RJ).
Popula: ibge_municipios, ibge_indicadores, municipios_correspondencia (TSE<->IBGE).
Fontes gratuitas: IBGE Localidades + SIDRA (sem chave).
Uso: py app/scripts/importar_ibge_rj.py [--uf RJ]
"""
import sys, time, argparse, unicodedata
import requests
import psycopg2
from psycopg2.extras import execute_values
from radar_secrets import RADAR_DB_URL

sys.stdout.reconfigure(encoding="utf-8")
UA = {"User-Agent": "RadarEleitoral/1.0 (importador IBGE)"}

def norm(s: str) -> str:
    s = unicodedata.normalize("NFD", s or "")
    return "".join(c for c in s if unicodedata.category(c) != "Mn").upper().strip()

def get_json(url, tries=3):
    for i in range(tries):
        try:
            r = requests.get(url, headers=UA, timeout=30)
            r.raise_for_status()
            return r.json()
        except Exception as e:
            if i == tries - 1:
                raise
            print(f"  retry {i+1}: {e}")
            time.sleep(5)

def sidra_por_municipio(tabela, variavel, periodo, uf):
    """Retorna {cd_ibge: valor} de uma tabela SIDRA para todos municipios da UF."""
    url = (f"https://apisidra.ibge.gov.br/values/t/{tabela}/n6/in%20n3%20{uf}"
           f"/v/{variavel}/p/{periodo}?formato=json")
    data = get_json(url)
    out = {}
    for row in data[1:]:  # linha 0 = cabecalho
        try:
            cd = int(row["D1C"]); v = row["V"]
            if v not in (None, "...", "-", "X"):
                out[cd] = float(v)
        except Exception:
            continue
    return out

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--uf", default="RJ")
    args = ap.parse_args()
    uf = args.uf.upper()
    uf_ibge = {"RJ": 33, "PR": 41, "SP": 35, "MG": 31}[uf]

    print(f"[1/5] Municipios {uf} via IBGE Localidades...")
    muns = get_json(f"https://servicodados.ibge.gov.br/api/v1/localidades/estados/{uf}/municipios")
    print(f"  {len(muns)} municipios")

    print("[2/5] SIDRA: populacao estimada (t6579/2024)...")
    pop = sidra_por_municipio(6579, 9324, 2024, uf_ibge)
    print(f"  {len(pop)} valores")

    print("[3/5] SIDRA: PIB total (t5938 v37, 2021) — per capita calculado com pop...")
    time.sleep(2)
    pib_total = sidra_por_municipio(5938, 37, 2021, uf_ibge)  # Mil Reais
    pib_pc = {}
    for cd, v in pib_total.items():
        if pop.get(cd):
            pib_pc[cd] = round(v * 1000.0 / pop[cd], 2)  # aproximacao: PIB 2021 / pop 2024
    print(f"  {len(pib_pc)} valores")

    print("[4/5] Areas municipais (IBGE)...")
    areas = {}
    try:
        area_data = get_json(f"https://servicodados.ibge.gov.br/api/v3/agregados/1301/periodos/2010/variaveis/615?localidades=N6[N3[{uf_ibge}]]")
        for s in area_data[0]["resultados"][0]["series"]:
            try:
                areas[int(s["localidade"]["id"])] = float(list(s["serie"].values())[0])
            except Exception:
                continue
    except Exception as e:
        print(f"  areas indisponiveis ({e}) — densidade ficara nula")
    print(f"  {len(areas)} areas")

    conn = psycopg2.connect(RADAR_DB_URL)
    conn.autocommit = False
    cur = conn.cursor()

    print("[5/5] Gravando no banco...")
    rows_mun, rows_ind = [], []
    for m in muns:
        cd = m["id"]
        micro = (m.get("microrregiao") or {})
        meso = (micro.get("mesorregiao") or {})
        p = pop.get(cd); a = areas.get(cd)
        dens = round(p / a, 2) if (p and a) else None
        rows_mun.append((cd, m["nome"], uf, meso.get("id"), meso.get("nome"),
                         micro.get("id"), micro.get("nome"),
                         int(p) if p else None, a))
        rows_ind.append((cd, 2024, pib_pc.get(cd), dens, int(p) if p else None))

    execute_values(cur, """
        INSERT INTO ibge_municipios (cd_municipio_ibge, nm_municipio, sg_uf,
            cd_mesorregiao, nm_mesorregiao, cd_microrregiao, nm_microrregiao,
            populacao, area_km2)
        VALUES %s
        ON CONFLICT (cd_municipio_ibge) DO UPDATE SET
            populacao = EXCLUDED.populacao, area_km2 = EXCLUDED.area_km2,
            nm_mesorregiao = EXCLUDED.nm_mesorregiao""", rows_mun)
    print(f"  ibge_municipios: {len(rows_mun)}")

    cur.execute("DELETE FROM ibge_indicadores WHERE ano=2024 AND cd_municipio_ibge IN (SELECT cd_municipio_ibge FROM ibge_municipios WHERE sg_uf=%s)", (uf,))
    execute_values(cur, """
        INSERT INTO ibge_indicadores (cd_municipio_ibge, ano, pib_per_capita,
            densidade_demografica, populacao_estimada)
        VALUES %s""", rows_ind)
    print(f"  ibge_indicadores: {len(rows_ind)}")

    # De-para TSE <-> IBGE por nome normalizado dentro da UF
    cur.execute("SELECT DISTINCT cd_municipio, nm_municipio FROM tse_locais_votacao WHERE sg_uf=%s", (uf,))
    tse = cur.fetchall()
    ibge_por_nome = {norm(m["nome"]): m["id"] for m in muns}
    rows_corr, sem_match = [], []
    for cd_tse, nm in tse:
        cd_ibge = ibge_por_nome.get(norm(nm))
        if cd_ibge:
            rows_corr.append((cd_tse, cd_ibge, nm, uf))
        else:
            sem_match.append(nm)
    if rows_corr:
        execute_values(cur, """
            INSERT INTO municipios_correspondencia (cd_municipio_tse, cd_municipio_ibge, nm_municipio, sg_uf)
            VALUES %s ON CONFLICT (cd_municipio_tse, sg_uf) DO UPDATE SET cd_municipio_ibge = EXCLUDED.cd_municipio_ibge""", rows_corr)
    print(f"  municipios_correspondencia: {len(rows_corr)} | sem match: {len(sem_match)} {sem_match[:5]}")

    conn.commit()
    cur.close(); conn.close()
    print("CONCLUIDO.")

if __name__ == "__main__":
    main()
