import '@fontsource/bebas-neue/400.css'
import { ChevronLeft, Download, Share } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useLocation, useNavigate, useSearchParams } from 'react-router'
import { Button } from '../../components/ui'
import { useAuth } from '../auth/authContext'
import { formatNumber } from '../forecast/forecastFormat'
import { cloudinaryResized, type SessionPage } from '../sessions/sessionApi'
import { START_CROP } from '../sessions/story/crop'
import { drawSummary, FORMAT_HEIGHT, loadStoryFonts, STORY_W, type StoryAssets, type StoryFormat, type SummaryStory } from '../sessions/story/layouts'
import { DoneScreen, FormatSwitch } from '../sessions/story/StoryPage'
import { monthName, parsePeriod, periodRange, type Period } from './period'
import type { SurfSummary } from './summaryApi'

function loadImage(src: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error('Não foi possível carregar a imagem.'))
    img.src = src
  })
}

/**
 * /perfil/resumo/postar?periodo=… — imagem do resumo do mês, do ano ou de tudo (layout C1) para o story ou o feed.
 * A foto de fundo é a da sessão com a maior onda do período (ou a mais recente com foto); sem foto, fundo neon.
 */
export function SummaryStoryPage() {
  const { state, authRequest } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const raw = useSearchParams()[0].get('periodo')
  const period = useMemo(() => parsePeriod(raw), [raw])
  const periodKey = JSON.stringify(period)
  const username = state.status === 'authenticated' ? state.user.username : null
  const [summary, setSummary] = useState<SurfSummary | null>(null)
  const [assets, setAssets] = useState<StoryAssets | null>(null)
  const [format, setFormat] = useState<StoryFormat>('story')
  const [ready, setReady] = useState<{ key: string; file: File } | null>(null)
  const [done, setDone] = useState(false)
  const [repaint, setRepaint] = useState(0)
  const [error, setError] = useState<string | null>(null)
  const file = ready && ready.key === format ? ready.file : null

  // Resumo do período + a foto de fundo + logo e fontes.
  useEffect(() => {
    if (!username) return
    const p: Period = JSON.parse(periodKey)
    const query = p.kind === 'month' ? `?year=${p.year}&month=${p.month}` : p.kind === 'year' ? `?year=${p.year}` : ''
    const range = periodRange(p)
    const sessionsQuery = range ? `&fromUtc=${range.from.toISOString()}&toUtc=${range.to.toISOString()}` : ''
    let alive = true
    ;(async () => {
      try {
        const [s, page] = await Promise.all([
          authRequest<SurfSummary>(`/api/profiles/${encodeURIComponent(username)}/summary${query}`),
          authRequest<SessionPage>(`/api/profiles/${encodeURIComponent(username)}/sessions?pageSize=30${sessionsQuery}`),
        ])
        const withPhoto = page.items.filter((x) => x.photoUrls.length > 0)
        const best = withPhoto.find((x) => x.id === s.records.biggestWave?.sessionId) ?? withPhoto[0]
        const [photo, logo] = await Promise.all([
          best ? loadImage(cloudinaryResized(best.photoUrls[0], 1600)) : null,
          loadImage('/logo-sasurf-waves-256.png'),
          loadStoryFonts(),
        ])
        if (alive) {
          setSummary(s)
          setAssets({ photo, logo })
        }
      } catch {
        if (alive) setError('Não foi possível montar o resumo.')
      }
    })()
    return () => {
      alive = false
    }
  }, [authRequest, username, periodKey])

  const story = useMemo<SummaryStory | null>(() => {
    if (!summary || state.status !== 'authenticated') return null
    const name = state.user.displayName.toUpperCase()
    const first = Math.min(...summary.years)
    const [label, title, subtitle] =
      period.kind === 'month'
        ? ['MEU MÊS NO MAR', monthName(period.month).toUpperCase(), `${period.year} · ${name}`]
        : period.kind === 'year'
          ? ['MEU ANO NO MAR', String(period.year), name]
          : ['MINHA HISTÓRIA NO MAR', Number.isFinite(first) ? `DESDE ${first}` : 'DESDE O COMEÇO', name]
    const wave = summary.records.biggestWave?.value
    return {
      label,
      title,
      subtitle,
      stats: [
        [String(summary.sessions), summary.sessions === 1 ? 'SESSÃO' : 'SESSÕES'],
        [`${formatNumber(summary.hours, summary.hours % 1 ? 1 : 0)} H`, 'NA ÁGUA'],
        [String(summary.spots), summary.spots === 1 ? 'PRAIA' : 'PRAIAS'],
        [wave == null ? '—' : `${formatNumber(wave)} M`, 'MAIOR ONDA'],
      ],
    }
  }, [summary, state, period])

  // Imagem final pronta antes do toque (no iPhone o menu de compartilhar só abre logo depois do toque).
  useEffect(() => {
    if (!story || !assets) return
    const canvas = document.createElement('canvas')
    canvas.width = STORY_W
    canvas.height = FORMAT_HEIGHT[format]
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    drawSummary(ctx, story, assets, START_CROP, FORMAT_HEIGHT[format])
    canvas.toBlob((blob) => blob && setReady({ key: format, file: new File([blob], `sa-surf-waves-resumo-${format}.png`, { type: 'image/png' }) }), 'image/png')
  }, [story, assets, format])

  async function share() {
    if (!file) return
    if (navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ files: [file] })
        setDone(true)
      } catch {
        setRepaint((n) => n + 1)
      }
      return
    }
    const url = URL.createObjectURL(file)
    const a = document.createElement('a')
    a.href = url
    a.download = file.name
    a.click()
    URL.revokeObjectURL(url)
    setDone(true)
  }

  function leave() {
    if (location.key !== 'default') navigate(-1)
    else navigate('/perfil/resumo', { replace: true })
  }

  return (
    <main key={repaint} className="page-in relative min-h-full">
      {done ? (
        <DoneScreen file={file} format={format} onAnother={() => setDone(false)} onLeave={leave} />
      ) : (
        <div className="mx-auto max-w-[520px] px-4 pt-[max(1.25rem,env(safe-area-inset-top))] pb-32 lg:pt-10">
          <p className="text-[11px] font-extrabold tracking-[0.14em] text-white/55 uppercase">Resumo · Story / Feed</p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight">
            {period.kind === 'month' ? `Meu mês: ${monthName(period.month)}` : period.kind === 'year' ? `Meu ano: ${period.year}` : 'Minha história no mar'}
          </h1>
          {error && <p className="mt-10 text-center text-sm text-white/75">{error}</p>}
          {!error && <FormatSwitch format={format} onChange={setFormat} />}
          {!error && (story && assets ? <Preview story={story} assets={assets} format={format} /> : <div className="mx-auto mt-4 h-[400px] w-[225px] animate-pulse rounded-2xl bg-white/10" />)}
          <p className="mt-3 text-center text-xs text-white/55">
            No iPhone: escolha {format === 'story' ? 'Instagram → Stories' : 'Instagram → Feed'}, ou Salvar Imagem.
          </p>
          <p className="mt-1 text-center text-[13px] text-white/70">
            Marca a gente: <span className="font-extrabold text-sky-300">@sa.surf</span> 🤙
          </p>
          <div className="mt-6 flex gap-3">
            <button type="button" onClick={leave} className="flex flex-1 items-center justify-center gap-1 rounded-full bg-white/10 py-3 text-sm font-bold hover:bg-white/15">
              <ChevronLeft className="size-4" /> Cancelar
            </button>
            <Button type="button" className="flex-[2] inline-flex items-center justify-center gap-2" disabled={!file} onClick={share}>
              {typeof navigator.canShare === 'function' ? <Share className="size-4.5" /> : <Download className="size-4.5" />}
              {file ? 'Compartilhar' : 'Preparando…'}
            </Button>
          </div>
        </div>
      )}
    </main>
  )
}

function Preview({ story, assets, format }: { story: SummaryStory; assets: StoryAssets; format: StoryFormat }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const canvas = ref.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return
    const H = FORMAT_HEIGHT[format]
    ctx.setTransform(canvas.width / STORY_W, 0, 0, canvas.height / H, 0, 0)
    drawSummary(ctx, story, assets, START_CROP, H)
  }, [story, assets, format])
  return (
    <canvas
      key={format}
      ref={ref}
      width={STORY_W / 2}
      height={FORMAT_HEIGHT[format] / 2}
      className={`mx-auto mt-4 block w-[225px] rounded-2xl ring-1 ring-white/20 ${format === 'story' ? 'h-[400px]' : 'h-[281px]'}`}
    />
  )
}
