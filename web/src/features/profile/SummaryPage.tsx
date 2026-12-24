import { ArrowLeft, Camera, ChevronLeft, ChevronRight, Plus, Sparkles, Timer, Trophy, Waves, Zap, type LucideIcon } from 'lucide-react'
import { AchievementsSection } from '../achievements/AchievementsSection'
import { periodLabel, type Period } from './period'
import { SummaryPeriod } from './SummaryPeriod'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Link, useParams } from 'react-router'
import { ApiError } from '../../lib/api'
import { useAuth } from '../auth/authContext'
import { formatHour, formatNumber, WIND_KINDS } from '../forecast/forecastFormat'
import { formatScore } from '../sessions/sessionApi'
import type { SummaryRecord, SurfSummary } from './summaryApi'
import { calendar, MONTHS, parseDay, todayInBrazil } from './summaryCalendar'

const recordDate = new Intl.DateTimeFormat('pt-BR', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'America/Sao_Paulo' })
const weekday = new Intl.DateTimeFormat('pt-BR', { weekday: 'long', day: 'numeric', month: 'short' })

/** /perfil/resumo (o meu) e /u/:username/resumo (de outra pessoa). */
export function MySummaryPage() {
  const { state } = useAuth()
  if (state.status !== 'authenticated') return <div className="h-full" aria-busy="true" />
  return <SummaryView username={state.user.username} isOwner />
}

export function PublicSummaryPage() {
  const { username = '' } = useParams()
  const { state } = useAuth()
  const isOwner = state.status === 'authenticated' && state.user.username === username
  return <SummaryView username={username} isOwner={isOwner} />
}

type LoadState = { key: string; period: Period; summary: SurfSummary | null; error: string | null }

/**
 * Resumo do surfista. Visual "sem fundo, sobre a foto": nada de cartões, números grandes direto sobre a
 * foto da onda, com sombra no texto e linhas finas separando as partes (como as abas do perfil).
 */
