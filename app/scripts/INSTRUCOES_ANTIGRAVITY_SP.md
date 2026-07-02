# INSTRUCOES PARA ANTIGRAVITY — SAO PAULO (PRIORIDADE)
## Projeto: Radar Eleitoral | Volare Intelligence
## Data: 2026-06-26

PRIORIDADE MAXIMA. Leia e execute imediatamente.

---

## MISSAO

Importar todos os dados eleitorais de **Sao Paulo 2024** no banco Supabase.

SP e o estado prioritario — temos uma cliente (Natthalia Paccola, Deputada Federal SP 2026) e precisamos dos dados para operar a plataforma para ela.

---

## COMANDO

```powershell
Set-Location "C:\Users\Theo Barros\Claude\Projects\RADAR ELEITORAL\app\scripts"
python etl_sp_2024.py
```

So isso. O script faz tudo automatico.

---

## O QUE O SCRIPT FAZ

1. Baixa candidatos SP 2024 do TSE (~200 MB zip nacional)
2. Baixa votacao por secao SP 2024 (~800 MB a 1.5 GB)
3. Baixa locais de votacao SP 2024 (arquivo nacional — pode ser cache se MG ja foi)
4. Baixa perfil do eleitorado SP 2024 (~500 MB)
5. Importa tudo no Supabase em batches de 500

**Tempo estimado: 1 a 3 horas** (SP e o maior estado do Brasil)

Nao feche o terminal.

---

## SE DER ERRO

### Timeout no download:
Rode novamente. O script tem cache — o que ja baixou nao baixa de novo.

### Erro 400/409 no Supabase:
Normal para duplicatas — pode ignorar.

### Erro 403/404 na URL do TSE:
Avise o Theo imediatamente com a URL que falhou.

### CSV nao encontrado no zip:
Abra o zip manualmente, veja o nome exato do CSV e avise o Theo.

---

## APOS CONCLUIR

Informe ao Theo:
- Quantos registros importados em cada tabela (o CHECK final mostra)
- Se houve erros
- Quanto tempo levou no total

---

## CONTEXTO

- **Cliente:** Natthalia Paccola — Deputada Federal SP 2026, Solidariedade, numero 77
- **Plataforma:** radareleitoral.ia.br
- **Banco:** Supabase oshiovjmopuyrxzborli (sa-east-1)
- **Script:** `C:\Users\Theo Barros\Claude\Projects\RADAR ELEITORAL\app\scripts\etl_sp_2024.py`
