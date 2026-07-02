#!/usr/bin/env python3
"""
ETL corrigido, IDEMPOTENTE e DEDUPLICADO — votação por seção COM CARGO → Supabase.
Radar Eleitoral | Etapa D1 (revisado pós D0_D1_STATIC_REVIEW).

Correções aplicadas:
- A fonte SQLite está DUPLICADA 2x e tem nr_secao/nr_votavel NULOS (ver D0_D1_STATIC_REVIEW).
  → lemos com SELECT DISTINCT pela chave lógica (município, zona, sq_candidato) — neutraliza a 2x.
- Chave natural usa sq_candidato (único populado), NÃO nr_secao/nr_votavel.
- Idempotente: staging + INSERT WHERE NOT EXISTS. 2ª execução insere 0. Sem TRUNCATE/DELETE.

RECOMENDAÇÃO: a fonte canônica ideal é o arquivo ORIGINAL do TSE (tem seção, turno, candidato,
sem duplicação). Esta SQLite serve para validação cruzada após dedup.

USO:
  export RADAR_DB_URL="postgresql://...:5432/postgres"   # local, fora do Git
  python import_votacao_com_cargo.py --sqlite radar_eleitoral.db --uf SP --ano 2022 --cargo "Deputado Federal"          # dry-run
  python import_votacao_com_cargo.py --sqlite radar_eleitoral.db --uf SP --ano 2024 --cargo "Vereador" --commit         # grava
"""
from __future__ import annotations
import argparse, json, os, sqlite3, sys, uuid, io

try:
    import psycopg2
except ImportError:
    sys.exit("instale psycopg2-binary")

CARGO_MAP = {
    "Presidente": 1, "Governador": 3, "Senador": 5, "Deputado Federal": 6,
    "Deputado Estadual": 7, "Deputado Distrital": 8, "Prefeito": 11, "Vereador": 13,
}

# Chave natural (regra D1 §9). sq_candidato é o único id de candidato populado na fonte.
NAT_KEY = ["ano_eleicao", "sg_uf", "cd_municipio", "nr_zona", "sq_candidato", "cd_cargo"]

# Colunas gravadas na canônica (035 adiciona sq_candidato/cd_cargo/ds_cargo/origem/run/status).
COLS = ["ano_eleicao","nr_turno","sg_uf","cd_municipio","nr_zona",
        "sq_candidato","sg_partido","qt_votos",
        "cd_cargo","ds_cargo","arquivo_origem","etl_run_id","status_cargo"]


def conectar_pg():
    url = os.environ.get("RADAR_DB_URL")
    if not url:
        sys.exit("ERRO: defina RADAR_DB_URL (configurado localmente). Nunca cole a senha.")
    c = psycopg2.connect(url); c.autocommit = False
    return c


def ler_fonte(sqlite_path, uf, ano, cargo):
    """DISTINCT por chave lógica — remove a duplicação 2x da fonte."""
    src = sqlite3.connect(f"file:{sqlite_path}?mode=ro&immutable=1", uri=True)
    rows = src.execute(
        """SELECT DISTINCT ano_eleicao, sg_uf, cd_municipio, nr_zona,
                  sq_candidato, sg_partido, qt_votos, ds_cargo
           FROM votacao_secao
           WHERE sg_uf=? AND ano_eleicao=? AND ds_cargo=?""",
        (uf, ano, cargo)).fetchall()
    src.close()
    return rows


def validar(rows, cd_cargo, origem, run_id):
    validos, rejeitados = [], []
    for r in rows:
        ano, uf, mun, zona, sqc, part, votos, dscargo = r
        motivo = (None if ano is not None else "ano_ausente") \
            or (None if uf else "uf_ausente") \
            or (None if mun is not None else "municipio_ausente") \
            or (None if sqc is not None else "candidato_ausente") \
            or (None if (votos is not None and votos >= 0) else "votos_invalidos") \
            or (None if dscargo in CARGO_MAP else "cargo_nao_mapeado")
        if motivo:
            rejeitados.append((motivo, r)); continue
        validos.append((ano, 1, uf, mun, zona, sqc, part, votos,
                        cd_cargo, dscargo, origem, run_id, "validado"))
    return validos, rejeitados


