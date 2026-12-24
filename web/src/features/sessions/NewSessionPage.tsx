import { ChevronLeft, Globe2, ImagePlus, Lock, Sparkles, X } from 'lucide-react'
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import { Button, FormAlert } from '../../components/ui'
import { ApiError } from '../../lib/api'
import { useAuth } from '../auth/authContext'
import type { ForecastHour, SpotForecast } from '../forecast/forecastApi'
import { WIND_KINDS, cardinal, formatNumber } from '../forecast/forecastFormat'
import { useSpots } from '../spots/useSpots'
import type { Session } from './sessionApi'

const MAX_PHOTOS = 5
const MAX_BYTES = 5 * 1024 * 1024
const ACCEPTED = ['image/jpeg', 'image/png', 'image/webp']
const DURATIONS = [30, 60, 90, 120, 150, 180, 240]

interface Picked {
  file: File
  preview: string
}

/** "2026-12-17T16:00" no fuso de quem está usando (formato do campo de data e hora). */
function localInputValue(date: Date) {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`
}

/** /sessoes/nova — publicar uma sessão em 3 passos: fotos → onde e quando → legenda. */
export function NewSessionPage() {
  const { authRequest } = useAuth()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const spots = useSpots()

  // Hora em que a página abriu (fixa durante o preenchimento; a API confere de novo ao publicar).
  const [openedAt] = useState(() => Date.now())
  const [step, setStep] = useState(1)
  const [photos, setPhotos] = useState<Picked[]>([])
  const [photoError, setPhotoError] = useState<string | null>(null)
  const [spot, setSpot] = useState(params.get('spot') ?? 'maresias')
  const [when, setWhen] = useState(() => {
    const d = new Date()
    d.setMinutes(0, 0, 0)
    return localInputValue(d)
  })
  const [duration, setDuration] = useState(90)
  const [caption, setCaption] = useState('')
  const [visibility, setVisibility] = useState<'Public' | 'Private'>('Public')
  const [sending, setSending] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Libera a memória das prévias só quando a página fecha (a lista atual fica guardada no ref).
  const photosRef = useRef(photos)
  useEffect(() => {
    photosRef.current = photos
  }, [photos])
  useEffect(() => () => photosRef.current.forEach((p) => URL.revokeObjectURL(p.preview)), [])

  function addFiles(list: FileList | null) {
    if (!list) return
    setPhotoError(null)
    const next = [...photos]
    for (const file of Array.from(list)) {
      if (next.length >= MAX_PHOTOS) {
        setPhotoError(`No máximo ${MAX_PHOTOS} fotos por sessão.`)
        break
      }
      if (!ACCEPTED.includes(file.type)) {
        setPhotoError('Envie fotos JPG, PNG ou WEBP.')
        continue
      }
      if (file.size > MAX_BYTES) {
        setPhotoError('Cada foto pode ter no máximo 5 MB.')
        continue
      }
      next.push({ file, preview: URL.createObjectURL(file) })
    }
    setPhotos(next)
  }

  function removePhoto(index: number) {
    URL.revokeObjectURL(photos[index].preview)
    setPhotos(photos.filter((_, i) => i !== index))
  }

  const startedAt = useMemo(() => new Date(when), [when])
  const inFuture = startedAt.getTime() > openedAt + 15 * 60_000

  async function publish() {
    setSending(true)
    setError(null)
    const form = new FormData()
    form.append('spotSlug', spot)
    form.append('startedAtUtc', startedAt.toISOString())
    form.append('durationMinutes', String(duration))
    if (caption.trim()) form.append('caption', caption.trim())
    form.append('visibility', visibility)
    photos.forEach((p) => form.append('photos', p.file))
    try {
      const created = await authRequest<Session>('/api/sessions', { method: 'POST', formData: form })
      navigate(`/sessoes/${created.id}`, { replace: true, state: { justPublished: true } })
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Não foi possível publicar.')
      setSending(false)
    }
  }

  return (
    <main className="page-in relative min-h-full">
      <div className="mx-auto max-w-[520px] px-4 pt-[max(1.25rem,env(safe-area-inset-top))] pb-32 lg:pt-10">
        <div className="flex gap-1.5" aria-hidden="true">
          {[1, 2, 3].map((n) => (
            <span key={n} className={`h-1 flex-1 rounded-full ${n <= step ? 'bg-sky-400 shadow-[0_0_8px_#38bdf8]' : 'bg-white/15'}`} />
          ))}
        </div>
        <p className="mt-3 text-[11px] font-extrabold tracking-[0.14em] text-white/55 uppercase">Passo {step} de 3</p>

        {step === 1 && (
          <Step title="Fotos da sessão" hint="Até 5 fotos (JPG, PNG ou WEBP, até 5 MB). Pode pular se não tiver.">
            <div className="grid grid-cols-3 gap-2">
              {photos.map((p, i) => (
                <div key={p.preview} className="relative aspect-[4/5] overflow-hidden rounded-xl bg-abyss">
                  <img src={p.preview} alt={`Foto ${i + 1}`} className="size-full object-cover" />
                  <button
                    type="button"
                    onClick={() => removePhoto(i)}
                    aria-label={`Tirar a foto ${i + 1}`}
                    className="absolute top-1.5 right-1.5 grid size-7 place-items-center rounded-full bg-abyss/80"
                  >
                    <X className="size-4" />
                  </button>
                </div>
              ))}
              {photos.length < MAX_PHOTOS && (
                <label className="grid aspect-[4/5] cursor-pointer place-items-center rounded-xl border-[1.5px] border-dashed border-sky-300/50 text-sky-300 hover:bg-white/5">
                  <span className="flex flex-col items-center gap-1 text-xs font-bold">
                    <ImagePlus className="size-7" /> Adicionar
                  </span>
                  <input type="file" accept={ACCEPTED.join(',')} multiple className="hidden" onChange={(e) => addFiles(e.target.files)} />
                </label>
              )}
            </div>
            {photoError && <p className="mt-2 text-sm text-rose-300">{photoError}</p>}
          </Step>
        )}

        {step === 2 && (
          <Step title="Onde e quando?">
            <div className="space-y-3">
              <Field label="Pico">
                <select value={spot} onChange={(e) => setSpot(e.target.value)} className={input}>
                  {spots.status === 'ready' &&
                    spots.spots.map((s) => (
                      <option key={s.slug} value={s.slug}>
                        {s.name} · {s.region}
                      </option>
                    ))}
                </select>
              </Field>
              {/* No celular, um embaixo do outro: a data por extenso não cabe na metade da tela (no iPhone passava por cima da duração). */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <Field label="Quando começou">
                  <input type="datetime-local" value={when} max={localInputValue(new Date(openedAt))} onChange={(e) => setWhen(e.target.value)} className={`${input} min-w-0 appearance-none`} />
                </Field>
                <Field label="Duração">
                  <select value={duration} onChange={(e) => setDuration(Number(e.target.value))} className={input}>
                    {DURATIONS.map((m) => (
                      <option key={m} value={m}>
                        {m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60}` : ''}`}
                      </option>
                    ))}
                  </select>
                </Field>
              </div>
              {inFuture && <p className="text-sm text-amber-200">A sessão não pode começar no futuro.</p>}
              <SeaAtTime spot={spot} at={startedAt} />
            </div>
          </Step>
        )}

        {step === 3 && (
          <Step title="Legenda e publicar">
            <textarea
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              maxLength={2200}
              rows={4}
              placeholder="Conte como foi a sessão…"
              aria-label="Legenda"
              className={`${input} resize-none`}
            />
            <p className="mt-1 text-right text-[11px] text-white/50">{caption.length}/2200</p>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <Choice active={visibility === 'Public'} onClick={() => setVisibility('Public')} icon={<Globe2 className="size-4" />} label="Pública" hint="Aparece no feed" />
              <Choice active={visibility === 'Private'} onClick={() => setVisibility('Private')} icon={<Lock className="size-4" />} label="Só eu" hint="Diário pessoal" />
            </div>
            {/* Espaço reservado para o que vem por aí (baterias, metas e recompensas). */}
            <p className="mt-2 flex items-center justify-center gap-1.5 text-[11px] text-white/50">
              <Sparkles className="size-3 text-swell/80" />
              Em breve: novidades, como baterias entre surfistas, metas e recompensas.
            </p>
            {error && <div className="mt-3"><FormAlert>{error}</FormAlert></div>}
          </Step>
        )}

        <div className="mt-6 flex gap-3">
          <button
            type="button"
            onClick={() => (step === 1 ? navigate(-1) : setStep(step - 1))}
            className="flex flex-1 items-center justify-center gap-1 rounded-full bg-white/10 py-3 text-sm font-bold hover:bg-white/15"
          >
            <ChevronLeft className="size-4" /> {step === 1 ? 'Cancelar' : 'Voltar'}
          </button>
          {step < 3 ? (
            <Button type="button" className="flex-[2]" disabled={step === 2 && inFuture} onClick={() => setStep(step + 1)}>
              {step === 1 && photos.length === 0 ? 'Pular' : 'Próximo'}
            </Button>
          ) : (
            <Button type="button" className="flex-[2]" loading={sending} onClick={publish}>
              Publicar
            </Button>
          )}
        </div>
      </div>
    </main>
  )
}

const input =
  'w-full rounded-xl border border-white/15 bg-abyss/60 px-3.5 py-2.5 text-base text-white outline-none [color-scheme:dark] placeholder:text-white/50 focus:border-swell focus:ring-2 focus:ring-swell/25 sm:text-sm'

/** O mar naquela hora, da previsão guardada (a mesma que a sessão vai copiar ao publicar). */
function SeaAtTime({ spot, at }: { spot: string; at: Date }) {
  const { authRequest } = useAuth()
  const [hours, setHours] = useState<{ spot: string; list: ForecastHour[] } | null>(null)

  useEffect(() => {
    // Passado (histórico) + próximos dias, para achar a hora escolhida.
    Promise.all([
      authRequest<SpotForecast>(`/api/spots/${spot}/forecast/history?days=7`),
      authRequest<SpotForecast>(`/api/spots/${spot}/forecast?days=1`),
    ]).then(
      ([past, next]) => setHours({ spot, list: [...past.hours, ...next.hours] }),
      () => setHours({ spot, list: [] }),
    )
  }, [spot, authRequest])

  const hourStart = new Date(at)
  hourStart.setMinutes(0, 0, 0)
  const h = hours?.spot === spot ? hours.list.find((x) => new Date(x.timeUtc).getTime() === hourStart.getTime()) : undefined

  return (
    <div className="rounded-2xl border border-white/12 bg-abyss/55 p-3.5">
      <p className="text-[11px] font-extrabold tracking-[0.14em] text-white/55 uppercase">O mar naquela hora</p>
      {!hours || hours.spot !== spot ? (
        <p className="mt-2 text-sm text-white/50">Buscando a previsão…</p>
      ) : !h ? (
        <p className="mt-2 text-sm text-white/55">Sem previsão guardada para esse horário — a sessão sai sem as condições.</p>
      ) : (
        <div className="mt-2 flex items-center gap-4">
          <p className="font-display text-4xl leading-none font-semibold">
            {formatNumber(h.waveHeightM)}
            <span className="ml-1 text-base text-white/55">m</span>
          </p>
          <div className="text-sm leading-snug">
            <p>
              {formatNumber(h.wavePeriodS, 0)} s · {cardinal(h.waveDirectionDeg)}
            </p>
            {h.windKind && <p className={WIND_KINDS[h.windKind].className}>vento {WIND_KINDS[h.windKind].label}</p>}
            {h.energyJm2 != null && <p className="text-violet-300">{formatNumber(h.energyJm2, 0)} J/m²</p>}
          </div>
        </div>
      )}
    </div>
  )
}

function Step({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <section className="mt-1">
      <h1 className="text-2xl font-bold tracking-tight">{title}</h1>
      {hint && <p className="mt-1 text-sm text-white/55">{hint}</p>}
      <div className="mt-4">{children}</div>
    </section>
  )
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block text-[11px] font-extrabold tracking-wide text-white/55 uppercase">{label}</span>
      {children}
    </label>
  )
}

function Choice({ active, onClick, icon, label, hint }: { active: boolean; onClick(): void; icon: ReactNode; label: string; hint: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`rounded-2xl border px-3 py-2.5 text-left transition ${active ? 'border-sky-400 bg-sky-500/20' : 'border-white/12 bg-white/5 hover:bg-white/10'}`}
    >
      <span className="flex items-center gap-1.5 text-sm font-bold">
        {icon}
        {label}
      </span>
      <span className="text-xs text-white/55">{hint}</span>
    </button>
  )
}
