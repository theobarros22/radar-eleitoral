"""
Backfill de qt_votos_nominais em tse_candidatos (RJ).
Le os zips brutos do TSE (votacao_candidato_munzona) direto do D:,
agrega por (ano_eleicao, cd_cargo, nr_candidato) somando todos os
municipios/zonas/turnos, e escreve um CSV compacto na pasta do repo
pra eu pegar do lado cloud e gerar os UPDATEs no Supabase.
"""
import csv
import zipfile
import os
from collections import defaultdict

RAW_DIR = r"D:\PROJETO RADAR ELEITORAL"
OUT_DIR = r"C:\Users\Theo Barros\Claude\Projects\RADAR ELEITORAL\migration_csvs"
os.makedirs(OUT_DIR, exist_ok=True)

UF = "RJ"
JOBS = [
    (os.path.join(RAW_DIR, "votacao_candidato_munzona_2022.zip"), 2022),
    (os.path.join(RAW_DIR, "votacao_candidato_munzona_2024.zip"), 2024),
]

out_rows = []
report = []

for zip_path, ano in JOBS:
    if not os.path.exists(zip_path):
        report.append(f"AUSENTE: {zip_path}")
        continue
    agg = defaultdict(int)
    raw_count = 0
    with zipfile.ZipFile(zip_path, 'r') as z:
        rj_files = [n for n in z.namelist() if f'_{UF}.' in n and n.endswith('.csv')]
        if not rj_files:
            rj_files = [n for n in z.namelist() if UF in n and n.endswith('.csv')]
        report.append(f"{ano}: arquivos RJ encontrados: {rj_files}")
        for csv_name in rj_files:
            with z.open(csv_name) as f:
                reader = csv.DictReader(
                    (line.decode('latin-1') for line in f),
                    delimiter=';', quotechar='"'
                )
                for r in reader:
                    if r.get('ST_VOTO_EM_TRANSITO', '').strip('"') == 'S':
                        continue
                    cargo = r.get('CD_CARGO', '').strip('"')
                    nr_cand = r.get('NR_CANDIDATO', '').strip('"')
                    votos_raw = r.get('QT_VOTOS_NOMINAIS', '').strip('"')
                    if not cargo or not nr_cand or votos_raw in ('', None):
                        continue
                    try:
                        votos = int(votos_raw)
                    except ValueError:
                        continue
                    key = (ano, cargo, nr_cand)
                    agg[key] += votos
                    raw_count += 1
    report.append(f"{ano}: linhas brutas processadas = {raw_count}, candidatos agregados = {len(agg)}")
    for (ano_k, cargo, nr_cand), total in agg.items():
        out_rows.append((ano_k, UF, cargo, nr_cand, total))

out_path = os.path.join(OUT_DIR, "backfill_votos_rj.csv")
with open(out_path, "w", newline="", encoding="utf-8") as f:
    w = csv.writer(f)
    w.writerow(["ano_eleicao", "sg_uf", "cd_cargo", "nr_candidato", "total_votos"])
    w.writerows(out_rows)

report_path = os.path.join(OUT_DIR, "backfill_votos_rj_report.txt")
with open(report_path, "w", encoding="utf-8") as f:
    f.write("\n".join(report))
    f.write(f"\n\nTotal linhas de saida: {len(out_rows)}\n")

print("\n".join(report))
print(f"Total linhas de saida: {len(out_rows)}")
print(f"CSV: {out_path}")
