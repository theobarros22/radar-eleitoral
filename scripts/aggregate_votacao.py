"""
Agrega votacao_candidato_munzona SP por partido+zona+cargo+turno.
Produz CSV limpo para import no Supabase.
"""
import csv
import collections
import sys
import os

INPUT = r"D:\PROJETO RADAR ELEITORAL\votacao_munzona\votacao_candidato_munzona_2022_SP.csv"
OUTPUT = r"D:\PROJETO RADAR ELEITORAL\votacao_zona_sp_agregado.csv"

# Key: (cd_municipio, nm_municipio, nr_zona, nr_turno, cd_cargo, ds_cargo, nr_partido, sg_partido, nm_partido)
# Value: [total_votos, num_candidatos]
agg = collections.defaultdict(lambda: [0, 0])

print(f"Lendo {INPUT}...")
total_rows = 0
skipped_transito = 0

with open(INPUT, "r", encoding="latin-1") as f:
    reader = csv.reader(f, delimiter=";", quotechar='"')
    header = next(reader)

    # Find column indices
    cols = {name: idx for idx, name in enumerate(header)}

    required = ["CD_MUNICIPIO", "NM_MUNICIPIO", "NR_ZONA", "NR_TURNO",
                 "CD_CARGO", "DS_CARGO", "NR_PARTIDO", "SG_PARTIDO", "NM_PARTIDO",
                 "QT_VOTOS_NOMINAIS", "ST_VOTO_EM_TRANSITO"]

    for col in required:
        if col not in cols:
            print(f"ERRO: coluna {col} nao encontrada! Colunas: {list(cols.keys())}")
            sys.exit(1)

    for row in reader:
        total_rows += 1

        # Skip transit votes
        if row[cols["ST_VOTO_EM_TRANSITO"]].strip('"') == "S":
            skipped_transito += 1
            continue

        try:
            votos = int(row[cols["QT_VOTOS_NOMINAIS"]].strip('"'))
        except (ValueError, IndexError):
            continue

        key = (
            row[cols["CD_MUNICIPIO"]].strip('"'),
            row[cols["NM_MUNICIPIO"]].strip('"'),
            row[cols["NR_ZONA"]].strip('"'),
            row[cols["NR_TURNO"]].strip('"'),
            row[cols["CD_CARGO"]].strip('"'),
            row[cols["DS_CARGO"]].strip('"'),
            row[cols["NR_PARTIDO"]].strip('"'),
            row[cols["SG_PARTIDO"]].strip('"'),
            row[cols["NM_PARTIDO"]].strip('"'),
        )

        agg[key][0] += votos
        agg[key][1] += 1

        if total_rows % 2000000 == 0:
            print(f"  {total_rows/1e6:.1f}M linhas processadas...")

print(f"\nTotal linhas: {total_rows:,}")
print(f"Votos em transito ignorados: {skipped_transito:,}")
print(f"Registros agregados: {len(agg):,}")

# Write output
print(f"\nEscrevendo {OUTPUT}...")
with open(OUTPUT, "w", encoding="utf-8", newline="") as f:
    writer = csv.writer(f)
    writer.writerow([
        "cd_municipio", "nm_municipio", "nr_zona", "nr_turno",
        "cd_cargo", "ds_cargo", "nr_partido", "sg_partido", "nm_partido",
        "total_votos", "total_candidatos", "sg_uf"
    ])

    for key, (votos, cands) in sorted(agg.items()):
        writer.writerow([
            key[0], key[1], key[2], key[3],
            key[4], key[5], key[6], key[7], key[8],
            votos, cands, "SP"
        ])

output_size = os.path.getsize(OUTPUT) / (1024 * 1024)
print(f"Arquivo gerado: {output_size:.2f} MB")
print("DONE")
