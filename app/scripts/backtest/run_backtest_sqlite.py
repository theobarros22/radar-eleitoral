"""
Backtest de PERSISTÊNCIA GEOGRÁFICA DO BLOCO — fonte SQLite local (dados reais SP).
Treino: 2022 Deputado Federal SP. Validação: 2024 Vereador SP. Leak-free (anos distintos).
Testa a premissa central do v0: geografia do bloco persiste entre ciclos/cargos proporcionais.
Reusa metrics.py do harness oficial.
"""
import sqlite3, sys, numpy as np, pandas as pd
sys.path.insert(0, "/sessions/ecstatic-nice-sagan/mnt/RADAR ELEITORAL/app/scripts/backtest")
import metrics as M

DB = "/sessions/ecstatic-nice-sagan/mnt/RADAR ELEITORAL/radar_eleitoral.db"
BLOCO = ("SOLIDARIEDADE","PODE","PODEMOS","REPUBLICANOS","MDB","PSD","PP","PROGRESSISTAS",
         "PSDB","PATRIOTA","CIDADANIA","AVANTE","PRD","PSC","PTB","DC","AGIR","PMB","PMN","PROS")

def share_bloco(con, ano, cargo):
    q = """
      WITH v AS (SELECT cd_municipio, sg_partido, SUM(qt_votos) votos
                 FROM votacao_secao
                 WHERE sg_uf='SP' AND ano_eleicao=? AND ds_cargo=? AND qt_votos>0 AND cd_municipio IS NOT NULL
                 GROUP BY cd_municipio, sg_partido),
           tot AS (SELECT cd_municipio, SUM(votos) v FROM v GROUP BY cd_municipio),
           b AS (SELECT cd_municipio, SUM(votos) vb FROM v WHERE sg_partido IN (%s) GROUP BY cd_municipio)
      SELECT t.cd_municipio, t.v votos_validos, COALESCE(b.vb,0) votos_bloco,
             CAST(COALESCE(b.vb,0) AS FLOAT)/t.v share
      FROM tot t LEFT JOIN b USING(cd_municipio) WHERE t.v>0
    """ % ",".join("?"*len(BLOCO))
    return pd.read_sql(q, con, params=[ano,cargo,*BLOCO])

def eleitorado(con, ano):
    return pd.read_sql("SELECT cd_municipio, SUM(qt_eleitores) eleitorado FROM perfil_eleitorado "
                       "WHERE sg_uf='SP' AND ano_eleicao=? AND cd_municipio IS NOT NULL GROUP BY cd_municipio",
                       con, params=[ano])

con = sqlite3.connect(DB)
print("cargos 2024:", [r[0] for r in con.execute(
    "SELECT DISTINCT ds_cargo FROM votacao_secao WHERE ano_eleicao=2024 AND sg_uf='SP'")])

feat = share_bloco(con, 2022, "Deputado Federal").rename(
    columns={"votos_validos":"vv22","votos_bloco":"vb22","share":"share22"})
elei = eleitorado(con, 2022)
feat = feat.merge(elei, on="cd_municipio", how="left")
alvo = share_bloco(con, 2024, "Vereador")[["cd_municipio","share"]].rename(columns={"share":"target"})
df = feat.merge(alvo, on="cd_municipio", how="inner").dropna(subset=["target"])
print(f"municípios casados 2022∩2024: {len(df)}")

# split estratificado por porte (eleitorado), seed fixa
rng = np.random.default_rng(42)
df["porte"] = pd.cut(df["eleitorado"].fillna(0), [-1,20000,200000,1e12],
                     labels=["pequeno","medio","grande"])
val = np.zeros(len(df), bool); a=df.reset_index(drop=True)
for lvl in ["pequeno","medio","grande"]:
    idx = a.index[a["porte"]==lvl].to_numpy(); rng.shuffle(idx)
    val[idx[:len(idx)//2]] = True
dv = a[val].copy()
print(f"validação: {len(dv)} municípios ({val.sum()} de {len(df)})\n")

scores = {
  "B1_eleitorado":      dv["eleitorado"].fillna(0).values,
  "B2_votos_validos":   dv["vv22"].values,
  "B3_votacao_partido": dv["vb22"].values,
  "B4_afinidade_share": dv["share22"].values,
  "territorial_v0":     dv["vb22"].values,   # v0 ≈ volume ponderado do bloco
}
target = dv["target"].values
res={}
print(f"{'modelo':22s} {'ρ':>7} {'τ':>7} {'P@10':>6} {'P@20':>6} {'P@50':>6} {'NDCG@50':>8} {'MAE':>6}")
for k,s in scores.items():
    m=M.all_metrics(s,target); res[k]=m
    print(f"{k:22s} {m['spearman']:7.3f} {m['kendall']:7.3f} {m['precision_at_10']:6.3f} "
          f"{m['precision_at_20']:6.3f} {m['precision_at_50']:6.3f} {m['ndcg_at_50']:8.3f} {m['mae_norm']:6.3f}")

print("\nGANHO territorial_v0 sobre baselines:")
v0=res["territorial_v0"]
for b in ["B1_eleitorado","B2_votos_validos","B4_afinidade_share"]:
    dr=v0["spearman"]-res[b]["spearman"]; dp=v0["precision_at_20"]-res[b]["precision_at_20"]
    print(f"  v0 - {b:20s} Δρ={dr:+.3f} ΔP@20={dp:+.3f} -> {'AGREGA' if dr>0.02 and dp>=0 else 'NÃO AGREGA'}")

# top erros de posição do v0
dv=dv.reset_index(drop=True)
dv["pos_prev"]=(-dv["vb22"]).rank(method="min").astype(int)
dv["pos_real"]=(-dv["target"]).rank(method="min").astype(int)
dv["erro"]=dv["pos_prev"]-dv["pos_real"]
nm=pd.read_sql("SELECT DISTINCT cd_municipio, nm_municipio FROM votacao_secao WHERE sg_uf='SP'",con)
dv=dv.merge(nm,on="cd_municipio",how="left").drop_duplicates("cd_municipio")
print("\n10 maiores erros de posição (v0):")
for _,r in dv.reindex(dv["erro"].abs().sort_values(ascending=False).index).head(10).iterrows():
    print(f"  {str(r['nm_municipio'])[:24]:24s} prev={r['pos_prev']:4d} real={r['pos_real']:4d} erro={r['erro']:+5d}")
con.close()
