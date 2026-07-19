r"""Importa comparecimento/abstencao real do TSE por zona.

Fonte: detalhe_votacao_munzona_2022.zip. O TSE repete os totais de presenca
por cargo. Este loader exige que essas repeticoes sejam identicas e grava uma
linha normalizada por eleicao/turno/zona em public.tse_comparecimento_zona.

O modo padrao e somente validacao local (dry-run). Nada e gravado sem
``--commit``. A migration 079 deve ser revisada e aplicada antes do commit.

Exemplos (PowerShell):

  py scripts/import_tse_comparecimento_rj_2022.py
  py scripts/import_tse_comparecimento_rj_2022.py `
    --audit-csv "D:\PROJETO RADAR ELEITORAL\c2_comparecimento_rj_2022_municipios.csv"
  $env:RADAR_DB_URL = "<connection string do Radar>"
  py scripts/import_tse_comparecimento_rj_2022.py --commit
"""

from __future__ import annotations

import argparse
import csv
import hashlib
import io
import json
import os
import sys
import zipfile
from collections import defaultdict
from datetime import datetime
from pathlib import Path
from typing import Any, Iterable


DEFAULT_ZIP = Path(
    os.environ.get(
        "RADAR_C2_TSE_ZIP",
        r"D:\PROJETO RADAR ELEITORAL\detalhe_votacao_munzona_2022.zip",
    )
)
EXPECTED_PROJECT_REF = "oshiovjmopuyrxzborli"

REQUIRED_COLUMNS = {
    "DT_GERACAO",
    "ANO_ELEICAO",
    "CD_TIPO_ELEICAO",
    "NR_TURNO",
    "CD_ELEICAO",
    "SG_UF",
    "CD_MUNICIPIO",
    "NM_MUNICIPIO",
    "NR_ZONA",
    "CD_CARGO",
    "QT_APTOS",
    "QT_SECOES_PRINCIPAIS",
    "QT_SECOES_AGREGADAS",
    "QT_SECOES_NAO_INSTALADAS",
    "QT_TOTAL_SECOES",
    "QT_COMPARECIMENTO",
    "QT_ELEITORES_SECOES_NAO_INSTALADAS",
    "QT_ABSTENCOES",
    "ST_VOTO_EM_TRANSITO",
    "QT_VOTOS",
    "DT_ULTIMA_TOTALIZACAO",
}

ATTENDANCE_FIELDS = (
    "qt_aptos",
    "qt_comparecimento",
    "qt_abstencoes",
    "qt_secoes_principais",
    "qt_secoes_agregadas",
    "qt_secoes_nao_instaladas",
    "qt_total_secoes",
    "qt_eleitores_secoes_nao_instaladas",
)

INSERT_COLUMNS = (
    "ano_eleicao",
    "cd_tipo_eleicao",
    "cd_eleicao",
    "nr_turno",
    "sg_uf",
    "cd_municipio",
    "nm_municipio",
    "nr_zona",
    "st_voto_em_transito",
    "qt_aptos",
    "qt_comparecimento",
    "qt_abstencoes",
    "qt_secoes_principais",
    "qt_secoes_agregadas",
    "qt_secoes_nao_instaladas",
    "qt_total_secoes",
    "qt_eleitores_secoes_nao_instaladas",
    "cargos_origem",
    "dt_geracao",
    "dt_ultima_totalizacao",
    "arquivo_origem",
    "arquivo_sha256",
)


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description="Valida e importa comparecimento/abstencao TSE por zona."
    )
    parser.add_argument("--zip", dest="zip_path", type=Path, default=DEFAULT_ZIP)
    parser.add_argument("--uf", default="RJ")
    parser.add_argument("--ano", type=int, default=2022)
    parser.add_argument("--turno", type=int, default=1)
    parser.add_argument("--expected-municipios", type=int, default=92)
    parser.add_argument("--expected-zonas", type=int, default=183)
    parser.add_argument("--expected-cargos", default="3,5,6,7")
    parser.add_argument("--audit-csv", type=Path)
    parser.add_argument("--env-file", type=Path)
    parser.add_argument("--commit", action="store_true")
    return parser.parse_args()


def load_env(env_file: Path | None) -> None:
    if env_file is None:
        return
    if not env_file.exists():
        raise FileNotFoundError(f"env-file nao encontrado: {env_file}")
    try:
        from dotenv import load_dotenv
    except ImportError as exc:
        raise RuntimeError("python-dotenv e necessario para --env-file") from exc
    load_dotenv(env_file)


