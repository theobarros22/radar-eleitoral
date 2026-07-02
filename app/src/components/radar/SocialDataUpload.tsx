// SocialDataUpload.tsx
// Componente de upload de dados de redes sociais (CSV/XLSX/PDF)
// Integra com a Edge Function processar-social-analytics

import { useState, useCallback, useRef } from 'react'
import { supabase, supabaseUrl } from '~/lib/supabase'
import * as XLSX from 'xlsx'

// ---- Tipos ----
type Plataforma = 'facebook' | 'instagram' | 'google_ads' | 'tiktok' | 'outro'
type StatusUpload = 'idle' | 'lendo' | 'enviando' | 'sucesso' | 'erro'

interface SocialDataUploadProps {
  campanhaId: string
  onSucesso?: () => void
}

interface PreviewDados {
  plataforma: Plataforma
  totalLinhas: number
  colunas: string[]
  amostra: Record<string, string>[]
}

const PLATAFORMAS: { value: Plataforma; label: string; icon: string }[] = [
  { value: 'facebook', label: 'Facebook', icon: '📘' },
  { value: 'instagram', label: 'Instagram', icon: '📸' },
  { value: 'google_ads', label: 'Google Ads', icon: '🔍' },
  { value: 'tiktok', label: 'TikTok', icon: '🎵' },
  { value: 'outro', label: 'Outro', icon: '📊' },
]

function detectarPlataforma(headers: string[]): Plataforma {
  const h = headers.join(' ').toLowerCase()
  if (h.includes('page') && h.includes('reach')) return 'facebook'
  if (h.includes('profile') && h.includes('reach')) return 'instagram'
  if (h.includes('campaign') && (h.includes('cost') || h.includes('clicks'))) return 'google_ads'
  if (h.includes('tiktok') || h.includes('video_views')) return 'tiktok'
  return 'outro'
}

