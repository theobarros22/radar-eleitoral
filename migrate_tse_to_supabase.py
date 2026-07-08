#!/usr/bin/env python3
"""
RADAR ELEITORAL — Migração TSE SQLite → Supabase DEV
=====================================================
Usa COPY (bulk insert nativo do PostgreSQL) para máxima velocidade.

REQUISITO: pip install psycopg2-binary

USO:
  $env:RADAR_DB_PASSWORD = "..."
  python migrate_tse_to_supabase.py
  python migrate_tse_to_supabase.py --only candidatos

Ou com connection string completa:
  python migrate_tse_to_supabase.py --connection-string "postgresql://..."
"""

import argparse
import csv
import glob
import io
import os
import sys
import time

try:
    import psycopg2
except ImportError:
    print("ERRO: instale psycopg2-binary")
    print("  pip install psycopg2-binary")
    sys.exit(1)

CSV_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), "migration_csvs")


def load_default_password():
    """Carrega senha sem hardcode: env direta ou radar_secrets.py."""
    env_password = os.environ.get("RADAR_DB_PASSWORD") or os.environ.get("SUPABASE_DB_PASSWORD")
    if env_password:
        return env_password

    try:
        from radar_secrets import RADAR_DB_PASSWORD
    except (ImportError, RuntimeError):
        return ""
    return RADAR_DB_PASSWORD


def get_connection(conn_str=None, password=None):
    """Conecta ao PostgreSQL do Supabase."""
    print("Conectando ao banco...")
    if conn_str:
        conn = psycopg2.connect(conn_str)
    elif password:
        # Conexão direta ao PostgreSQL do Supabase
        conn = psycopg2.connect(
            host="db.oshiovjmopuyrxzborli.supabase.co",
            port=5432,
            dbname="postgres",
            user="postgres",
            password=password,
            connect_timeout=30
        )
    else:
        raise ValueError("Forneça --password ou --connection-string")
    conn.autocommit = False
    print("  Conectado OK")
    return conn


def copy_csv(conn, table, csv_path, columns):
    """Usa COPY FROM para inserção ultra-rápida."""
    cur = conn.cursor()

    # Ler CSV e converter para formato COPY
    with open(csv_path, "r", encoding="utf-8") as f:
        reader = csv.reader(f)
        header = next(reader)  # pular header

        # Criar buffer para COPY
        buf = io.StringIO()
        count = 0
        for row in reader:
            # Substituir strings vazias por \N (NULL do PostgreSQL)
            cleaned = []
            for val in row:
                if val == "" or val is None:
                    cleaned.append("\\N")
                else:
                    # Escapar tabs e newlines
                    cleaned.append(val.replace("\\", "\\\\").replace("\t", "\\t").replace("\n", "\\n"))

            buf.write("\t".join(cleaned) + "\n")
            count += 1

        buf.seek(0)

        copy_sql = f"COPY {table} ({', '.join(columns)}) FROM STDIN WITH (FORMAT text, NULL '\\N')"
        cur.copy_expert(copy_sql, buf)
        conn.commit()

    return count


def limpar_tabela(conn, table):
    """Limpa tabela antes de inserir (idempotente)."""
    cur = conn.cursor()
    cur.execute(f"TRUNCATE {table} CASCADE")
    conn.commit()
    print(f"  TRUNCATE {table} ✓")


def migrar_candidatos(conn):
    """Migra tse_candidatos (102K registros)."""
    print("\n" + "=" * 60)
    print("MIGRANDO: tse_candidatos")
    print("=" * 60)

    csv_path = os.path.join(CSV_DIR, "tse_candidatos.csv")
    if not os.path.exists(csv_path):
        print(f"  ERRO: {csv_path} não encontrado")
        return

    limpar_tabela(conn, "tse_candidatos")

    columns = [
        "id", "ano_eleicao", "sg_uf", "cd_municipio", "cd_cargo", "ds_cargo",
        "nr_candidato", "nm_candidato", "nm_urna", "sg_partido", "nr_partido",
        "ds_situacao_candidatura", "ds_sit_tot_turno", "qt_votos_nominais"
    ]

    t0 = time.time()
    count = copy_csv(conn, "tse_candidatos", csv_path, columns)
    elapsed = time.time() - t0
    print(f"  {count:,} registros em {elapsed:.1f}s ({count/elapsed:,.0f} rows/s)")