def sha256_file(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as handle:
        for chunk in iter(lambda: handle.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest().upper()


def parse_int(row: dict[str, str], field: str) -> int:
    value = (row.get(field) or "").strip()
    if not value:
        raise ValueError(f"campo numerico vazio: {field}")
    return int(value)


def parse_date(value: str | None):
    raw = (value or "").strip()
    if not raw:
        return None
    return datetime.strptime(raw, "%d/%m/%Y").date()


def find_member(archive: zipfile.ZipFile, ano: int, uf: str) -> str:
    expected = f"detalhe_votacao_munzona_{ano}_{uf}.csv".lower()
    candidates = [name for name in archive.namelist() if name.lower().endswith(expected)]
    if len(candidates) != 1:
        raise RuntimeError(
            f"esperado 1 CSV {expected} no ZIP; encontrados: {candidates}"
        )
    return candidates[0]


def sum_triples(values: Iterable[tuple[int, int, int]]) -> tuple[int, int, int]:
    aptos = comparecimento = abstencoes = 0
    for value in values:
        aptos += value[0]
        comparecimento += value[1]
        abstencoes += value[2]
    return aptos, comparecimento, abstencoes


def read_and_validate(
    zip_path: Path,
    uf: str,
    ano: int,
    turno: int,
    expected_cargos: set[int],
    expected_municipios: int,
    expected_zonas: int,
) -> tuple[list[dict[str, Any]], list[dict[str, Any]], dict[str, Any]]:
    if not zip_path.exists():
        raise FileNotFoundError(f"ZIP TSE nao encontrado: {zip_path}")

    source_rows = 0
    skipped_transit = 0
    seen_source_keys: set[tuple[Any, ...]] = set()
    records_by_zone: dict[tuple[Any, ...], dict[str, Any]] = {}
    cargos_by_zone: dict[tuple[Any, ...], set[int]] = defaultdict(set)
    source_municipal: dict[tuple[int, int], list[tuple[int, int, int]]] = defaultdict(list)

    with zipfile.ZipFile(zip_path) as archive:
        member = find_member(archive, ano, uf)
        with archive.open(member) as binary:
            text = io.TextIOWrapper(binary, encoding="latin-1", newline="")
            reader = csv.DictReader(text, delimiter=";", quotechar='"')
            missing = REQUIRED_COLUMNS.difference(reader.fieldnames or [])
            if missing:
                raise RuntimeError(f"colunas TSE ausentes: {sorted(missing)}")

            for row in reader:
                if (row.get("SG_UF") or "").strip().upper() != uf:
                    continue
                if parse_int(row, "ANO_ELEICAO") != ano:
                    continue
                if parse_int(row, "NR_TURNO") != turno:
                    continue

                source_rows += 1
                transit_raw = (row.get("ST_VOTO_EM_TRANSITO") or "").strip().upper()
                if transit_raw == "S":
                    skipped_transit += 1
                    continue
                if transit_raw != "N":
                    raise RuntimeError(f"ST_VOTO_EM_TRANSITO invalido: {transit_raw!r}")

                cd_cargo = parse_int(row, "CD_CARGO")
                record = {
                    "ano_eleicao": ano,
                    "cd_tipo_eleicao": parse_int(row, "CD_TIPO_ELEICAO"),
                    "cd_eleicao": parse_int(row, "CD_ELEICAO"),
                    "nr_turno": turno,
                    "sg_uf": uf,
                    "cd_municipio": parse_int(row, "CD_MUNICIPIO"),
                    "nm_municipio": (row.get("NM_MUNICIPIO") or "").strip(),
                    "nr_zona": parse_int(row, "NR_ZONA"),
                    "st_voto_em_transito": False,
                    "qt_aptos": parse_int(row, "QT_APTOS"),
                    "qt_comparecimento": parse_int(row, "QT_COMPARECIMENTO"),
                    "qt_abstencoes": parse_int(row, "QT_ABSTENCOES"),
                    "qt_secoes_principais": parse_int(row, "QT_SECOES_PRINCIPAIS"),
                    "qt_secoes_agregadas": parse_int(row, "QT_SECOES_AGREGADAS"),
                    "qt_secoes_nao_instaladas": parse_int(row, "QT_SECOES_NAO_INSTALADAS"),
                    "qt_total_secoes": parse_int(row, "QT_TOTAL_SECOES"),
                    "qt_eleitores_secoes_nao_instaladas": parse_int(
                        row, "QT_ELEITORES_SECOES_NAO_INSTALADAS"
                    ),
                    "dt_geracao": parse_date(row.get("DT_GERACAO")),
                    "dt_ultima_totalizacao": parse_date(
                        row.get("DT_ULTIMA_TOTALIZACAO")
                    ),
                }

                if record["qt_aptos"] != (
                    record["qt_comparecimento"] + record["qt_abstencoes"]
                ):
                    raise RuntimeError(
                        "invariante TSE violada: aptos != comparecimento + abstencoes "
                        f"em municipio={record['cd_municipio']} zona={record['nr_zona']}"
                    )
                if parse_int(row, "QT_VOTOS") != record["qt_comparecimento"]:
                    raise RuntimeError(
                        "invariante TSE violada: QT_VOTOS != QT_COMPARECIMENTO "
                        f"em municipio={record['cd_municipio']} zona={record['nr_zona']}"
                    )

                zone_key = (
                    record["ano_eleicao"],
                    record["cd_tipo_eleicao"],
                    record["cd_eleicao"],
                    record["nr_turno"],
                    record["sg_uf"],
                    record["cd_municipio"],
                    record["nr_zona"],
                    record["st_voto_em_transito"],
                )
                source_key = zone_key + (cd_cargo,)
                if source_key in seen_source_keys:
                    raise RuntimeError(f"linha fonte duplicada para chave: {source_key}")
                seen_source_keys.add(source_key)

                previous = records_by_zone.get(zone_key)
                if previous is None:
                    records_by_zone[zone_key] = record
                else:
                    different = [
                        field
                        for field in ATTENDANCE_FIELDS
                        if previous[field] != record[field]
                    ]
                    if previous["nm_municipio"] != record["nm_municipio"]:
                        different.append("nm_municipio")
                    if different:
                        raise RuntimeError(
                            "totais divergentes entre cargos na mesma zona: "
                            f"chave={zone_key} campos={different}"
                        )

                cargos_by_zone[zone_key].add(cd_cargo)
                source_municipal[(record["cd_municipio"], cd_cargo)].append(
                    (
                        record["qt_aptos"],
                        record["qt_comparecimento"],
                        record["qt_abstencoes"],
                    )
                )

    if not records_by_zone:
        raise RuntimeError("nenhuma linha encontrada para o recorte solicitado")

    for zone_key, cargos in cargos_by_zone.items():
        if cargos != expected_cargos:
            raise RuntimeError(
                f"cargos inesperados na zona {zone_key}: "
                f"esperado={sorted(expected_cargos)} obtido={sorted(cargos)}"
            )

    records = []
    for zone_key in sorted(records_by_zone):
        record = records_by_zone[zone_key]
        record["cargos_origem"] = sorted(cargos_by_zone[zone_key])
        records.append(record)

    municipal_normalized: dict[int, list[tuple[int, int, int]]] = defaultdict(list)
    names: dict[int, str] = {}
    for record in records:
        cd_municipio = record["cd_municipio"]
        names[cd_municipio] = record["nm_municipio"]
        municipal_normalized[cd_municipio].append(
            (
                record["qt_aptos"],
                record["qt_comparecimento"],
                record["qt_abstencoes"],
            )
        )

    municipal_rows = []
    for cd_municipio in sorted(municipal_normalized):
        normalized_total = sum_triples(municipal_normalized[cd_municipio])
        for cargo in sorted(expected_cargos):
            source_total = sum_triples(source_municipal[(cd_municipio, cargo)])
            if source_total != normalized_total:
                raise RuntimeError(
                    "agregado municipal diverge da fonte oficial por cargo: "
                    f"municipio={cd_municipio} cargo={cargo} "
                    f"normalizado={normalized_total} fonte={source_total}"
                )
        municipal_rows.append(
            {
                "cd_municipio": cd_municipio,
                "nm_municipio": names[cd_municipio],
                "qt_aptos": normalized_total[0],
                "qt_comparecimento": normalized_total[1],
                "qt_abstencoes": normalized_total[2],
            }
        )

    if len(municipal_rows) != expected_municipios:
        raise RuntimeError(
            f"cobertura municipal inesperada: {len(municipal_rows)} != {expected_municipios}"
        )
    if len(records) != expected_zonas:
        raise RuntimeError(
            f"cobertura de zonas inesperada: {len(records)} != {expected_zonas}"
        )

    source_sha256 = sha256_file(zip_path)
    source_name = f"{zip_path.name}:{member}"
    for record in records:
        record["arquivo_origem"] = source_name
        record["arquivo_sha256"] = source_sha256

    summary = {
        "zip": str(zip_path),
        "member": member,
        "sha256": source_sha256,
        "source_rows": source_rows,
        "skipped_transit_rows": skipped_transit,
        "normalized_rows": len(records),
        "municipios": len(municipal_rows),
        "zonas": len(records),
        "cargos_repetidos_validados": sorted(expected_cargos),
        "qt_aptos": sum(row["qt_aptos"] for row in records),
        "qt_comparecimento": sum(row["qt_comparecimento"] for row in records),
        "qt_abstencoes": sum(row["qt_abstencoes"] for row in records),
        "municipal_sanity": "PASS",
    }
    return records, municipal_rows, summary


def write_audit_csv(path: Path, rows: list[dict[str, Any]]) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open("w", encoding="utf-8-sig", newline="") as handle:
        writer = csv.DictWriter(handle, fieldnames=list(rows[0]))
        writer.writeheader()
        writer.writerows(rows)


def insert_rows(records: list[dict[str, Any]], db_url: str) -> int:
    if EXPECTED_PROJECT_REF not in db_url:
        raise RuntimeError(
            "RADAR_DB_URL nao contem o project ref esperado; importacao abortada"
        )
    try:
        import psycopg2
        from psycopg2.extras import execute_values
    except ImportError as exc:
        raise RuntimeError("psycopg2 e necessario somente para --commit") from exc

    payload = [tuple(record[column] for column in INSERT_COLUMNS) for record in records]
    columns_sql = ", ".join(INSERT_COLUMNS)
    conflict_columns = (
        "ano_eleicao, cd_eleicao, nr_turno, sg_uf, cd_municipio, "
        "nr_zona, st_voto_em_transito"
    )
    update_columns = [
        column
        for column in INSERT_COLUMNS
        if column
        not in {
            "ano_eleicao",
            "cd_eleicao",
            "nr_turno",
            "sg_uf",
            "cd_municipio",
            "nr_zona",
            "st_voto_em_transito",
        }
    ]
    updates_sql = ", ".join(f"{column} = excluded.{column}" for column in update_columns)
    sql = f"""
        insert into public.tse_comparecimento_zona ({columns_sql})
        values %s
        on conflict ({conflict_columns}) do update set
          {updates_sql},
          importado_em = now()
    """

    connection = psycopg2.connect(
        db_url, sslmode="require", connect_timeout=30, application_name="radar_c2_tse"
    )
    try:
        connection.autocommit = False
        with connection.cursor() as cursor:
            execute_values(cursor, sql, payload, page_size=500)
        connection.commit()
    except Exception:
        connection.rollback()
        raise
    finally:
        connection.close()
    return len(payload)


def main() -> int:
    args = parse_args()
    uf = args.uf.strip().upper()
    expected_cargos = {
        int(value.strip()) for value in args.expected_cargos.split(",") if value.strip()
    }

    try:
        records, municipal_rows, summary = read_and_validate(
            zip_path=args.zip_path,
            uf=uf,
            ano=args.ano,
            turno=args.turno,
            expected_cargos=expected_cargos,
            expected_municipios=args.expected_municipios,
            expected_zonas=args.expected_zonas,
        )
        print(json.dumps(summary, ensure_ascii=True, indent=2))

        if args.audit_csv:
            write_audit_csv(args.audit_csv, municipal_rows)
            print(f"audit_csv={args.audit_csv}")

        if not args.commit:
            print("dry_run=PASS; banco nao acessado e nada gravado")
            return 0

        load_env(args.env_file)
        db_url = os.environ.get("RADAR_DB_URL", "")
        if not db_url:
            raise RuntimeError("RADAR_DB_URL ausente")
        inserted = insert_rows(records, db_url)
        print(f"commit=PASS; linhas_upsert={inserted}")
        return 0
    except Exception as exc:
        print(f"ERRO: {exc}", file=sys.stderr)
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
