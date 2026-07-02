import csv
import collections
import sys

CSV_PATH = r"D:\PROJETO RADAR ELEITORAL\votacao_secao_SP\votacao_secao_2022_SP.csv"

cargo_counter = collections.Counter()
turno_counter = collections.Counter()
mun_counter = collections.Counter()
total = 0

with open(CSV_PATH, "r", encoding="latin-1") as f:
    reader = csv.reader(f, delimiter=";", quotechar='"')
    header = next(reader)
    print("HEADER:", ";".join(header))

    cargo_idx = header.index("CD_CARGO")
    ds_cargo_idx = header.index("DS_CARGO")
    turno_idx = header.index("NR_TURNO")
    mun_idx = header.index("NM_MUNICIPIO")

    for row in reader:
        total += 1
        cargo_counter[f"{row[cargo_idx]}={row[ds_cargo_idx]}"] += 1
        turno_counter[row[turno_idx]] += 1
        mun_counter[row[mun_idx]] += 1
        if total % 5000000 == 0:
            print(f"{total/1e6:.1f}M linhas...", flush=True)

print(f"\nTotal: {total:,} linhas")
print(f"\nCargos:")
for k, v in cargo_counter.most_common():
    print(f"  {k}: {v:,}")
print(f"\nTurnos:")
for k, v in turno_counter.most_common():
    print(f"  Turno {k}: {v:,}")
print(f"\nMunicipios unicos: {len(mun_counter)}")
print(f"Top 5 municipios:")
for k, v in mun_counter.most_common(5):
    print(f"  {k}: {v:,}")
