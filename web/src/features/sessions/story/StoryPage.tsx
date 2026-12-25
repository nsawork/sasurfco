import '@fontsource/bebas-neue/400.css'
import { Check, ChevronLeft, Download, Share } from 'lucide-react'
import { useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import { useLocation, useNavigate, useParams, useSearchParams } from 'react-router'
import { Button } from '../../../components/ui'
import { badgeStyle, badgeText, type Achievement } from '../../achievements/achievements'
import { useAuth } from '../../auth/authContext'
import { cloudinaryResized, type Session } from '../sessionApi'
import { ANIMATED_LAYOUTS, canRecordVideo, drawFrame, recordVideo, VIDEO_SECONDS, type AnimatedLayout } from './animated'
import { clampCrop, coverPlacement, START_CROP, type Crop } from './crop'
import { ACHIEVEMENT_LAYOUT, FORMAT_HEIGHT, loadStoryFonts, STORY_LAYOUTS, STORY_W, type StoryAssets, type StoryFormat, type StoryLayout } from './layouts'
import { storyData, type StoryData } from './storyData'

/** Os 3 passos, na ordem (1 = foto, 2 = ajuste, 3 = layout). */
type Step = 1 | 2 | 3

const STEP_TITLE: Record<Step, string> = { 1: 'Escolha a foto', 2: 'Ajuste a foto', 3: 'Escolha o layout' }

/** Carrega uma imagem que vai para o canvas (o Cloudinary libera para outros sites, então o canvas pode exportar). */
function loadImage(src: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error('Não foi possível carregar a foto.'))
    img.src = src
  })
}

function render(canvas: HTMLCanvasElement, layout: StoryLayout, data: StoryData, assets: StoryAssets, crop: Crop, format: StoryFormat) {
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  const H = FORMAT_HEIGHT[format]
  ctx.setTransform(canvas.width / STORY_W, 0, 0, canvas.height / H, 0, 0)
  ctx.clearRect(0, 0, STORY_W, H)
  layout.draw(ctx, data, assets, crop, H)
}

/**
 * /sessoes/:id/story — imagem da sessão para o story do Instagram, em 3 passos: escolher uma das fotos da sessão,
 * arrastar (e dar zoom) para ajustar no quadro em pé, e escolher um dos layouts. A imagem é montada no próprio
 * celular e sai pelo menu de compartilhar (Instagram, salvar na galeria...). Só para as sessões da própria pessoa.
 * Com ?conquista=id: a imagem daquela conquista (o selo novo e a coleção); sem foto na sessão, vai direto ao passo 3.
 */
