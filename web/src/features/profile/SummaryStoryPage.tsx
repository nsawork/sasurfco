import '@fontsource/bebas-neue/400.css'
import { Check, ChevronLeft, Download, Share } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useLocation, useNavigate, useSearchParams } from 'react-router'
import { Button } from '../../components/ui'
import { useAuth } from '../auth/authContext'
import { formatNumber } from '../forecast/forecastFormat'
import { cloudinaryResized, type SessionPage } from '../sessions/sessionApi'
import { START_CROP, type Crop } from '../sessions/story/crop'
import { drawSummary, FORMAT_HEIGHT, loadStoryFonts, STORY_W, type StoryAssets, type StoryFormat, type SummaryStory } from '../sessions/story/layouts'
import { AdjustFrame, DoneScreen, FormatSwitch } from '../sessions/story/StoryPage'
import { monthName, parsePeriod, periodRange } from './period'
import type { SurfSummary } from './summaryApi'

/** Os 3 passos, como no Story / Feed da sessão: foto, ajuste e compartilhar. */
type Step = 1 | 2 | 3

const STEP_TITLE: Record<Step, string> = { 1: 'Escolha a foto', 2: 'Ajuste a foto', 3: 'Compartilhe' }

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
 * /perfil/resumo/postar?periodo=… — imagem do resumo do mês, do ano ou de tudo (layout C1) para o story ou o feed,
 * em 3 passos: escolher uma das fotos das sessões do período (a da maior onda já vem marcada), ajustar e compartilhar.
 * Período sem foto: vai direto ao passo 3, com o fundo neon.
 */