function SummaryView({ username, isOwner }: { username: string; isOwner: boolean }) {
  const { authRequest } = useAuth()
  const currentYear = Number(todayInBrazil().slice(0, 4))
  const currentMonth = Number(todayInBrazil().slice(5, 7))
  const [period, setPeriod] = useState<Period>({ kind: 'year', year: currentYear })
  const [loaded, setLoaded] = useState<LoadState | null>(null)
  // Períodos já abertos ficam guardados: voltar para um deles é instantâneo (sem buscar de novo).
  const cache = useRef(new Map<string, LoadState>())
  const query = period.kind === 'month' ? `?year=${period.year}&month=${period.month}` : period.kind === 'year' ? `?year=${period.year}` : ''
  const key = `${username}${query}`

  useEffect(() => {
    const cached = cache.current.get(key)
    if (cached) {
      setLoaded(cached)
      return
    }
    const controller = new AbortController()
    authRequest<SurfSummary>(`/api/profiles/${encodeURIComponent(username)}/summary${query}`, { signal: controller.signal })
      .then((summary) => {
        const result = { key, period, summary, error: null }
        cache.current.set(key, result)
        setLoaded(result)
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return
        const message = error instanceof ApiError && error.status === 404 ? 'Surfista não encontrado.' : 'Não foi possível carregar o resumo.'
        setLoaded({ key, period, summary: null, error: message })
      })
    return () => controller.abort()
  }, [authRequest, username, query, key, period])

  // Enquanto o período novo chega, o anterior continua na tela (um pouco apagado): nada some nem pula.
  const current = loaded
  const loading = loaded?.key !== key
  const summary = current?.summary ?? null
  const years = summary?.years ?? []
  const firstYear = Math.min(currentYear, ...years)

  return (
    <div className="page-in relative min-h-full">
      {/* Escurece um pouco a foto inteira (no computador o fundo do perfil só escurece à direita). */}
      <div aria-hidden="true" className="fixed-backdrop pointer-events-none -z-10 bg-[linear-gradient(180deg,rgb(4_18_31/0.4),rgb(4_18_31/0.85))]" />

      <main className="mx-auto max-w-5xl px-5 pt-[max(1.25rem,env(safe-area-inset-top))] pb-32 [text-shadow:0_1px_4px_rgb(0_0_0/0.8)] lg:px-10 lg:pt-10">
        <Link to={isOwner ? '/perfil' : `/u/${username}`} className="inline-flex items-center gap-1.5 text-sm font-semibold text-white/70 hover:text-white">
          <ArrowLeft className="size-4" /> {isOwner ? 'Meu perfil' : `@${username}`}
        </Link>

        <div className="mt-6 flex flex-wrap items-end justify-between gap-3">
          {/* Linha própria no celular: o texto muda de tamanho com o período e não empurra os botões. */}
          <p className="w-full text-xs font-extrabold tracking-[0.14em] text-swell uppercase sm:w-auto">
            Resumo · {periodLabel(period)}
          </p>
          <div className="flex items-center gap-1 text-sm font-semibold [text-shadow:none]">
            {/* No "Tudo" não tem setas, mas o espaço delas fica: os botões não mudam de lugar ao trocar. */}
            {period.kind === 'all' && <span aria-hidden="true" className="w-[4.25rem]" />}
            {period.kind === 'month' && (
              <>
                <PeriodButton
                  label="Mês anterior"
                  disabled={period.year <= firstYear && period.month <= 1}
                  onClick={() => setPeriod(period.month === 1 ? { kind: 'month', year: period.year - 1, month: 12 } : { ...period, month: period.month - 1 })}
                >
                  <ChevronLeft className="size-4" />
                </PeriodButton>
                <PeriodButton
                  label="Próximo mês"
                  disabled={period.year >= currentYear && period.month >= currentMonth}
                  onClick={() => setPeriod(period.month === 12 ? { kind: 'month', year: period.year + 1, month: 1 } : { ...period, month: period.month + 1 })}
                >
                  <ChevronRight className="size-4" />
                </PeriodButton>
              </>
            )}
            {period.kind === 'year' && (
              <>
                <PeriodButton label="Ano anterior" disabled={period.year <= firstYear} onClick={() => setPeriod({ kind: 'year', year: period.year - 1 })}>
                  <ChevronLeft className="size-4" />
                </PeriodButton>
                <PeriodButton label="Próximo ano" disabled={period.year >= currentYear} onClick={() => setPeriod({ kind: 'year', year: period.year + 1 })}>
                  <ChevronRight className="size-4" />
                </PeriodButton>
              </>
            )}
            {/* Imagem do resumo deste período para o story ou o feed (só no meu resumo). */}
            {isOwner && (summary?.sessions ?? 0) > 0 && (
              <Link
                to={`/perfil/resumo/postar?periodo=${period.kind === 'month' ? `mes-${period.year}-${period.month}` : period.kind === 'year' ? `ano-${period.year}` : 'tudo'}`}
                className="mr-1 inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5 text-xs font-bold text-white hover:bg-white/15"
              >
                <Camera className="size-4" /> Story / Feed
              </Link>
            )}
            <Toggle active={period.kind === 'month'} onClick={() => setPeriod({ kind: 'month', year: currentYear, month: currentMonth })}>Mês</Toggle>
            <Toggle active={period.kind === 'year'} onClick={() => setPeriod({ kind: 'year', year: currentYear })}>Ano</Toggle>
            <Toggle active={period.kind === 'all'} onClick={() => setPeriod({ kind: 'all' })}>Tudo</Toggle>
          </div>
        </div>

        <div aria-busy={loading} className={`transition-opacity duration-150 ${loading && current ? 'pointer-events-none opacity-60' : ''}`}>
          {!current ? (
            <div className="h-80" />
          ) : current.error || !summary ? (
            <p className="py-20 text-center text-sm text-white/70">{current.error}</p>
          ) : summary.sessions === 0 ? (
            <EmptySummary isOwner={isOwner} />
          ) : (
            <SummaryContent summary={summary} period={current.period} isOwner={isOwner} username={username} />
          )}
        </div>
      </main>
    </div>
  )
}