def migrar_locais(conn):
    """Migra tse_locais_votacao (188K registros)."""
    print("\n" + "=" * 60)
    print("MIGRANDO: tse_locais_votacao")
    print("=" * 60)

    csv_path = os.path.join(CSV_DIR, "tse_locais_votacao.csv")
    if not os.path.exists(csv_path):
        print(f"  ERRO: {csv_path} não encontrado")
        return

    limpar_tabela(conn, "tse_locais_votacao")

    columns = [
        "id", "ano_eleicao", "sg_uf", "cd_municipio", "nm_municipio",
        "nr_zona", "nr_secao", "nm_local", "ds_endereco",
        "latitude", "longitude", "qtd_secoes"
    ]

    t0 = time.time()
    count = copy_csv(conn, "tse_locais_votacao", csv_path, columns)
    elapsed = time.time() - t0
    print(f"  {count:,} registros em {elapsed:.1f}s ({count/elapsed:,.0f} rows/s)")


def migrar_perfil(conn):
    """Migra tse_perfil_eleitorado (2.7M registros em partes)."""
    print("\n" + "=" * 60)
    print("MIGRANDO: tse_perfil_eleitorado")
    print("=" * 60)

    limpar_tabela(conn, "tse_perfil_eleitorado")

    columns = [
        "ano_eleicao", "sg_uf", "cd_municipio", "nr_zona", "nr_secao",
        "ds_faixa_etaria", "ds_genero", "ds_grau_escolaridade", "qt_eleitores"
    ]

    parts = sorted(glob.glob(os.path.join(CSV_DIR, "tse_perfil_eleitorado_part*.csv")))
    total = 0
    t0 = time.time()

    for csv_path in parts:
        fname = os.path.basename(csv_path)
        count = copy_csv(conn, "tse_perfil_eleitorado", csv_path, columns)
        total += count
        elapsed = time.time() - t0
        print(f"  {fname}: +{count:,} (total: {total:,}, {elapsed:.1f}s)")

    elapsed = time.time() - t0
    print(f"  TOTAL: {total:,} registros em {elapsed:.1f}s ({total/elapsed:,.0f} rows/s)")


def migrar_votacao(conn):
    """Migra tse_votacao_secao (6.7M registros em partes, particionada por ano)."""
    print("\n" + "=" * 60)
    print("MIGRANDO: tse_votacao_secao (particionada)")
    print("=" * 60)

    # Truncar partições individualmente
    cur = conn.cursor()
    for year in [2022, 2024]:
        try:
            cur.execute(f"TRUNCATE tse_votacao_{year}")
            conn.commit()
            print(f"  TRUNCATE tse_votacao_{year} ✓")
        except Exception as e:
            conn.rollback()
            print(f"  TRUNCATE tse_votacao_{year} skip: {e}")

    columns = [
        "ano_eleicao", "nr_turno", "sg_uf", "cd_municipio",
        "nr_zona", "nr_secao", "nr_candidato", "nm_candidato",
        "sg_partido", "qt_votos"
    ]

    parts = sorted(glob.glob(os.path.join(CSV_DIR, "tse_votacao_secao_part*.csv")),
                   key=lambda x: int(x.split("part")[1].split(".")[0]))
    total = 0
    t0 = time.time()

    for csv_path in parts:
        fname = os.path.basename(csv_path)
        count = copy_csv(conn, "tse_votacao_secao", csv_path, columns)
        total += count
        elapsed = time.time() - t0
        print(f"  {fname}: +{count:,} (total: {total:,}, {elapsed:.1f}s)")

    elapsed = time.time() - t0
    print(f"  TOTAL: {total:,} registros em {elapsed:.1f}s ({total/elapsed:,.0f} rows/s)")


