"""
Geocodifica tse_locais_votacao usando centroides IBGE por municipio.
Estrategia: TSE cd_municipio -> IBGE codigo_ibge -> lat/lng centroide.
"""
from radar_secrets import RADAR_DB_PASSWORD
import psycopg2, csv, io, time, sys, os
from urllib.request import urlopen

sys.stdout.reconfigure(encoding='utf-8')
LOG = "C:\\temp\\geocod_progress.txt"

def log(msg):
    ts = time.strftime("%H:%M:%S")
    line = f"[{ts}] {msg}"
    print(line)
    with open(LOG, "a", encoding="utf-8") as f:
        f.write(line + "\n")

try:
    # 1. Baixar correspondencia TSE <-> IBGE
    log("Baixando correspondencia TSE-IBGE...")
    url_corr = "https://raw.githubusercontent.com/betafcc/Municipios-Brasileiros-TSE/master/municipios_brasileiros_tse.csv"
    resp = urlopen(url_corr)
    corr_text = resp.read().decode("utf-8")
    reader = csv.DictReader(io.StringIO(corr_text))
    # codigo_tse -> codigo_ibge
    tse_to_ibge = {}
    for row in reader:
        tse_to_ibge[int(row["codigo_tse"])] = int(row["codigo_ibge"])
    log(f"  {len(tse_to_ibge)} municipios mapeados TSE->IBGE")

    # 2. Baixar coordenadas IBGE
    log("Baixando coordenadas IBGE...")
    url_ibge = "https://raw.githubusercontent.com/kelvins/municipios-brasileiros/main/csv/municipios.csv"
    resp = urlopen(url_ibge)
    ibge_text = resp.read().decode("utf-8")
    reader = csv.DictReader(io.StringIO(ibge_text))
    # codigo_ibge -> (lat, lng)
    ibge_coords = {}
    for row in reader:
        try:
            ibge_coords[int(row["codigo_ibge"])] = (
                float(row["latitude"]),
                float(row["longitude"])
            )
        except (ValueError, KeyError):
            pass
    log(f"  {len(ibge_coords)} municipios com coordenadas IBGE")

    # 3. Montar mapa final: cd_municipio (TSE) -> (lat, lng)
    cd_to_coords = {}
    missing = []
    for cd_tse, cd_ibge in tse_to_ibge.items():
        if cd_ibge in ibge_coords:
            cd_to_coords[cd_tse] = ibge_coords[cd_ibge]
        else:
            missing.append((cd_tse, cd_ibge))
    log(f"  {len(cd_to_coords)} municipios com coordenadas prontas")
    if missing:
        log(f"  {len(missing)} municipios sem coordenadas IBGE")

    # 4. Conectar ao Supabase
    log("Conectando ao Supabase...")
    conn = psycopg2.connect(
        host="db.oshiovjmopuyrxzborli.supabase.co",
        port=5432, dbname="postgres", user="postgres",
        password=RADAR_DB_PASSWORD, connect_timeout=60
    )
    conn.autocommit = True
    cur = conn.cursor()
    log("  Conectado!")

    # 5. Verificar quantos locais precisam de geocodificacao
    cur.execute("SELECT COUNT(*) FROM tse_locais_votacao WHERE latitude IS NULL OR longitude IS NULL")
    null_count = cur.fetchone()[0]
    log(f"  {null_count} locais com lat/lng NULL")

    # 6. Buscar cd_municipio distintos nos locais
    cur.execute("SELECT DISTINCT cd_municipio FROM tse_locais_votacao ORDER BY 1")
    cd_munis = [r[0] for r in cur.fetchall()]
    log(f"  {len(cd_munis)} municipios distintos nos locais")

    # 7. Verificar cobertura
    covered = [cd for cd in cd_munis if cd in cd_to_coords]
    not_covered = [cd for cd in cd_munis if cd not in cd_to_coords]
    log(f"  Cobertura: {len(covered)}/{len(cd_munis)} ({100*len(covered)/len(cd_munis):.1f}%)")
    if not_covered:
        log(f"  SEM cobertura: {not_covered[:20]}...")

    # 8. Atualizar em batch por municipio
    log("Iniciando UPDATE por municipio...")
    total_updated = 0
    t0 = time.time()
    for i, cd in enumerate(covered):
        lat, lng = cd_to_coords[cd]
        cur.execute("""
            UPDATE tse_locais_votacao
            SET latitude = %s, longitude = %s
            WHERE cd_municipio = %s AND (latitude IS NULL OR longitude IS NULL)
        """, (lat, lng, cd))
        rows = cur.rowcount
        total_updated += rows
        if (i + 1) % 50 == 0 or i == len(covered) - 1:
            elapsed = time.time() - t0
            log(f"  {i+1}/{len(covered)} municipios | {total_updated} locais atualizados | {elapsed:.1f}s")

    # 9. Verificar resultado
    cur.execute("SELECT COUNT(*) FROM tse_locais_votacao WHERE latitude IS NOT NULL AND longitude IS NOT NULL")
    geocoded = cur.fetchone()[0]
    cur.execute("SELECT COUNT(*) FROM tse_locais_votacao WHERE latitude IS NULL OR longitude IS NULL")
    still_null = cur.fetchone()[0]
    cur.execute("SELECT COUNT(*) FROM tse_locais_votacao")
    total = cur.fetchone()[0]

    log(f"\n=== RESULTADO ===")
    log(f"Total locais: {total}")
    log(f"Geocodificados: {geocoded} ({100*geocoded/total:.1f}%)")
    log(f"Ainda NULL: {still_null}")
    log(f"Total atualizados agora: {total_updated}")

    # 10. Verificar se trigger geo funciona
    cur.execute("""
        SELECT COUNT(*) FROM tse_locais_votacao
        WHERE latitude IS NOT NULL AND geo IS NOT NULL
    """)
    with_geo = cur.fetchone()[0]
    log(f"Com coluna geo preenchida: {with_geo}")

    # 11. Amostra
    cur.execute("""
        SELECT nm_municipio, latitude, longitude, geo IS NOT NULL as has_geo
        FROM tse_locais_votacao
        WHERE latitude IS NOT NULL
        LIMIT 5
    """)
    log("\nAmostra:")
    for row in cur.fetchall():
        log(f"  {row[0]}: lat={row[1]}, lng={row[2]}, geo={row[3]}")

    conn.close()
    log("\nDONE!")

except Exception as e:
    log(f"ERROR: {e}")
    import traceback
    log(traceback.format_exc())