export function StoryPage() {
  const { id = '' } = useParams()
  const { authRequest } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const conquistaId = useSearchParams()[0].get('conquista')
  const [achievements, setAchievements] = useState<Achievement[] | null>(null)
  const layouts = useMemo(() => (conquistaId ? [ACHIEVEMENT_LAYOUT] : STORY_LAYOUTS), [conquistaId])
  const [session, setSession] = useState<Session | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [step, setStep] = useState<Step>(1)
  const [photoUrl, setPhotoUrl] = useState<string | null>(null)
  // Guardados junto com "de quê" são: trocar de foto (ou de ajuste/layout) já invalida sem precisar limpar o estado.
  const [loaded, setLoaded] = useState<{ url: string; assets: StoryAssets } | null>(null)
  const [crop, setCrop] = useState<Crop>(START_CROP)
  const [layout, setLayout] = useState(0)
  /** Story (9:16) ou post do feed (4:5): muda o quadro do ajuste e o tamanho da imagem. */
  const [format, setFormat] = useState<StoryFormat>('story')
  const [ready, setReady] = useState<{ key: string; file: File } | null>(null)
  /** Imagem já enviada: mostra a tela de concluído (e, ao trocar a tela inteira, some a sobra do menu do iPhone). */
  const [done, setDone] = useState(false)
  /** Muda a cada cancelamento do menu de compartilhar: redesenha a tela para a sobra cinza do iPhone sumir. */
  const [repaint, setRepaint] = useState(0)
  const assets = loaded && loaded.url === (photoUrl ?? '') ? loaded.assets : null
  const fileKey = `${photoUrl}|${format}|${layout}|${crop.zoom}|${crop.dx}|${crop.dy}`
  const file = ready && ready.key === fileKey ? ready.file : null
  /** Passo 3: imagem parada ou story animado (vídeo de 6 s, sempre em pé). Só nas sessões, não na conquista. */
  const [mode, setMode] = useState<'foto' | 'video'>('foto')
  const [anim, setAnim] = useState(0)
  const videoKey = `${photoUrl}|${anim}|${crop.zoom}|${crop.dx}|${crop.dy}`
  const [video, setVideo] = useState<{ key: string; file: File } | null>(null)
  const videoFile = video && video.key === videoKey ? video.file : null
  /** Gravando: de 0 a 1 (null = parado). */
  const [recording, setRecording] = useState<number | null>(null)
  const showVideo = mode === 'video' && !conquistaId
  const shareFile = showVideo ? videoFile : file

  useEffect(() => {
    authRequest<Session>(`/api/sessions/${id}`).then(
      (s) => {
        if (!s.isMine) return setError('Só dá para criar story das suas sessões.')
        setSession(s)
        setPhotoUrl(s.photoUrls[0] ?? null) // a primeira já vem marcada; com uma foto só, é só tocar em "Próximo"
        if (conquistaId && s.photoUrls.length === 0) setStep(3) // conquista de sessão sem foto: fundo neon, sem ajuste

      },
      () => setError('Não foi possível abrir a sessão.'),
    )
  }, [id, authRequest, conquistaId])

  useEffect(() => {
    if (!conquistaId) return
    authRequest<Achievement[]>('/api/me/achievements').then(setAchievements, () => setError('Não foi possível carregar a conquista.'))
  }, [authRequest, conquistaId])

  // Foto em boa resolução (1600 px) + logo + fontes: só depois disso dá para desenhar.
  // Sem foto (só na conquista): carrega a logo e as fontes, e o fundo vira o neon.
  useEffect(() => {
    if (!session || (!photoUrl && !conquistaId)) return
    let alive = true
    Promise.all([photoUrl ? loadImage(cloudinaryResized(photoUrl, 1600)) : null, loadImage('/logo-sasurf-waves-256.png'), loadStoryFonts()]).then(
      ([photo, logo]) => alive && setLoaded({ url: photoUrl ?? '', assets: { photo, logo } }),
      () => alive && setError('Não foi possível carregar a foto.'),
    )
    return () => {
      alive = false
    }
  }, [photoUrl, session, conquistaId])

  const data = useMemo(() => {
    if (!session) return null
    const base = storyData(session)
    if (!conquistaId) return base
    const target = achievements?.find((a) => a.id === conquistaId && a.unlocked)
    if (!achievements || !target) return null
    const asBadge = (a: Achievement) => ({ style: badgeStyle(a.group), text: badgeText(a) })
    const unlocked = achievements.filter((a) => a.unlocked).sort((x, y) => (x.unlockedAtUtc ?? '').localeCompare(y.unlockedAtUtc ?? ''))
    return {
      ...base,
      achievement: { title: target.title, badge: asBadge(target), collection: unlocked.map(asBadge), unlocked: unlocked.length, total: achievements.length },
    }
  }, [session, conquistaId, achievements])
  const missingAchievement = conquistaId && achievements && !achievements.some((a) => a.id === conquistaId && a.unlocked)

  // A imagem final fica pronta antes do toque em "Compartilhar": no iPhone o menu só abre logo depois do toque.
  useEffect(() => {
    if (step !== 3 || !assets || !data || !session) return
    const canvas = document.createElement('canvas')
    canvas.width = STORY_W
    canvas.height = FORMAT_HEIGHT[format]
    render(canvas, layouts[layout] ?? layouts[0], data, assets, crop, format)
    const name = `sa-surf-waves-${conquistaId ?? session.spot.slug}-${format}.png`
    canvas.toBlob((blob) => blob && setReady({ key: fileKey, file: new File([blob], name, { type: 'image/png' }) }), 'image/png')
  }, [step, assets, data, session, layout, layouts, crop, format, fileKey, conquistaId])

  async function generateVideo() {
    if (!assets || !data || recording !== null) return
    setRecording(0)
    setError(null)
    try {
      const recorded = await recordVideo(ANIMATED_LAYOUTS[anim], data, assets, crop, setRecording)
      setVideo({ key: videoKey, file: recorded })
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Não foi possível gravar o vídeo.')
    } finally {
      setRecording(null)
    }
  }

  async function share() {
    const file = shareFile
    if (!file) return
    if (navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ files: [file] })
        setDone(true)
      } catch {
        setRepaint((n) => n + 1) // cancelou: fica no passo 3, só redesenha
      }
      return
    }
    // Computador (ou navegador sem compartilhar arquivo): baixa a imagem.
    const url = URL.createObjectURL(file)
    const a = document.createElement('a')
    a.href = url
    a.download = file.name
    a.click()
    URL.revokeObjectURL(url)
    setDone(true)
  }

  // Sair sem postar: volta pela história do navegador (assim o "voltar" da sessão leva ao feed, e não de novo ao
  // story). Se a página foi aberta direto pelo endereço, não há para onde voltar: vai para a sessão, trocando esta.
  function leave() {
    if (location.key !== 'default') navigate(-1)
    else navigate(`/sessoes/${id}`, { replace: true })
  }

  return (
    <main key={repaint} className="page-in relative min-h-full">
      {done ? (
        <DoneScreen
          file={shareFile}
          format={showVideo ? 'story' : format}
          onAnother={() => {
            setDone(false)
            setStep(3)
          }}
          onLeave={leave}
        />
      ) : (
      <div className="mx-auto max-w-[520px] px-4 pt-[max(1.25rem,env(safe-area-inset-top))] pb-32 lg:pt-10">
        {/* Igual ao "nova sessão": barra dos 3 passos em cima. */}
        <div className="flex gap-1.5" aria-hidden="true">
          {([1, 2, 3] as const).map((n) => (
            <span key={n} className={`h-1 flex-1 rounded-full ${n <= step ? 'bg-sky-400 shadow-[0_0_8px_#38bdf8]' : 'bg-white/15'}`} />
          ))}
        </div>
        <p className="mt-3 text-[11px] font-extrabold tracking-[0.14em] text-white/55 uppercase">
          {conquistaId ? 'Conquista' : 'Story / Feed'} · Passo {step} de 3
        </p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight">{conquistaId && step === 3 ? 'Sua conquista' : STEP_TITLE[step]}</h1>

        {error && <p className="mt-10 text-center text-sm text-white/75">{error}</p>}
        {!error && missingAchievement && <p className="mt-10 text-center text-sm text-white/75">Essa conquista ainda não é sua.</p>}
        {!error && !session && <div className="h-80" aria-busy="true" />}

        {!error && session && step === 1 && (
          <section className="mt-4">
            <p className="text-sm text-white/55">Toque na foto que vai na imagem.</p>
            <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-3">
              {session.photoUrls.map((url) => (
                <button
                  key={url}
                  type="button"
                  onClick={() => {
                    if (url !== photoUrl) setCrop(START_CROP)
                    setPhotoUrl(url)
                  }}
                  aria-pressed={url === photoUrl}
                  className={`relative aspect-[4/5] overflow-hidden rounded-2xl transition ${url === photoUrl ? 'ring-3 ring-sky-400' : 'opacity-75 hover:opacity-100'}`}
                >
                  <img src={cloudinaryResized(url, 400)} alt="" className="size-full object-cover" />
                  {url === photoUrl && (
                    <span className="absolute top-2 right-2 grid size-6 place-items-center rounded-full bg-sky-500 text-white">
                      <Check className="size-4" />
                    </span>
                  )}
                </button>
              ))}
            </div>
          </section>
        )}

        {!error && session && step === 2 && (
          <section className="mt-1">
            <FormatSwitch format={format} onChange={setFormat} />
            <p className="mt-3 text-sm text-white/55">Arraste para escolher a parte que aparece. Dois dedos (ou a barra) para zoom.</p>
            {assets && data ? (
              <AdjustFrame assets={assets} crop={crop} format={format} onChange={setCrop} />
            ) : (
              <div className={`mx-auto mt-4 w-full max-w-[340px] animate-pulse rounded-3xl bg-white/10 ${format === 'story' ? 'aspect-[9/16]' : 'aspect-[4/5]'}`} />
            )}
          </section>
        )}

        {!error && session && step === 3 && assets && data && (
          <section className="mt-1">
            {!conquistaId && <ModeSwitch mode={mode} onChange={setMode} />}
            {showVideo ? (
              <AnimatedPicker index={anim} onChange={setAnim} data={data} assets={assets} crop={crop} />
            ) : (
            <>
            <FormatSwitch format={format} onChange={setFormat} />
            {layouts.length > 1 && <p className="mt-3 text-sm text-white/55">Deslize para ver os {layouts.length} e toque no que mais gostar.</p>}
            {/* py-2: espaço para o contorno azul do escolhido não ser cortado pela rolagem. */}
            <div className="no-scrollbar -mx-4 mt-3 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 py-2">
              {layouts.map((l, i) => (
                <button key={l.id} type="button" onClick={() => setLayout(i)} className={`shrink-0 snap-center text-center ${layouts.length === 1 ? 'mx-auto' : ''}`} aria-pressed={layout === i}>
                  <LayoutPreview layout={l} data={data} assets={assets} crop={crop} format={format} selected={layout === i} />
                  <span className={`mt-2 inline-flex items-center gap-1 text-sm font-bold ${layout === i ? 'text-sky-300' : 'text-white/70'}`}>
                    {layout === i && <Check className="size-4" />} {l.name}
                  </span>
                </button>
              ))}
            </div>
            </>
            )}
            <p className="mt-1 text-center text-xs text-white/55">
              No iPhone: escolha {showVideo || format === 'story' ? 'Instagram → Stories' : 'Instagram → Feed'}, ou {showVideo ? 'Salvar Vídeo' : 'Salvar Imagem'}.
            </p>
            {/* Lembrete para marcar o perfil do Sá Surf na postagem (o Instagram não deixa marcar por fora). */}
            <div className="mt-4 text-center leading-snug">
              <img
                src="/logo-sasurf-waves-256.png"
                alt=""
                width={34}
                height={34}
                className="mx-auto size-[34px] rounded-full border-[1.5px] border-white bg-white shadow-md shadow-black/30"
              />
              <p className="mt-1.5 font-display text-base font-bold">Valeu a queda! 🤙</p>
              <p className="text-[13px] text-white/70">
                Marca a gente: <span className="font-extrabold text-sky-300">@sa.surf</span>
              </p>
            </div>
          </section>
        )}

        {/* Botões embaixo, como no "nova sessão": Cancelar/Voltar e Próximo/Compartilhar. */}
        {!error && session && (
          <div className="mt-6 flex gap-3">
            <button
              type="button"
              onClick={() => (step === 1 || (step === 3 && session.photoUrls.length === 0) ? leave() : setStep((step - 1) as Step))}
              className="flex flex-1 items-center justify-center gap-1 rounded-full bg-white/10 py-3 text-sm font-bold hover:bg-white/15"
            >
              <ChevronLeft className="size-4" /> {step === 1 || session.photoUrls.length === 0 ? 'Cancelar' : 'Voltar'}
            </button>
            {step < 3 ? (
              <Button type="button" className="flex-[2]" disabled={!photoUrl || (step === 2 && !assets)} onClick={() => setStep((step + 1) as Step)}>
                Próximo
              </Button>
            ) : (
              showVideo && !videoFile ? (
                // O vídeo é gravado na hora (leva os 6 s); depois o botão vira "Compartilhar".
                <Button type="button" className="flex-[2]" disabled={recording !== null || !canRecordVideo()} onClick={generateVideo}>
                  {recording !== null ? `Gerando vídeo… ${Math.round(recording * 100)}%` : 'Gerar vídeo'}
                </Button>
              ) : (
                <Button type="button" className="flex-[2] inline-flex items-center justify-center gap-2" disabled={!shareFile} onClick={share}>
                  {typeof navigator.canShare === 'function' ? <Share className="size-4.5" /> : <Download className="size-4.5" />}
                  {shareFile ? (showVideo ? 'Compartilhar vídeo' : 'Compartilhar') : 'Preparando…'}
                </Button>
              )
            )}
          </div>
        )}
      </div>
      )}
    </main>
  )
}