function SummaryContent({ summary, period, isOwner, username }: { summary: SurfSummary; period: Period; isOwner: boolean; username: string }) {
  const big: [string, string][] = [
    [String(summary.sessions), summary.sessions === 1 ? 'sessão' : 'sessões'],
    [`${formatNumber(summary.hours, summary.hours % 1 ? 1 : 0)} h`, 'na água'],
    [String(summary.spots), summary.spots === 1 ? 'praia' : 'praias'],
    [summary.scoreAverage == null ? '–' : formatScore(summary.scoreAverage), 'nota média'],
  ]

  return (
    <>
      <div className="mt-3 grid grid-cols-2 gap-x-6 gap-y-5 sm:flex sm:flex-wrap sm:gap-10">
        {big.map(([value, label]) => (
          <div key={label}>
            <p className="font-display text-5xl leading-none font-semibold tabular-nums lg:text-6xl">{value}</p>
            <p className="mt-1.5 text-[11px] font-extrabold tracking-[0.14em] text-white/60 uppercase">{label}</p>
          </div>
        ))}
      </div>

      {/* As sessões do período (fileira igual à do perfil) e as conquistas conquistadas nele. */}
      <SummaryPeriod username={username} period={period} achievements={summary.achievements ?? []} />

      <Section title="Dias que você surfou">
        {period.kind === 'month' ? (
          <MonthCalendar days={summary.days} year={period.year} month={period.month} />
        ) : (
          <Heatmap days={summary.days} year={period.kind === 'all' ? null : period.year} />
        )}
      </Section>

      <div className="mt-7 grid gap-8 border-t border-white/20 pt-5 lg:grid-cols-[1.2fr_1fr_1fr] lg:gap-9">
        <div>
          <Label>Suas praias</Label>
          <SpotRanking spots={summary.topSpots} />
        </div>
        <div>
          <Label>Seu mar ideal</Label>
          <IdealSeaText summary={summary} />
        </div>
        <div>
          <Label>Recordes</Label>
          <Records records={summary.records} />
        </div>
      </div>

      {summary.achievements && summary.achievements.length > 0 && <AchievementsSection achievements={summary.achievements} isOwner={isOwner} />}

      {/* No mês, o gráfico por mês não diz nada (seria um ponto só). */}
      {period.kind !== 'month' && (
        <Section title="Sessões por mês">
          <MonthsChart months={summary.months} />
        </Section>
      )}

      {summary.nextGoodDay && (
        <p className="mt-7 flex items-start gap-2 border-t border-white/20 pt-5 font-bold">
          <Sparkles className="mt-0.5 size-5 shrink-0 text-emerald-300" />
          <span>
            <span className="text-emerald-300">Seu próximo bom dia: </span>
            {capitalize(weekday.format(new Date(summary.nextGoodDay.timeUtc)))}, às {formatHour(summary.nextGoodDay.timeUtc)},{' '}
            <Link to={`/?spot=${encodeURIComponent(summary.nextGoodDay.spotSlug)}&hora=${encodeURIComponent(summary.nextGoodDay.timeUtc)}`} className="underline-offset-2 hover:underline">{summary.nextGoodDay.spotName}</Link> deve ter{' '}
            {formatNumber(summary.nextGoodDay.waveHeightM)} m
            {summary.nextGoodDay.windKind && <> e vento <span className={WIND_KINDS[summary.nextGoodDay.windKind].className}>{WIND_KINDS[summary.nextGoodDay.windKind].label}</span></>}
            , parecido com os seus dias preferidos.
          </span>
        </p>
      )}
    </>
  )
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-7 border-t border-white/20 pt-5">
      <Label>{title}</Label>
      <div className="mt-3">{children}</div>
    </section>
  )
}

function Label({ children }: { children: ReactNode }) {
  return <p className="text-[11px] font-extrabold tracking-[0.14em] text-white/60 uppercase">{children}</p>
}