export function SummaryStoryPage() {
  const { state, authRequest } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const raw = useSearchParams()[0].get('periodo')
  const period = useMemo(() => parsePeriod(raw), [raw])
  const username = state.status === 'authenticated' ? state.user.username : null
  const [summary, setSummary] = useState<SurfSummary | null>(null)
  /** Fotos das sessões do período, da mais nova para a mais antiga (a da maior onda vai para a frente). */
  const [photos, setPhotos] = useState<string[] | null>(null)
  const [step, setStep] = useState<Step>(1)
  const [photoUrl, setPhotoUrl] = useState<string | null>(null)
  const [loaded, setLoaded] = useState<{ url: string; assets: StoryAssets } | null>(null)
  const [crop, setCrop] = useState<Crop>(START_CROP)
  const [format, setFormat] = useState<StoryFormat>('story')
  const [ready, setReady] = useState<{ key: string; file: File } | null>(null)
  const [done, setDone] = useState(false)
  const [repaint, setRepaint] = useState(0)
  const [error, setError] = useState<string | null>(null)
  const assets = loaded && loaded.url === (photoUrl ?? '') ? loaded.assets : null
  const fileKey = `${photoUrl}|${format}|${crop.zoom}|${crop.dx}|${crop.dy}`
  const file = ready && ready.key === fileKey ? ready.file : null

  // Resumo do período + as fotos das sessões dele.
  useEffect(() => {
    if (!username) return
    const query = period.kind === 'month' ? `?year=${period.year}&month=${period.month}` : period.kind === 'year' ? `?year=${period.year}` : ''
    const range = periodRange(period)
    const sessionsQuery = range ? `&fromUtc=${range.from.toISOString()}&toUtc=${range.to.toISOString()}` : ''
    let alive = true
    Promise.all([
      authRequest<SurfSummary>(`/api/profiles/${encodeURIComponent(username)}/summary${query}`),
      authRequest<SessionPage>(`/api/profiles/${encodeURIComponent(username)}/sessions?pageSize=30${sessionsQuery}`),
    ]).then(
      ([s, page]) => {
        if (!alive) return
        const best = page.items.find((x) => x.id === s.records.biggestWave?.sessionId && x.photoUrls.length > 0)
        const all = page.items.flatMap((x) => x.photoUrls)
        const list = best ? [best.photoUrls[0], ...all.filter((u) => u !== best.photoUrls[0])] : all
        setSummary(s)
        setPhotos(list)
        setPhotoUrl(list[0] ?? null)
        if (list.length === 0) setStep(3) // sem foto no período: fundo neon, sem escolher nem ajustar
      },
      () => alive && setError('Não foi possível montar o resumo.'),
    )
    return () => {
      alive = false
    }
  }, [authRequest, username, period])

  // A foto escolhida (ou nenhuma) + logo + fontes.
  useEffect(() => {
    if (photos === null) return
    let alive = true
    Promise.all([photoUrl ? loadImage(cloudinaryResized(photoUrl, 1600)) : null, loadImage('/logo-sasurf-waves-256.png'), loadStoryFonts()]).then(
      ([photo, logo]) => alive && setLoaded({ url: photoUrl ?? '', assets: { photo, logo } }),
      () => alive && setError('Não foi possível carregar a foto.'),
    )
    return () => {
      alive = false
    }
  }, [photoUrl, photos])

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
    if (step !== 3 || !story || !assets) return
    const canvas = document.createElement('canvas')
    canvas.width = STORY_W
    canvas.height = FORMAT_HEIGHT[format]
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    drawSummary(ctx, story, assets, crop, FORMAT_HEIGHT[format])
    canvas.toBlob((blob) => blob && setReady({ key: fileKey, file: new File([blob], `sa-surf-waves-resumo-${format}.png`, { type: 'image/png' }) }), 'image/png')
  }, [step, story, assets, crop, format, fileKey])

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

  const noPhotos = photos !== null && photos.length === 0
  const periodTitle = period.kind === 'month' ? `mês de ${monthName(period.month)}` : period.kind === 'year' ? `ano de ${period.year}` : 'tudo'

  return (
    <main key={repaint} className="page-in relative min-h-full">
      {done ? (
        <DoneScreen
          file={file}
          format={format}
          onAnother={() => {
            setDone(false)
            setStep(3)
          }}
          onLeave={leave}
        />
      ) : (
        <div className="mx-auto max-w-[520px] px-4 pt-[max(1.25rem,env(safe-area-inset-top))] pb-32 lg:pt-10">
          {/* Igual ao Story / Feed da sessão: barra dos 3 passos em cima. */}
          <div className="flex gap-1.5" aria-hidden="true">
            {([1, 2, 3] as const).map((n) => (
              <span key={n} className={`h-1 flex-1 rounded-full ${n <= step ? 'bg-sky-400 shadow-[0_0_8px_#38bdf8]' : 'bg-white/15'}`} />
            ))}
          </div>
          <p className="mt-3 text-[11px] font-extrabold tracking-[0.14em] text-white/55 uppercase">
            Resumo · {periodTitle} · Passo {step} de 3
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight">{STEP_TITLE[step]}</h1>

          {error && <p className="mt-10 text-center text-sm text-white/75">{error}</p>}
          {!error && photos === null && <div className="h-80" aria-busy="true" />}

          {!error && photos && step === 1 && (
            <section className="mt-4">
              <p className="text-sm text-white/55">Fotos das suas sessões deste período. A da maior onda já vem marcada.</p>
              <div className="mt-4 grid grid-cols-3 gap-2">
                {photos.map((url) => (
                  <button
                    key={url}
                    type="button"
                    onClick={() => {
                      if (url !== photoUrl) setCrop(START_CROP)
                      setPhotoUrl(url)
                    }}
                    aria-pressed={url === photoUrl}
                    className={`relative aspect-[4/5] overflow-hidden rounded-xl transition ${url === photoUrl ? 'ring-3 ring-sky-400' : 'opacity-75 hover:opacity-100'}`}
                  >
                    <img src={cloudinaryResized(url, 300)} alt="" className="size-full object-cover" loading="lazy" />
                    {url === photoUrl && (
                      <span className="absolute top-1.5 right-1.5 grid size-6 place-items-center rounded-full bg-sky-500 text-white">
                        <Check className="size-4" />
                      </span>
                    )}
                  </button>
                ))}
              </div>
            </section>
          )}

          {!error && photos && step === 2 && (
            <section className="mt-1">
              <FormatSwitch format={format} onChange={setFormat} />
              <p className="mt-3 text-sm text-white/55">Arraste para escolher a parte que aparece. Dois dedos (ou a barra) para zoom.</p>
              {assets ? (
                <AdjustFrame assets={assets} crop={crop} format={format} onChange={setCrop} />
              ) : (
                <div className={`mx-auto mt-4 w-full max-w-[340px] animate-pulse rounded-3xl bg-white/10 ${format === 'story' ? 'aspect-[9/16]' : 'aspect-[4/5]'}`} />
              )}
            </section>
          )}

          {!error && photos && step === 3 && (
            <section className="mt-1">
              <FormatSwitch format={format} onChange={setFormat} />
              {story && assets ? (
                <Preview story={story} assets={assets} crop={crop} format={format} />
              ) : (
                <div className="mx-auto mt-4 h-[400px] w-[225px] animate-pulse rounded-2xl bg-white/10" />
              )}
              <p className="mt-3 text-center text-xs text-white/55">
                No iPhone: escolha {format === 'story' ? 'Instagram → Stories' : 'Instagram → Feed'}, ou Salvar Imagem.
              </p>
              <p className="mt-1 text-center text-[13px] text-white/70">
                Marca a gente: <span className="font-extrabold text-sky-300">@sa.surf</span> 🤙
              </p>
            </section>
          )}

          {/* Botões embaixo, como no Story / Feed da sessão. */}
          {!error && photos && (
            <div className="mt-6 flex gap-3">
              <button
                type="button"
                onClick={() => (step === 1 || noPhotos ? leave() : setStep((step - 1) as Step))}
                className="flex flex-1 items-center justify-center gap-1 rounded-full bg-white/10 py-3 text-sm font-bold hover:bg-white/15"
              >
                <ChevronLeft className="size-4" /> {step === 1 || noPhotos ? 'Cancelar' : 'Voltar'}
              </button>
              {step < 3 ? (
                <Button type="button" className="flex-[2]" disabled={!photoUrl || (step === 2 && !assets)} onClick={() => setStep((step + 1) as Step)}>
                  Próximo
                </Button>
              ) : (
                <Button type="button" className="flex-[2] inline-flex items-center justify-center gap-2" disabled={!file} onClick={share}>
                  {typeof navigator.canShare === 'function' ? <Share className="size-4.5" /> : <Download className="size-4.5" />}
                  {file ? 'Compartilhar' : 'Preparando…'}
                </Button>
              )}
            </div>
          )}
        </div>
      )}
    </main>
  )
}

function Preview({ story, assets, crop, format }: { story: SummaryStory; assets: StoryAssets; crop: Crop; format: StoryFormat }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const canvas = ref.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return
    const H = FORMAT_HEIGHT[format]
    ctx.setTransform(canvas.width / STORY_W, 0, 0, canvas.height / H, 0, 0)
    drawSummary(ctx, story, assets, crop, H)
  }, [story, assets, crop, format])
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
