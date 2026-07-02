import csv

with open(r"D:\PROJETO RADAR ELEITORAL\votacao_zona_sp_agregado.csv", "r", encoding="utf-8") as f:
    reader = csv.DictReader(f)
    rows = list(reader)

print(f"Total registros: {len(rows)}")
print(f"Municipios: {len(set(r['cd_municipio'] for r in rows))}")
print(f"Zonas unicas: {len(set((r['cd_municipio'], r['nr_zona']) for r in rows))}")
print(f"Partidos: {len(set(r['sg_partido'] for r in rows))}")
print(f"Cargos: {set(r['ds_cargo'] for r in rows)}")
print(f"Turnos: {set(r['nr_turno'] for r in rows)}")

total = sum(int(r["total_votos"]) for r in rows)
print(f"\nTotal votos: {total:,}")

# Top partidos by total votes
from collections import Counter
partido_votos = Counter()
for r in rows:
    partido_votos[r["sg_partido"]] += int(r["total_votos"])
print("\nTop 10 partidos:")
for p, v in partido_votos.most_common(10):
    print(f"  {p}: {v:,}")

# Sample rows
print("\nAmostra:")
for r in rows[:3]:
    print(f"  {r['nm_municipio']} Z{r['nr_zona']} | {r['sg_partido']} | {r['ds_cargo']} | {r['total_votos']} votos")