/**
 * Depois de enviar: a miniatura da imagem que foi enviada (inclinada, com um ✓ verde), o lembrete de marcar o
 * @sa.surf e os caminhos para fazer outra ou sair.
 */
export function DoneScreen({ file, format, onAnother, onLeave }: {
  file: File | null
  format: StoryFormat
  onAnother(): void
  onLeave(): void
}) {
  // Endereço temporário da imagem (no próprio celular), liberado ao sair da tela.
  const url = useMemo(() => (file ? URL.createObjectURL(file) : null), [file])
  useEffect(() => () => {
    if (url) URL.revokeObjectURL(url)
  }, [url])

  return (
    <div className="mx-auto flex min-h-[70dvh] max-w-[520px] flex-col items-center justify-center px-6 pt-[max(1.25rem,env(safe-area-inset-top))] pb-32 text-center">
      <div className="relative">
        <div className={`done-pop -rotate-4 overflow-hidden rounded-2xl bg-white/10 shadow-[0_14px_30px_rgb(0_0_0/0.6)] ${format === 'story' ? 'h-[266px] w-[150px]' : 'h-[212px] w-[170px]'}`}>
          {url &&
            (file?.type.startsWith('video') ? (
              <video src={url} autoPlay muted loop playsInline className="size-full object-cover" aria-label="O vídeo enviado" />
            ) : (
              <img src={url} alt="A imagem enviada" className="size-full object-cover" />
            ))}
        </div>
        <span className="done-pop absolute -right-3.5 -bottom-3.5 grid size-11 place-items-center rounded-full bg-emerald-400 text-abyss [animation-delay:0.3s]">
          <Check className="size-6" strokeWidth={3.5} />
        </span>
      </div>
      <h1 className="mt-8 font-display text-3xl font-semibold">Imagem enviada!</h1>
      <p className="mt-2 text-sm text-white/70">
        Agora é só postar. Não esquece de marcar o <span className="font-extrabold text-sky-300">@sa.surf</span> 🤙
      </p>
      <div className="mt-8 flex w-full gap-3">
        <button type="button" onClick={onLeave} className="flex-1 rounded-full bg-white/10 py-3 text-sm font-bold hover:bg-white/15">
          Voltar para a sessão
        </button>
        <Button type="button" className="flex-1" onClick={onAnother}>
          Criar outra
        </Button>
      </div>
    </div>
  )
}

