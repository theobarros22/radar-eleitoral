import importlib.util
import os
import sys
import tempfile
import unittest
from pathlib import Path


SCRIPT_DIR = Path(__file__).resolve().parent
os.environ.setdefault("SUPABASE_SERVICE_ROLE_KEY", "test-service-role-key")
os.environ.setdefault("RADAR_ETL_SP_2022_WORK_DIR", tempfile.mkdtemp())
sys.path.insert(0, str(SCRIPT_DIR))

spec = importlib.util.spec_from_file_location("etl_sp_2022", SCRIPT_DIR / "etl_sp_2022.py")
etl_sp_2022 = importlib.util.module_from_spec(spec)
spec.loader.exec_module(etl_sp_2022)


class TransformVotacaoTests(unittest.TestCase):
    def test_transform_votacao_inclui_campos_de_cargo_e_candidato(self):
        row = {
            "CD_CARGO": "7",
            "DS_CARGO": "DEPUTADO ESTADUAL",
            "SQ_CANDIDATO": "250001234567",
            "NR_TURNO": "1",
            "CD_MUNICIPIO": "71072",
            "NR_ZONA": "1",
            "NR_SECAO": "25",
            "NR_VOTAVEL": "12345",
            "NM_VOTAVEL": "CANDIDATO TESTE",
            "SG_PARTIDO": "ABC",
            "QT_VOTOS": "42",
        }

        result = etl_sp_2022.transform_votacao(row)

        expected_keys = {
            "ano_eleicao",
            "nr_turno",
            "sg_uf",
            "cd_municipio",
            "nr_zona",
            "nr_secao",
            "nr_candidato",
            "nm_candidato",
            "sg_partido",
            "qt_votos",
            "cd_cargo",
            "ds_cargo",
            "sq_candidato",
            "status_cargo",
        }
        self.assertEqual(expected_keys, set(result.keys()))
        self.assertEqual(7, result["cd_cargo"])
        self.assertEqual("DEPUTADO ESTADUAL", result["ds_cargo"])
        self.assertEqual(250001234567, result["sq_candidato"])
        self.assertEqual("validado", result["status_cargo"])


if __name__ == "__main__":
    unittest.main()
