// useSocialAnalytics.ts
// Busca dados de redes sociais do candidato e os expõe
// como contexto estratégico para o Radar e para o Gemini

import { useState, useEffect } from 'react'
import { supabase } from '~/lib/supabase'

export interface SocialAnalyticsRow {
  id: string
  plataforma: 'facebook' | 'instagram' | 'google_ads' | 'tiktok' | 'outro'
  periodo_inicio: string
  periodo_fim: string
  alcance_total: number
  impressoes: number
  seguidores: number
  engajamento_total: number
  taxa_engajamento: number
  curtidas: number
  comentarios: number
  compartilhamentos: number
  cliques: number
  ctr: number
  custo_total: number
  cpm: number
  cpc: number
  arquivo_nome: string
  created_at: string
}

export interface ContextoEstrategico {
  alcanceOrganicoTotal: number
  alcancePagoTotal: number
  custoTotalMidia: number
  cpmMedio: number
  cpcMedio: number
  taxaEngajamentoMedia: number
  plataformasMaisEficientes: string[]
  resumoTexto: string // para injetar no prompt do Gemini
}

export function useSocialAnalytics(campanhaId: string | null) {
  const [dados, setDados] = useState<SocialAnalyticsRow[]>([])
  const [carregando, setCarregando] = useState(false)
  const [erro, setErro] = useState<string | null>(null)

  const buscar = async () => {
    if (!campanhaId) return
    setCarregando(true)
    setErro(null)

    const { data, error } = await supabase
      .from('social_analytics')
      .select('*')
      .eq('campanha_id', campanhaId)
      .order('created_at', { ascending: false })

    if (error) {
      setErro(error.message)
    } else {
      setDados(data || [])
    }
    setCarregando(false)
  }

  useEffect(() => {
    buscar()
  }, [campanhaId])

  // ---- Agrupado por plataforma ----
  const porPlataforma = dados.reduce<Record<string, SocialAnalyticsRow[]>>((acc, row) => {
    acc[row.plataforma] = [...(acc[row.plataforma] || []), row]
    return acc
  }, {})

  // ---- Contexto estratégico calculado ----
  const contexto: ContextoEstrategico | null = dados.length === 0 ? null : (() => {
    const comCusto = dados.filter(d => d.custo_total > 0)
    const semCusto = dados.filter(d => d.custo_total === 0)

    const soma = (arr: SocialAnalyticsRow[], key: keyof SocialAnalyticsRow) =>
      arr.reduce((acc, r) => acc + (Number(r[key]) || 0), 0)

    const media = (arr: SocialAnalyticsRow[], key: keyof SocialAnalyticsRow) =>
      arr.length ? soma(arr, key) / arr.length : 0

    const custoTotal = soma(comCusto, 'custo_total')
    const cpmMedio = media(comCusto, 'cpm')
    const cpcMedio = media(comCusto, 'cpc')
    const taxaEngMedia = media(dados, 'taxa_engajamento')

    // Plataformas com melhor taxa de engajamento
    const eficiencia = Object.entries(porPlataforma)
      .map(([plat, rows]) => ({
        plat,
        taxa: rows.reduce((acc, r) => acc + r.taxa_engajamento, 0) / rows.length,
      }))
      .sort((a, b) => b.taxa - a.taxa)
      .slice(0, 2)
      .map(e => e.plat)

    // Texto para prompt do Gemini
    const resumoTexto = [
      `DADOS DE MÍDIA SOCIAL DO CANDIDATO:`,
      `- Alcance orgânico total: ${soma(semCusto, 'alcance_total').toLocaleString('pt-BR')}`,
      `- Alcance pago total: ${soma(comCusto, 'alcance_total').toLocaleString('pt-BR')}`,
      `- Investimento total em mídia paga: R$ ${custoTotal.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`,
      `- CPM médio: R$ ${cpmMedio.toFixed(2)}`,
      `- CPC médio: R$ ${cpcMedio.toFixed(2)}`,
      `- Taxa de engajamento média: ${(taxaEngMedia * 100).toFixed(2)}%`,
      `- Plataformas mais eficientes: ${eficiencia.join(', ')}`,
      `- Total de registros importados: ${dados.length}`,
    ].join('\n')

    return {
      alcanceOrganicoTotal: soma(semCusto, 'alcance_total'),
      alcancePagoTotal: soma(comCusto, 'alcance_total'),
      custoTotalMidia: custoTotal,
      cpmMedio,
      cpcMedio,
      taxaEngajamentoMedia: taxaEngMedia,
      plataformasMaisEficientes: eficiencia,
      resumoTexto,
    }
  })()

  return {
    dados,
    porPlataforma,
    contexto,
    carregando,
    erro,
    recarregar: buscar,
    temDados: dados.length > 0,
  }
}