/** Prévia de um layout (desenhada em tamanho menor, mas com a mesma conta da imagem final). */
function LayoutPreview({ layout, data, assets, crop, format, selected }: {
  layout: StoryLayout
  data: StoryData
  assets: StoryAssets
  crop: Crop
  format: StoryFormat
  selected: boolean
}) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    if (ref.current) render(ref.current, layout, data, assets, crop, format)
  }, [layout, data, assets, crop, format])
  return (
    <canvas
      key={format}
      ref={ref}
      width={STORY_W / 2}
      height={FORMAT_HEIGHT[format] / 2}
      className={`block w-[225px] rounded-2xl transition ${format === 'story' ? 'h-[400px]' : 'h-[281px]'} ${selected ? 'ring-3 ring-sky-400' : 'opacity-80'}`}
    />
  )
}

/** Quadro em pé com a foto: arrastar move, pinça (dois dedos), roda do mouse ou a barra dão zoom. */
/** Foto (imagem parada) ou vídeo animado. */
function ModeSwitch({ mode, onChange }: { mode: 'foto' | 'video'; onChange(m: 'foto' | 'video'): void }) {
  const option = (value: 'foto' | 'video', label: string) => (
    <button
      type="button"
      onClick={() => onChange(value)}
      aria-pressed={mode === value}
      className={`flex-1 rounded-full py-1.5 text-sm font-bold transition ${mode === value ? 'bg-white text-abyss' : 'text-white/70 hover:text-white'}`}
    >
      {label}
    </button>
  )
  return (
    <div className="mt-3 flex rounded-full border border-white/15 p-1">
      {option('foto', 'Foto')}
      {option('video', 'Vídeo animado')}
    </div>
  )
}