def carregar_idempotente(pg, validos, rejeitados, rows_lidas, run_id, origem, ano, uf, cargo):
    cur = pg.cursor()
    cur.execute("""INSERT INTO etl_runs (id, fonte, ano_eleicao, sg_uf, cargo_alvo,
                   linhas_lidas, status, arquivo_origem)
                   VALUES (%s,'sqlite_dedup',%s,%s,%s,%s,'running',%s)""",
                (run_id, ano, uf, cargo, rows_lidas, origem))
    for motivo, r in rejeitados:
        cur.execute("INSERT INTO etl_rejected_rows (etl_run_id, origem, motivo, payload) "
                    "VALUES (%s,%s,%s,%s::jsonb)", (run_id, origem, motivo, _payload(r)))

    cur.execute("CREATE TEMP TABLE stg_votacao (LIKE tse_votacao_secao INCLUDING DEFAULTS) ON COMMIT DROP")
    buf = io.StringIO()
    for v in validos:
        buf.write("\t".join("\\N" if x is None else str(x).replace("\t"," ").replace("\n"," ")
                            for x in v) + "\n")
    buf.seek(0)
    cur.copy_expert(f"COPY stg_votacao ({','.join(COLS)}) FROM STDIN WITH (FORMAT text, NULL '\\N')", buf)

    on = " AND ".join(f"(t.{k} IS NOT DISTINCT FROM s.{k})" for k in NAT_KEY)
    cur.execute("SET statement_timeout = 0;")
    cur.execute(f"""
        INSERT INTO tse_votacao_secao ({','.join(COLS)})
        SELECT {','.join('s.'+c for c in COLS)} FROM stg_votacao s
        WHERE NOT EXISTS (
            SELECT 1 FROM tse_votacao_secao t
            WHERE {on} AND t.status_cargo='validado')""")
    inseridas = cur.rowcount
    ignoradas = len(validos) - inseridas
    cur.execute("""UPDATE etl_runs SET linhas_inseridas=%s, linhas_rejeitadas=%s,
                   status='success', finalizado_em=NOW() WHERE id=%s""",
                (inseridas, len(rejeitados), run_id))
    pg.commit()
    return inseridas, ignoradas


def _payload(r):
    keys = ["ano","uf","municipio","zona","sq_candidato","partido","votos","cargo"]
    return json.dumps(dict(zip(keys, r)), ensure_ascii=False, default=str)


def _contar(lst):
    d = {}
    for x in lst: d[x] = d.get(x, 0) + 1
    return d


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--sqlite", required=True)
    ap.add_argument("--uf", required=True)
    ap.add_argument("--ano", type=int, required=True)
    ap.add_argument("--cargo", required=True)
    ap.add_argument("--commit", action="store_true", help="sem isto, é dry-run")
    args = ap.parse_args()

    cd_cargo = CARGO_MAP.get(args.cargo)
    if cd_cargo is None:
        sys.exit(f"cargo desconhecido: {args.cargo}. Conhecidos: {list(CARGO_MAP)}")

    origem = f"sqlite_dedup:{os.path.basename(args.sqlite)}:{args.uf}:{args.ano}:{args.cargo}"
    run_id = str(uuid.uuid4())
    rows = ler_fonte(args.sqlite, args.uf, args.ano, args.cargo)
    validos, rejeitados = validar(rows, cd_cargo, origem, run_id)
    soma = sum(v[7] for v in validos)
    print(f"[fonte dedup] linhas={len(rows):,}  válidos={len(validos):,}  "
          f"rejeitados={len(rejeitados):,}  soma_votos={soma:,}")

    artifacts = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "artifacts", "d1")
    os.makedirs(artifacts, exist_ok=True)
    tag = f"{args.uf.lower()}_{args.ano}_{'df' if cd_cargo==6 else 'vereador' if cd_cargo==13 else cd_cargo}"
    json.dump({"uf":args.uf,"ano":args.ano,"cargo":args.cargo,"linhas_dedup":len(rows),
               "validos":len(validos),"rejeitados":len(rejeitados),"soma_votos":soma,
               "motivos_rejeicao":_contar([m for m,_ in rejeitados])},
              open(os.path.join(artifacts, f"dry_run_{tag}.json"),"w"), indent=2, ensure_ascii=False)
    print(f"[dry-run] artifacts/d1/dry_run_{tag}.json")

    if not args.commit:
        print("[dry-run] use --commit para gravar (idempotente).")
        return

    pg = conectar_pg()
    try:
        ins, ign = carregar_idempotente(pg, validos, rejeitados, len(rows), run_id, origem,
                                         args.ano, args.uf, args.cargo)
        print(f"[ok] inseridas={ins:,}  ignoradas(já existiam)={ign:,}  run_id={run_id}")
        print("     reexecute o mesmo comando: deve inserir 0 (idempotência §14).")
    except Exception as e:
        pg.rollback(); print(f"[ERRO] rollback: {e}"); raise
    finally:
        pg.close()


if __name__ == "__main__":
    main()