// ---- Componente ----
export default function SocialDataUpload({ campanhaId, onSucesso }: SocialDataUploadProps) {
  const [status, setStatus] = useState<StatusUpload>('idle')
  const [preview, setPreview] = useState<PreviewDados | null>(null)
  const [plataformaSelecionada, setPlataformaSelecionada] = useState<Plataforma>('facebook')
  const [erro, setErro] = useState<string | null>(null)
  const [dragging, setDragging] = useState(false)
  const [arquivoAtual, setArquivoAtual] = useState<File | null>(null)
  const [dadosJson, setDadosJson] = useState<string | null>(null) // para XLSX
  const inputRef = useRef<HTMLInputElement>(null)

  // ---- Leitura e preview ----
  const processarArquivo = useCallback(async (file: File) => {
    setStatus('lendo')
    setErro(null)
    setArquivoAtual(file)
    setPreview(null)

    try {
      const nome = file.name.toLowerCase()

      if (nome.endsWith('.csv')) {
        const texto = await file.text()
        const linhas = texto.trim().split('\n').filter(l => l.trim())
        const colunas = linhas[0].split(',').map(h => h.trim().replace(/"/g, ''))
        const rows = linhas.slice(1).map(l => {
          const vals = l.split(',').map(v => v.trim().replace(/"/g, ''))
          return Object.fromEntries(colunas.map((c, i) => [c, vals[i] ?? '']))
        })
        const plat = detectarPlataforma(colunas)
        setPlataformaSelecionada(plat)
        setPreview({ plataforma: plat, totalLinhas: rows.length, colunas, amostra: rows.slice(0, 3) })
        setDadosJson(null)

      } else if (nome.endsWith('.xlsx') || nome.endsWith('.xls')) {
        const buf = await file.arrayBuffer()
        const wb = XLSX.read(buf, { type: 'array' })
        const ws = wb.Sheets[wb.SheetNames[0]]
        const rows = XLSX.utils.sheet_to_json<Record<string, string>>(ws, { defval: '' })
        const colunas = rows[0] ? Object.keys(rows[0]) : []
        const plat = detectarPlataforma(colunas)
        setPlataformaSelecionada(plat)
        setPreview({ plataforma: plat, totalLinhas: rows.length, colunas, amostra: rows.slice(0, 3) })
        setDadosJson(JSON.stringify(rows))

      } else if (nome.endsWith('.pdf')) {
        setPlataformaSelecionada('outro')
        setPreview({
          plataforma: 'outro',
          totalLinhas: 0,
          colunas: [],
          amostra: [],
        })
        setDadosJson(null)

      } else {
        setErro('Formato não suportado. Use CSV, XLSX ou PDF.')
        setStatus('idle')
        return
      }

      setStatus('idle')
    } catch (e) {
      setErro('Erro ao ler o arquivo. Verifique se está correto.')
      setStatus('idle')
    }
  }, [])

  // ---- Drag & Drop ----
  const onDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    setDragging(false)
    const file = e.dataTransfer.files[0]
    if (file) processarArquivo(file)
  }, [processarArquivo])

  const onDragOver = (e: React.DragEvent) => { e.preventDefault(); setDragging(true) }
  const onDragLeave = () => setDragging(false)

  const onInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) processarArquivo(file)
  }

  // ---- Envio ----
  const enviar = async () => {
    if (!arquivoAtual || !preview) return

    setStatus('enviando')
    setErro(null)

    try {
      const { data: { session } } = await supabase.auth.getSession()
      if (!session) throw new Error('Sessão expirada')

      const form = new FormData()
      form.append('arquivo', arquivoAtual)
      form.append('campanha_id', campanhaId)
      form.append('plataforma', plataformaSelecionada)
      if (dadosJson) form.append('dados_json', dadosJson)

      const res = await fetch(
        `${supabaseUrl}/functions/v1/processar-social-analytics`,
        {
          method: 'POST',
          headers: { Authorization: `Bearer ${session.access_token}` },
          body: form,
        }
      )

      const json = await res.json()
      if (!res.ok || json.error) throw new Error(json.error || 'Erro no servidor')

      setStatus('sucesso')
      onSucesso?.()

    } catch (e: unknown) {
      setErro(e instanceof Error ? e.message : 'Erro ao enviar')
      setStatus('idle')
    }
  }

  const resetar = () => {
    setStatus('idle')
    setPreview(null)
    setArquivoAtual(null)
    setDadosJson(null)
    setErro(null)
    if (inputRef.current) inputRef.current.value = ''
  }

  // ---- Render ----
  if (status === 'sucesso') {
    return (
      <div className="rounded-xl border border-green-500/30 bg-green-500/10 p-6 text-center">
        <div className="text-4xl mb-2">✅</div>
        <p className="text-green-400 font-medium">Dados importados com sucesso!</p>
        <p className="text-zinc-400 text-sm mt-1">O Radar já está usando esses dados na análise estratégica.</p>
        <button onClick={resetar} className="mt-4 text-sm text-zinc-400 underline">
          Importar outro arquivo
        </button>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      {/* Zona de drop */}
      {!preview && (
        <div
          onDrop={onDrop}
          onDragOver={onDragOver}
          onDragLeave={onDragLeave}
          onClick={() => inputRef.current?.click()}
          className={`
            relative cursor-pointer rounded-xl border-2 border-dashed p-8 text-center transition-all
            ${dragging
              ? 'border-green-400 bg-green-500/10'
              : 'border-zinc-700 hover:border-zinc-500 bg-zinc-900/50'
            }
          `}
        >
          <input
            ref={inputRef}
            type="file"
            accept=".csv,.xlsx,.xls,.pdf"
            className="hidden"
            onChange={onInputChange}
          />
          <div className="text-3xl mb-3">📁</div>
          <p className="text-zinc-300 font-medium">
            {status === 'lendo' ? 'Lendo arquivo...' : 'Arraste ou clique para importar'}
          </p>
          <p className="text-zinc-500 text-sm mt-1">
            CSV ou XLSX do Facebook, Instagram, Google Ads · PDF de relatórios
          </p>
        </div>
      )}

      {/* Preview */}
      {preview && status !== 'enviando' && (
        <div className="rounded-xl border border-zinc-700 bg-zinc-900 p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-zinc-300 font-medium">{arquivoAtual?.name}</p>
              <p className="text-zinc-500 text-sm">{preview.totalLinhas} linhas · {preview.colunas.length} colunas</p>
            </div>
            <button onClick={resetar} className="text-zinc-500 hover:text-zinc-300 text-sm">✕ Remover</button>
          </div>

          {/* Seletor de plataforma */}
          <div>
            <p className="text-zinc-400 text-sm mb-2">Plataforma detectada — confirme:</p>
            <div className="flex flex-wrap gap-2">
              {PLATAFORMAS.map(p => (
                <button
                  key={p.value}
                  onClick={() => setPlataformaSelecionada(p.value)}
                  className={`px-3 py-1.5 rounded-lg text-sm transition-all ${
                    plataformaSelecionada === p.value
                      ? 'bg-green-600 text-white'
                      : 'bg-zinc-800 text-zinc-400 hover:bg-zinc-700'
                  }`}
                >
                  {p.icon} {p.label}
                </button>
              ))}
            </div>
          </div>

          {/* Amostra de dados */}
          {preview.amostra.length > 0 && (
            <div className="overflow-x-auto">
              <p className="text-zinc-400 text-sm mb-2">Prévia:</p>
              <table className="text-xs w-full">
                <thead>
                  <tr>
                    {preview.colunas.slice(0, 5).map(c => (
                      <th key={c} className="text-left text-zinc-500 pb-1 pr-3 font-normal">{c}</th>
                    ))}
                    {preview.colunas.length > 5 && (
                      <th className="text-left text-zinc-600 pb-1 font-normal">+{preview.colunas.length - 5} cols</th>
                    )}
                  </tr>
                </thead>
                <tbody>
                  {preview.amostra.map((row, i) => (
                    <tr key={i} className="border-t border-zinc-800">
                      {preview.colunas.slice(0, 5).map(c => (
                        <td key={c} className="text-zinc-300 py-1 pr-3 truncate max-w-[120px]">{row[c]}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {preview.totalLinhas === 0 && arquivoAtual?.name.endsWith('.pdf') && (
            <p className="text-zinc-500 text-sm">
              📄 PDF detectado — os dados serão analisados pela IA do Radar após o envio.
            </p>
          )}
        </div>
      )}

      {/* Enviando */}
      {status === 'enviando' && (
        <div className="rounded-xl border border-zinc-700 bg-zinc-900 p-5 text-center">
          <div className="animate-pulse text-2xl mb-2">⏳</div>
          <p className="text-zinc-300">Processando e salvando dados...</p>
        </div>
      )}

      {/* Erro */}
      {erro && (
        <div className="rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-400">
          {erro}
        </div>
      )}

      {/* Botão enviar */}
      {preview && status !== 'enviando' && (
        <button
          onClick={enviar}
          className="w-full rounded-xl bg-green-600 hover:bg-green-500 text-white font-medium py-3 transition-colors"
        >
          Importar dados para o Radar
        </button>
      )}

      {/* Dica */}
      {!preview && (
        <p className="text-zinc-600 text-xs text-center">
          Exporte em: Meta Business Suite → Insights → Exportar dados · Google Ads → Relatórios → Baixar
        </p>
      )}
    </div>
  )
}