/** As 4 animações lado a lado: a escolhida fica animando; as outras mostram o quadro final. */
function AnimatedPicker({ index, onChange, data, assets, crop }: { index: number; onChange(i: number): void; data: StoryData; assets: StoryAssets; crop: Crop }) {
  if (!canRecordVideo())
    return <p className="mt-4 rounded-xl bg-white/5 px-3 py-2.5 text-sm text-white/70">Este navegador não consegue gravar vídeo. No iPhone, use o app instalado ou o Safari atualizado.</p>
  return (
    <>
      <p className="mt-3 text-sm text-white/55">Vídeo de {VIDEO_SECONDS} segundos, em formato de story. Toque para escolher e depois em "Gerar vídeo".</p>
      <div className="no-scrollbar -mx-4 mt-3 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 py-2">
        {ANIMATED_LAYOUTS.map((l, i) => (
          <button key={l.id} type="button" onClick={() => onChange(i)} className="shrink-0 snap-center text-center" aria-pressed={index === i}>
            <AnimatedPreview layout={l} playing={index === i} data={data} assets={assets} crop={crop} />
            <span className={`mt-2 inline-flex items-center gap-1 text-sm font-bold ${index === i ? 'text-sky-300' : 'text-white/70'}`}>
              {index === i && <Check className="size-4" />} {l.name}
            </span>
          </button>
        ))}
      </div>
    </>
  )
}

