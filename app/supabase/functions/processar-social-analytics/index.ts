// Edge Function: processar-social-analytics
// Recebe CSV/XLSX/PDF de redes sociais, normaliza e salva na tabela social_analytics

import { serve } from 'https://deno.land/std@0.168.0/http/server.ts'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

// --- Detecta a plataforma pelo header do CSV ---
function detectarPlataforma(headers: string[]): string {
  const h = headers.join(' ').toLowerCase()
  if (h.includes('impressions') && h.includes('reach') && h.includes('page')) return 'facebook'
  if (h.includes('impressions') && h.includes('reach') && h.includes('profile')) return 'instagram'
  if (h.includes('campaign') && h.includes('clicks') && h.includes('cost')) return 'google_ads'
  if (h.includes('video_views') && h.includes('tiktok')) return 'tiktok'
  return 'outro'
}

// --- Parseia CSV simples ---
function parseCsv(text: string): { headers: string[], rows: Record<string, string>[] } {
  const lines = text.trim().split('\n').filter(l => l.trim())
  if (lines.length < 2) return { headers: [], rows: [] }

  const headers = lines[0].split(',').map(h => h.trim().replace(/"/g, ''))
  const rows = lines.slice(1).map(line => {
    const values = line.split(',').map(v => v.trim().replace(/"/g, ''))
    return Object.fromEntries(headers.map((h, i) => [h, values[i] ?? '']))
  })
  return { headers, rows }
}

// --- Normaliza dados do Facebook/Instagram ---
function normalizarMeta(rows: Record<string, string>[]) {
  const soma = (key: string) => rows.reduce((acc, r) => {
    const v = parseFloat(r[key]?.replace(/[^0-9.]/g, '') || '0')
    return acc + (isNaN(v) ? 0 : v)
  }, 0)

  // Mapeamentos comuns do Meta Business Suite export
  const alcance = soma('Reach') || soma('reach') || soma('Alcance')
  const impressoes = soma('Impressions') || soma('impressions') || soma('Impressões')
  const engajamento = soma('Engagement') || soma('engagement') || soma('Engajamento')
  const curtidas = soma('Likes') || soma('likes') || soma('Curtidas')
  const comentarios = soma('Comments') || soma('comments') || soma('Comentários')
  const compartilhamentos = soma('Shares') || soma('shares') || soma('Compartilhamentos')
  const cliques = soma('Link Clicks') || soma('clicks') || soma('Cliques')
  const custo = soma('Amount Spent') || soma('Cost') || soma('Custo') || soma('Valor Gasto')
  const impressoesPagas = impressoes || soma('Impressions')
  const cpm = impressoesPagas > 0 ? (custo / impressoesPagas) * 1000 : 0
  const cpc = cliques > 0 ? custo / cliques : 0
  const ctr = impressoesPagas > 0 ? cliques / impressoesPagas : 0
  const taxa_engajamento = alcance > 0 ? engajamento / alcance : 0

  return {
    alcance_total: Math.round(alcance),
    impressoes: Math.round(impressoes),
    engajamento_total: Math.round(engajamento),
    taxa_engajamento: parseFloat(taxa_engajamento.toFixed(4)),
    curtidas: Math.round(curtidas),
    comentarios: Math.round(comentarios),
    compartilhamentos: Math.round(compartilhamentos),
    cliques: Math.round(cliques),
    custo_total: parseFloat(custo.toFixed(2)),
    cpm: parseFloat(cpm.toFixed(2)),
    cpc: parseFloat(cpc.toFixed(2)),
    ctr: parseFloat(ctr.toFixed(4)),
  }
}

// --- Extrai período (primeira e última data no dataset) ---
function extrairPeriodo(rows: Record<string, string>[]) {
  const dateKeys = ['Date', 'date', 'Data', 'Day', 'Period', 'Período']
  const dateKey = dateKeys.find(k => rows[0]?.[k])

  if (!dateKey) {
    // Fallback: mês atual
    const hoje = new Date()
    const inicio = new Date(hoje.getFullYear(), hoje.getMonth(), 1)
    return {
      periodo_inicio: inicio.toISOString().split('T')[0],
      periodo_fim: hoje.toISOString().split('T')[0],
    }
  }

  const datas = rows
    .map(r => r[dateKey])
    .filter(Boolean)
    .map(d => new Date(d))
    .filter(d => !isNaN(d.getTime()))
    .sort((a, b) => a.getTime() - b.getTime())

  if (!datas.length) {
    const hoje = new Date()
    return {
      periodo_inicio: hoje.toISOString().split('T')[0],
      periodo_fim: hoje.toISOString().split('T')[0],
    }
  }

  return {
    periodo_inicio: datas[0].toISOString().split('T')[0],
    periodo_fim: datas[datas.length - 1].toISOString().split('T')[0],
  }
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    const authHeader = req.headers.get('Authorization')
    if (!authHeader) {
      return new Response(JSON.stringify({ error: 'Não autorizado' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    const supabase = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_ANON_KEY')!,
      { global: { headers: { Authorization: authHeader } } }
    )

    // Autentica usuário
    const { data: { user }, error: authError } = await supabase.auth.getUser()
    if (authError || !user) {
      return new Response(JSON.stringify({ error: 'Token inválido' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    const formData = await req.formData()
    const arquivo = formData.get('arquivo') as File
    const campanha_id = formData.get('campanha_id') as string
    const plataforma_override = formData.get('plataforma') as string | null

    if (!arquivo || !campanha_id) {
      return new Response(JSON.stringify({ error: 'Arquivo e campanha_id são obrigatórios' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    const nomeArquivo = arquivo.name
    const tipoArquivo = nomeArquivo.endsWith('.csv') ? 'csv'
      : nomeArquivo.endsWith('.xlsx') ? 'xlsx'
      : nomeArquivo.endsWith('.pdf') ? 'pdf'
      : 'outro'

    let metricas: Record<string, unknown> = {}
    let plataforma = plataforma_override || 'outro'
    let dados_brutos: unknown[] = []
    let periodo = { periodo_inicio: '', periodo_fim: '' }

    if (tipoArquivo === 'csv') {
      const texto = await arquivo.text()
      const { headers, rows } = parseCsv(texto)

      plataforma = plataforma_override || detectarPlataforma(headers)
      dados_brutos = rows
      metricas = normalizarMeta(rows)
      periodo = extrairPeriodo(rows)

    } else if (tipoArquivo === 'xlsx') {
      // XLSX: converte para ArrayBuffer e processa
      // Nota: para XLSX real, usar biblioteca xlsx no frontend e enviar JSON já parseado
      // Aqui recebemos o JSON pré-parseado no campo "dados_json"
      const dadosJson = formData.get('dados_json') as string
      if (dadosJson) {
        const rows = JSON.parse(dadosJson) as Record<string, string>[]
        const headers = rows[0] ? Object.keys(rows[0]) : []
        plataforma = plataforma_override || detectarPlataforma(headers)
        dados_brutos = rows
        metricas = normalizarMeta(rows)
        periodo = extrairPeriodo(rows)
      }

    } else if (tipoArquivo === 'pdf') {
      // PDF: frontend extrai texto e envia como campo "texto_extraido"
      const textoExtraido = formData.get('texto_extraido') as string
      if (textoExtraido) {
        // Extração básica de números do texto do PDF
        dados_brutos = [{ texto_extraido: textoExtraido }]
        // Para PDF, retornamos os dados brutos e deixamos a IA interpretar
        metricas = { observacao: 'Dados de PDF — análise via IA recomendada' }
        const hoje = new Date()
        periodo = {
          periodo_inicio: new Date(hoje.getFullYear(), hoje.getMonth(), 1).toISOString().split('T')[0],
          periodo_fim: hoje.toISOString().split('T')[0],
        }
      }
    }

    // Salva no Supabase
    const { data, error } = await supabase
      .from('social_analytics')
      .insert({
        campanha_id,
        plataforma,
        ...periodo,
        ...metricas,
        dados_brutos,
        arquivo_nome: nomeArquivo,
        arquivo_tipo: tipoArquivo,
      })
      .select()
      .single()

    if (error) {
      console.error('Erro ao salvar:', error)
      return new Response(JSON.stringify({ error: error.message }), {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    return new Response(JSON.stringify({ success: true, data }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })

  } catch (err) {
    console.error('Erro inesperado:', err)
    return new Response(JSON.stringify({ error: 'Erro interno' }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  }
})