def refresh_materialized_views(conn):
    """Atualiza materialized views após migração."""
    print("\n" + "=" * 60)
    print("REFRESH MATERIALIZED VIEWS")
    print("=" * 60)

    views = [
        "mv_espectro_zona",
        "mv_perfil_zona",
        "mv_resumo_municipio"
    ]

    cur = conn.cursor()
    for view in views:
        t0 = time.time()
        print(f"  Refreshing {view}...", end=" ", flush=True)
        try:
            cur.execute(f"REFRESH MATERIALIZED VIEW {view}")
            conn.commit()
            elapsed = time.time() - t0

            # Contar registros
            cur.execute(f"SELECT COUNT(*) FROM {view}")
            count = cur.fetchone()[0]
            print(f"✓ {count:,} registros ({elapsed:.1f}s)")
        except Exception as e:
            conn.rollback()
            print(f"ERRO: {e}")


def validar(conn):
    """Valida contagens após migração."""
    print("\n" + "=" * 60)
    print("VALIDAÇÃO")
    print("=" * 60)

    cur = conn.cursor()
    checks = {
        "tse_candidatos": 102382,
        "tse_locais_votacao": 187895,
        "tse_perfil_eleitorado": 2672207,
        "tse_votacao_secao": 6727878,
    }

    all_ok = True
    for table, expected in checks.items():
        cur.execute(f"SELECT COUNT(*) FROM {table}")
        actual = cur.fetchone()[0]
        status = "✓" if actual == expected else "✗"
        if actual != expected:
            all_ok = False
        print(f"  {table}: {actual:,} / {expected:,} {status}")

    # MVs
    for mv in ["mv_espectro_zona", "mv_perfil_zona", "mv_resumo_municipio"]:
        try:
            cur.execute(f"SELECT COUNT(*) FROM {mv}")
            count = cur.fetchone()[0]
            print(f"  {mv}: {count:,} registros")
        except Exception:
            conn.rollback()
            print(f"  {mv}: não existe ou erro")

    return all_ok


def main():
    parser = argparse.ArgumentParser(description="Migração TSE → Supabase")
    parser.add_argument("--connection-string", "-c",
                        default=os.environ.get("DATABASE_URL", ""),
                        help="PostgreSQL connection string completa")
    parser.add_argument("--password", "-p",
                        default=load_default_password(),
                        help="Senha do banco via RADAR_DB_PASSWORD/SUPABASE_DB_PASSWORD/radar_secrets.py")
    parser.add_argument("--only", choices=["candidatos", "locais", "perfil", "votacao", "views", "validar"],
                        help="Migrar apenas uma tabela específica")
    args = parser.parse_args()

    if not args.connection_string and not args.password:
        print("ERRO: forneça --password ou --connection-string")
        print("")
        print("  $env:RADAR_DB_PASSWORD = \"...\"")
        print("  python migrate_tse_to_supabase.py")
        print("  python migrate_tse_to_supabase.py -c \"postgresql://...\"")
        sys.exit(1)

    conn = get_connection(conn_str=args.connection_string or None, password=args.password or None)

    t_total = time.time()

    try:
        if args.only:
            if args.only == "candidatos":
                migrar_candidatos(conn)
            elif args.only == "locais":
                migrar_locais(conn)
            elif args.only == "perfil":
                migrar_perfil(conn)
            elif args.only == "votacao":
                migrar_votacao(conn)
            elif args.only == "views":
                refresh_materialized_views(conn)
            elif args.only == "validar":
                validar(conn)
        else:
            # Migração completa
            migrar_candidatos(conn)
            migrar_locais(conn)
            migrar_perfil(conn)
            migrar_votacao(conn)
            refresh_materialized_views(conn)
            ok = validar(conn)

            elapsed = time.time() - t_total
            print(f"\n{'=' * 60}")
            print(f"MIGRAÇÃO {'COMPLETA ✓' if ok else 'COM ERROS ✗'}")
            print(f"Tempo total: {elapsed:.1f}s ({elapsed/60:.1f} min)")
            print(f"{'=' * 60}")

    except KeyboardInterrupt:
        print("\n\nInterrompido pelo usuário. Rollback...")
        conn.rollback()
    except Exception as e:
        print(f"\nERRO: {e}")
        conn.rollback()
        raise
    finally:
        conn.close()


if __name__ == "__main__":
    main()