function AnimatedPreview({ layout, playing, data, assets, crop }: { layout: AnimatedLayout; playing: boolean; data: StoryData; assets: StoryAssets; crop: Crop }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const canvas = ref.current
    if (!canvas) return
    if (!playing) return drawFrame(canvas, layout, 1, data, assets, crop)
    let raf = 0
    const started = performance.now()
    const tick = (now: number) => {
      // Repete os 6 s com uma pausinha no fim.
      const cycle = ((now - started) / 1000) % (VIDEO_SECONDS + 1)
      drawFrame(canvas, layout, Math.min(1, cycle / VIDEO_SECONDS), data, assets, crop)
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [layout, playing, data, assets, crop])
  return <canvas ref={ref} width={360} height={640} className={`block h-[400px] w-[225px] rounded-2xl transition ${playing ? 'ring-3 ring-sky-400' : 'opacity-80'}`} />
}

/** Story (9:16) ou Feed (4:5). */
export function FormatSwitch({ format, onChange }: { format: StoryFormat; onChange(f: StoryFormat): void }) {
  const option = (value: StoryFormat, label: string) => (
    <button
      type="button"
      onClick={() => onChange(value)}
      aria-pressed={format === value}
      className={`flex-1 rounded-full py-1.5 text-sm font-bold transition ${format === value ? 'bg-sky-500 text-white' : 'text-white/70 hover:text-white'}`}
    >
      {label}
    </button>
  )
  return (
    <div className="mt-3 flex rounded-full bg-white/10 p-1">
      {option('story', 'Story')}
      {option('feed', 'Feed (4:5)')}
    </div>
  )
}