function PeriodButton({ label, disabled, onClick, children }: { label: string; disabled: boolean; onClick(): void; children: ReactNode }) {
  return (
    <button type="button" aria-label={label} disabled={disabled} onClick={onClick} className="grid size-8 place-items-center rounded-full text-white/80 hover:bg-white/10 disabled:opacity-30 disabled:hover:bg-transparent">
      {children}
    </button>
  )
}

function Toggle({ active, onClick, children }: { active: boolean; onClick(): void; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={`rounded-full px-3.5 py-1.5 transition ${active ? 'bg-white text-abyss' : 'text-white/75 hover:bg-white/10 hover:text-white'}`}
    >
      {children}
    </button>
  )
}

/**
 * Calendário de quadradinhos: uma coluna por semana (domingo em cima), um quadrado por dia.
 * No ano escolhido: de 1º de janeiro a 31 de dezembro. Em "Tudo": as últimas 53 semanas.
 */
function Heatmap({ days, year }: { days: SurfSummary['days']; year: number | null }) {
  const scroller = useRef<HTMLDivElement>(null)
  // No celular o calendário rola de lado: começa mostrando o fim (os dias mais recentes).
  useEffect(() => {
    const el = scroller.current
    if (el) el.scrollLeft = el.scrollWidth
  }, [year])
  const { cells, weeks, monthLabels } = calendar(days, year, todayInBrazil())

  return (
    <div ref={scroller} className="no-scrollbar -mx-5 overflow-x-auto px-5">
      <div className="min-w-[36rem]">
        <div className="grid grid-flow-col grid-rows-7 gap-[3px]" style={{ gridTemplateColumns: `repeat(${weeks}, minmax(0, 1fr))` }}>
          {cells.map((c) => (
            <span
              key={c.date}
              title={c.count ? `${formatDate(c.date)}: ${c.count} ${c.count === 1 ? 'sessão' : 'sessões'}` : undefined}
              className={`aspect-square rounded-[3px] ${
                !c.inside ? 'opacity-0' : c.count >= 2 ? 'bg-white shadow-[0_0_6px_rgb(255_255_255/0.6)]' : c.count === 1 ? 'bg-white/55' : 'bg-white/[0.13]'
              }`}
            />
          ))}
        </div>
        <div className="relative mt-1.5 h-4 text-[10px] text-white/55">
          {monthLabels.map((m) => (
            <span key={`${m.label}${m.week}`} className="absolute" style={{ left: `${(m.week / weeks) * 100}%` }}>
              {m.label}
            </span>
          ))}
        </div>
      </div>
    </div>
  )
}

/** No "Mês": o calendário daquele mês (domingo a sábado), com o número de cada dia; dia surfado fica aceso. */
function MonthCalendar({ days, year, month }: { days: SurfSummary['days']; year: number; month: number }) {
  const count = new Map(days.map((d) => [d.date, d.sessions]))
  const total = new Date(Date.UTC(year, month, 0)).getUTCDate()
  const blanks = new Date(Date.UTC(year, month - 1, 1)).getUTCDay() // 0 = domingo
  const today = todayInBrazil()
  const pad = (n: number) => String(n).padStart(2, '0')

  return (
    // Ocupa a largura toda; no computador os dias ficam mais baixos que largos (quadrados ficariam enormes).
    <div>
      <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-bold text-white/50 lg:gap-1.5">
        {['D', 'S', 'T', 'Q', 'Q', 'S', 'S'].map((d, i) => (
          <span key={i}>{d}</span>
        ))}
      </div>
      <div className="mt-1 grid grid-cols-7 gap-1 lg:gap-1.5">
        {Array.from({ length: blanks }, (_, i) => (
          <span key={`v${i}`} />
        ))}
        {Array.from({ length: total }, (_, i) => {
          const date = `${year}-${pad(month)}-${pad(i + 1)}`
          const n = count.get(date) ?? 0
          const future = date > today
          return (
            <span
              key={date}
              title={n ? `${formatDate(date)}: ${n} ${n === 1 ? 'sessão' : 'sessões'}` : undefined}
              className={`grid aspect-square place-items-center rounded-md text-[11px] font-bold tabular-nums [text-shadow:none] sm:aspect-auto sm:h-11 lg:text-xs ${
                n >= 2
                  ? 'bg-white text-abyss shadow-[0_0_8px_rgb(255_255_255/0.6)]'
                  : n === 1
                    ? 'bg-white/60 text-abyss'
                    : future
                      ? 'bg-white/[0.04] text-white/25'
                      : 'bg-white/[0.13] text-white/60'
              }`}
            >
              {i + 1}
            </span>
          )
        })}
      </div>
    </div>
  )
}

