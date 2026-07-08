# Conexao com o banco — a URL vem SEMPRE de variavel de ambiente.
# Nunca hardcodar credencial em script (a senha antiga foi exposta e deve ser rotacionada).
#
# Uso:
#   set DATABASE_URL=postgresql://...   (Windows)
#   ou criar app/scripts/data/.env com a linha DATABASE_URL=postgresql://...
import os


def get_db_url() -> str:
    url = os.environ.get("DATABASE_URL")
    if not url:
        env_path = os.path.join(os.path.dirname(__file__), ".env")
        if os.path.exists(env_path):
            with open(env_path, encoding="utf-8") as f:
                for line in f:
                    line = line.strip()
                    if line.startswith("DATABASE_URL="):
                        url = line.split("=", 1)[1].strip().strip('"').strip("'")
                        break
    if not url:
        raise SystemExit(
            "DATABASE_URL nao definida. Configure a variavel de ambiente ou crie "
            "app/scripts/data/.env (arquivo ignorado pelo git) com DATABASE_URL=postgresql://..."
        )
    return url


def connect():
    import psycopg2

    return psycopg2.connect(get_db_url())
