import '@fontsource/bebas-neue/400.css'
import { Check, ChevronLeft, Download, Share } from 'lucide-react'
import { useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import { Link, useParams } from 'react-router'
import { useAuth } from '../../auth/authContext'
import { cloudinaryResized, type Session } from '../sessionApi'
import { clampCrop, coverPlacement, START_CROP, type Crop } from './crop'
import { loadStoryFonts, STORY_H, STORY_LAYOUTS, STORY_W, type StoryAssets } from './layouts'
import { storyData, type StoryData } from './storyData'

type Step = 'photo' | 'adjust' | 'layout'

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

function render(canvas: HTMLCanvasElement, layoutIndex: number, data: StoryData, assets: StoryAssets, crop: Crop) {
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  ctx.setTransform(canvas.width / STORY_W, 0, 0, canvas.height / STORY_H, 0, 0)
  ctx.clearRect(0, 0, STORY_W, STORY_H)
  STORY_LAYOUTS[layoutIndex].draw(ctx, data, assets, crop)
}

/**
 * /sessoes/:id/story — imagem da sessão para o story do Instagram, em 3 passos: escolher uma das fotos da sessão,
 * arrastar (e dar zoom) para ajustar no quadro em pé, e escolher um dos layouts. A imagem é montada no próprio
 * celular e sai pelo menu de compartilhar (Instagram, salvar na galeria...). Só para as sessões da própria pessoa.
 */
export function StoryPage() {
  const { id = '' } = useParams()
  const { authRequest } = useAuth()
  const [session, setSession] = useState<Session | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [step, setStep] = useState<Step>('photo')
  const [photoUrl, setPhotoUrl] = useState<string | null>(null)
  // Guardados junto com "de quê" são: trocar de foto (ou de ajuste/layout) já invalida sem precisar limpar o estado.
  const [loaded, setLoaded] = useState<{ url: string; assets: StoryAssets } | null>(null)
  const [crop, setCrop] = useState<Crop>(START_CROP)
  const [layout, setLayout] = useState(0)
  const [ready, setReady] = useState<{ key: string; file: File } | null>(null)
  const assets = loaded && loaded.url === photoUrl ? loaded.assets : null
  const fileKey = `${photoUrl}|${layout}|${crop.zoom}|${crop.dx}|${crop.dy}`
  const file = ready && ready.key === fileKey ? ready.file : null

  useEffect(() => {
    authRequest<Session>(`/api/sessions/${id}`).then(
      (s) => {
        if (!s.isMine) return setError('Só dá para criar story das suas sessões.')
        setSession(s)
        if (s.photoUrls.length === 1) {
          setPhotoUrl(s.photoUrls[0])
          setStep('adjust')
        }
      },
      () => setError('Não foi possível abrir a sessão.'),
    )
  }, [id, authRequest])

  // Foto em boa resolução (1600 px) + logo + fontes: só depois disso dá para desenhar.
  useEffect(() => {
    if (!photoUrl) return
    let alive = true
    Promise.all([loadImage(cloudinaryResized(photoUrl, 1600)), loadImage('/logo-sasurf-waves-256.png'), loadStoryFonts()]).then(
      ([photo, logo]) => alive && setLoaded({ url: photoUrl, assets: { photo, logo } }),
      () => alive && setError('Não foi possível carregar a foto.'),
    )
    return () => {
      alive = false
    }
  }, [photoUrl])

  const data = useMemo(() => (session ? storyData(session) : null), [session])

  // A imagem final fica pronta antes do toque em "Compartilhar": no iPhone o menu só abre logo depois do toque.
  useEffect(() => {
    if (step !== 'layout' || !assets || !data || !session) return
    const canvas = document.createElement('canvas')
    canvas.width = STORY_W
    canvas.height = STORY_H
    render(canvas, layout, data, assets, crop)
    const name = `sa-surf-waves-${session.spot.slug}.png`
    canvas.toBlob((blob) => blob && setReady({ key: fileKey, file: new File([blob], name, { type: 'image/png' }) }), 'image/png')
  }, [step, assets, data, session, layout, crop, fileKey])

  async function share() {
    if (!file) return
    if (navigator.canShare?.({ files: [file] })) {
      await navigator.share({ files: [file] }).catch(() => {})
      return
    }
    // Computador (ou navegador sem compartilhar arquivo): baixa a imagem.
    const url = URL.createObjectURL(file)
    const a = document.createElement('a')
    a.href = url
    a.download = file.name
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <main className="page-in mx-auto min-h-full max-w-lg px-4 pt-[max(1rem,env(safe-area-inset-top))] pb-32">
      <div className="flex items-center justify-between">
        {step === 'photo' || (step === 'adjust' && session?.photoUrls.length === 1) ? (
          <Link to={`/sessoes/${id}`} className="inline-flex items-center gap-1 text-sm font-semibold text-white/70 hover:text-white">
            <ChevronLeft className="size-4" /> Sessão
          </Link>
        ) : (
          <button type="button" onClick={() => setStep(step === 'layout' ? 'adjust' : 'photo')} className="inline-flex items-center gap-1 text-sm font-semibold text-white/70 hover:text-white">
            <ChevronLeft className="size-4" /> Voltar
          </button>
        )}
        <p className="text-xs font-extrabold tracking-[0.14em] text-swell uppercase">Criar story</p>
      </div>

      {error && <p className="mt-10 text-center text-sm text-white/75">{error}</p>}
      {!error && !session && <div className="h-80" aria-busy="true" />}

      {!error && session && step === 'photo' && (
        <section className="mt-5">
          <h1 className="font-display text-2xl font-semibold">Escolha a foto</h1>
          <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-3">
            {session.photoUrls.map((url) => (
              <button
                key={url}
                type="button"
                onClick={() => {
                  if (url !== photoUrl) setCrop(START_CROP)
                  setPhotoUrl(url)
                  setStep('adjust')
                }}
                className="aspect-[4/5] overflow-hidden rounded-2xl ring-sky-400 hover:ring-2"
              >
                <img src={cloudinaryResized(url, 400)} alt="" className="size-full object-cover" />
              </button>
            ))}
          </div>
        </section>
      )}

      {!error && session && step === 'adjust' && (
        <section className="mt-5">
          <h1 className="font-display text-2xl font-semibold">Ajuste a foto</h1>
          <p className="mt-1 text-sm text-white/65">Arraste para escolher a parte que aparece. Dois dedos (ou a barra) para zoom.</p>
          {assets && data ? (
            <AdjustFrame assets={assets} crop={crop} onChange={setCrop} />
          ) : (
            <div className="mx-auto mt-4 aspect-[9/16] w-full max-w-[340px] animate-pulse rounded-3xl bg-white/10" />
          )}
          <button
            type="button"
            disabled={!assets}
            onClick={() => setStep('layout')}
            className="mx-auto mt-5 block rounded-full bg-sky-500 px-8 py-2.5 font-bold text-white hover:bg-sky-400 disabled:opacity-50"
          >
            Escolher o layout
          </button>
        </section>
      )}

      {!error && session && step === 'layout' && assets && data && (
        <section className="mt-5">
          <h1 className="font-display text-2xl font-semibold">Escolha o layout</h1>
          <p className="mt-1 text-sm text-white/65">Deslize para ver os {STORY_LAYOUTS.length} e toque no que mais gostar.</p>
          <div className="no-scrollbar -mx-4 mt-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-2">
            {STORY_LAYOUTS.map((l, i) => (
              <button key={l.id} type="button" onClick={() => setLayout(i)} className="shrink-0 snap-center text-center" aria-pressed={layout === i}>
                <LayoutPreview index={i} data={data} assets={assets} crop={crop} selected={layout === i} />
                <span className={`mt-1.5 inline-flex items-center gap-1 text-sm font-bold ${layout === i ? 'text-sky-300' : 'text-white/70'}`}>
                  {layout === i && <Check className="size-4" />} {l.name}
                </span>
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={share}
            disabled={!file}
            className="mx-auto mt-5 flex items-center gap-2 rounded-full bg-sky-500 px-8 py-2.5 font-bold text-white hover:bg-sky-400 disabled:opacity-50"
          >
            {typeof navigator.canShare === 'function' ? <Share className="size-4.5" /> : <Download className="size-4.5" />}
            {file ? 'Compartilhar' : 'Preparando…'}
          </button>
          <p className="mt-2 text-center text-xs text-white/55">No iPhone: escolha Instagram → Stories, ou Salvar Imagem.</p>
        </section>
      )}
    </main>
  )
}

/** Prévia de um layout (desenhada em tamanho menor, mas com a mesma conta da imagem final). */
function LayoutPreview({ index, data, assets, crop, selected }: { index: number; data: StoryData; assets: StoryAssets; crop: Crop; selected: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    if (ref.current) render(ref.current, index, data, assets, crop)
  }, [index, data, assets, crop])
  return (
    <canvas
      ref={ref}
      width={STORY_W / 2}
      height={STORY_H / 2}
      className={`block h-[400px] w-[225px] rounded-2xl transition ${selected ? 'ring-3 ring-sky-400' : 'opacity-80'}`}
    />
  )
}

/** Quadro em pé com a foto: arrastar move, pinça (dois dedos), roda do mouse ou a barra dão zoom. */
function AdjustFrame({ assets, crop, onChange }: { assets: StoryAssets; crop: Crop; onChange(c: Crop): void }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const pointers = useRef(new Map<number, { x: number; y: number }>())
  const pinch = useRef<{ distance: number; zoom: number } | null>(null)
  const { photo } = assets
  const set = (c: Crop) => onChange(clampCrop(photo.naturalWidth, photo.naturalHeight, 9, 16, c))

  useEffect(() => {
    const canvas = ref.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return
    const rect = { x: 0, y: 0, w: canvas.width, h: canvas.height }
    const p = coverPlacement(photo.naturalWidth, photo.naturalHeight, rect, crop)
    ctx.clearRect(0, 0, rect.w, rect.h)
    ctx.drawImage(photo, p.x, p.y, p.w, p.h)
  }, [photo, crop])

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
        width={720}
        height={1280}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
        onWheel={(e) => set({ ...crop, zoom: crop.zoom * (e.deltaY < 0 ? 1.08 : 1 / 1.08) })}
        className="mx-auto block aspect-[9/16] w-full max-w-[340px] cursor-grab touch-none rounded-3xl ring-1 ring-white/20 active:cursor-grabbing"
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