const formatDate = (date: string) => new Date(parseDay(date)).toLocaleDateString('pt-BR', { day: 'numeric', month: 'short', timeZone: 'UTC' })

function SpotRanking({ spots }: { spots: SurfSummary['topSpots'] }) {
  const max = Math.max(...spots.map((s) => s.sessions), 1)
  return (
    <ol className="mt-2">
      {spots.map((s, i) => (
        <li key={s.slug} className="py-1.5">
          <div className="flex items-baseline justify-between gap-3">
            <span className="truncate font-bold">
              <span className="mr-2 font-display text-white/50 tabular-nums">{i + 1}</span>
              {s.name}
            </span>
            <span className="shrink-0 text-xs text-white/65 tabular-nums">
              {s.sessions} {s.sessions === 1 ? 'sessão' : 'sessões'}
              {s.hours > 0 && ` · ${formatNumber(s.hours, s.hours % 1 ? 1 : 0)} h`}
            </span>
          </div>
          <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-white/10">
            <i className="block h-full rounded-full bg-white" style={{ width: `${(s.sessions / max) * 100}%` }} />
          </div>
        </li>
      ))}
    </ol>
  )
}

function IdealSeaText({ summary }: { summary: SurfSummary }) {
  const ideal = summary.idealSea
  if (!ideal) return <p className="mt-2.5 text-sm text-white/70">Registre pelo menos 3 sessões com previsão para descobrir em que mar você mais surfa.</p>

  const winds = (['terral', 'cruzado', 'maral'] as const)
    .map((kind) => ({ kind, percent: ideal[`${kind}Percent`] }))
    .sort((a, b) => b.percent - a.percent)
  const top = winds[0]

  return (
    <>
      <p className="mt-2.5 text-xl leading-snug font-extrabold lg:text-[22px]">
        Ondas de{' '}
        <span className="font-display text-[1.3em] font-semibold text-swell">
          {formatNumber(ideal.heightFromM)}–{formatNumber(ideal.heightToM)} m
        </span>
        {top.percent > 0 && (
          <>
            <br />
            vento <span className={WIND_KINDS[top.kind].className}>{WIND_KINDS[top.kind].label}</span> ({top.percent}%)
          </>
        )}
        {ideal.periodS != null && (
          <>
            <br />
            período de {formatNumber(ideal.periodS, 0)} s
          </>
        )}
      </p>
      <p className="mt-2 text-xs text-white/55">
        Estimativa pela previsão de {ideal.basedOnSessions} sessões.
        {winds.filter((w) => w !== top && w.percent > 0).map((w) => ` ${capitalize(WIND_KINDS[w.kind].label)} ${w.percent}%.`)}
      </p>
    </>
  )
}