export function AdjustFrame({ assets, crop, format, onChange }: { assets: StoryAssets; crop: Crop; format: StoryFormat; onChange(c: Crop): void }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const pointers = useRef(new Map<number, { x: number; y: number }>())
  const pinch = useRef<{ distance: number; zoom: number } | null>(null)
  const photo = assets.photo! // o ajuste só aparece quando a sessão tem foto
  const [frameW, frameH] = format === 'story' ? [9, 16] : [4, 5]
  const set = (c: Crop) => onChange(clampCrop(photo.naturalWidth, photo.naturalHeight, frameW, frameH, c))

  useEffect(() => {
    const canvas = ref.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return
    const rect = { x: 0, y: 0, w: canvas.width, h: canvas.height }
    const p = coverPlacement(photo.naturalWidth, photo.naturalHeight, rect, crop)
    ctx.clearRect(0, 0, rect.w, rect.h)
    ctx.drawImage(photo, p.x, p.y, p.w, p.h)
  }, [photo, crop, format]) // format: trocar Story/Feed cria um quadro novo, que precisa ser desenhado

  function down(e: ReactPointerEvent<HTMLCanvasElement>) {
    e.currentTarget.setPointerCapture(e.pointerId)
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()]
      pinch.current = { distance: Math.hypot(a.x - b.x, a.y - b.y), zoom: crop.zoom }
    }
  }

  function move(e: ReactPointerEvent<HTMLCanvasElement>) {
    const prev = pointers.current.get(e.pointerId)
    if (!prev) return
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    const box = e.currentTarget.getBoundingClientRect()
    if (pointers.current.size === 2 && pinch.current) {
      const [a, b] = [...pointers.current.values()]
      set({ ...crop, zoom: (pinch.current.zoom * Math.hypot(a.x - b.x, a.y - b.y)) / pinch.current.distance })
    } else if (pointers.current.size === 1) {
      set({ ...crop, dx: crop.dx + (e.clientX - prev.x) / box.width, dy: crop.dy + (e.clientY - prev.y) / box.height })
    }
  }

  function up(e: ReactPointerEvent<HTMLCanvasElement>) {
    pointers.current.delete(e.pointerId)
    if (pointers.current.size < 2) pinch.current = null
  }

  return (
    <div className="mt-4">
      <canvas
        ref={ref}
        key={format}
        width={720}
        height={format === 'story' ? 1280 : 900}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
        onWheel={(e) => set({ ...crop, zoom: crop.zoom * (e.deltaY < 0 ? 1.08 : 1 / 1.08) })}
        className={`mx-auto block w-full max-w-[340px] cursor-grab touch-none rounded-3xl ring-1 ring-white/20 active:cursor-grabbing ${format === 'story' ? 'aspect-[9/16]' : 'aspect-[4/5]'}`}
        aria-label="Foto do story: arraste para ajustar"
      />
      <label className="mx-auto mt-3 flex max-w-[340px] items-center gap-3 text-xs font-semibold text-white/60">
        Zoom
        <input
          type="range"
          min={1}
          max={3}
          step={0.01}
          value={crop.zoom}
          onChange={(e) => set({ ...crop, zoom: Number(e.target.value) })}
          className="flex-1 accent-sky-400"
        />
      </label>
    </div>
  )
}