function Records({ records }: { records: SurfSummary['records'] }) {
  const rows: [LucideIcon, string, SummaryRecord | null, (v: number) => string][] = [
    [Waves, 'Maior onda', records.biggestWave, (v) => `${formatNumber(v)} m`],
    [Timer, 'Sessão mais longa', records.longestSession, formatMinutes],
    [Zap, 'Maior energia', records.mostEnergy, (v) => `${Math.round(v).toLocaleString('pt-BR')} J/m²`],
    [Trophy, 'Melhor nota', records.bestScore, formatScore],
  ]
  return (
    <ul className="mt-1">
      {rows.map(([Icon, label, record, format]) => (
        <li key={label} className="border-b border-white/[0.12]">
          {record ? (
            <Link to={`/sessoes/${record.sessionId}`} className="flex items-center justify-between gap-3 py-2 hover:bg-white/5">
              <span className="min-w-0">
                <span className="flex items-center gap-1.5 text-[13px] text-white/70">
                  <Icon className="size-3.5 shrink-0" /> {label}
                </span>
                <span className="block truncate text-[11px] text-white/50">
                  {record.spotName} · {recordDate.format(new Date(record.startedAtUtc)).replace(' de ', ' ').replace('.', '')}
                </span>
              </span>
              <b className="shrink-0 font-display text-lg font-semibold tabular-nums">{format(record.value)}</b>
            </Link>
          ) : (
            <div className="flex items-center justify-between gap-3 py-2 text-[13px] text-white/50">
              <span className="flex items-center gap-1.5"><Icon className="size-3.5" /> {label}</span>
              <span>–</span>
            </div>
          )}
        </li>
      ))}
    </ul>
  )
}

/** Linha branca com a quantidade de sessões em cada mês. */
function MonthsChart({ months }: { months: SurfSummary['months'] }) {
  if (months.length === 0) return null
  const W = 600
  const H = 90
  const top = Math.max(...months.map((m) => m.sessions), 1) * 1.15
  const pts = months.map((m, i) => [months.length === 1 ? W / 2 : (i / (months.length - 1)) * W, H - (m.sessions / top) * (H - 8)] as const)
  const line = pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join(' ')
  // Com muitos meses (em "Tudo"), mostra só alguns nomes para não embolar.
  const every = Math.ceil(months.length / 12)
  const spansYears = new Set(months.map((m) => m.year)).size > 1

  return (
    <div role="img" aria-label={`Sessões por mês: ${months.map((m) => `${MONTHS[m.month - 1]} ${m.sessions}`).join(', ')}`}>
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="h-24 w-full overflow-visible">
        <path d={`${line} L${pts.at(-1)![0]} ${H} L${pts[0][0]} ${H}Z`} fill="white" opacity={0.15} />
        <path d={line} fill="none" stroke="white" strokeWidth={3} vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
      </svg>
      {/* Quantidade sobre cada mês com sessão */}
      <div className="relative h-0">
        {months.map((m, i) =>
          m.sessions > 0 ? (
            <b
              key={`n${m.year}-${m.month}`}
              className="absolute -translate-x-1/2 text-[11px] font-bold tabular-nums"
              style={{ left: `${(pts[i][0] / W) * 100}%`, bottom: `calc(${((H - pts[i][1]) / H) * 6}rem + 0.4rem)` }}
            >
              {m.sessions}
            </b>
          ) : null,
        )}
      </div>
      <div className="mt-1.5 flex justify-between text-[10px] text-white/55">
        {months.map((m, i) =>
          i % every === 0 ? (
            <span key={`${m.year}-${m.month}`}>
              {MONTHS[m.month - 1]}
              {spansYears && m.month === 1 ? `/${String(m.year).slice(2)}` : ''}
            </span>
          ) : null,
        )}
      </div>
    </div>
  )
}

function EmptySummary({ isOwner }: { isOwner: boolean }) {
  return (
    <div className="flex flex-col items-center justify-center px-4 py-20 text-center">
      <Waves className="size-9 text-swell/80" />
      <p className="mt-3 text-sm text-white/80">{isOwner ? 'Nenhuma sessão neste período. Registre a próxima para o resumo começar.' : 'Nenhuma sessão publicada neste período.'}</p>
      {isOwner && (
        <Link to="/sessoes/nova" className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-sky-500 px-4 py-2 text-sm font-bold [text-shadow:none] hover:bg-sky-400">
          <Plus className="size-4" /> Registrar sessão
        </Link>
      )}
    </div>
  )
}

function formatMinutes(minutes: number) {
  const h = Math.floor(minutes / 60)
  const m = Math.round(minutes % 60)
  if (!h) return `${m} min`
  return m ? `${h} h ${String(m).padStart(2, '0')}` : `${h} h`
}

const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1)
