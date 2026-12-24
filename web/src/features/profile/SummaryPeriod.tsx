import { useEffect, useRef, useState } from 'react'
import { useAuth } from '../auth/authContext'
import { AchievementBadge } from '../achievements/AchievementBadge'
import type { Achievement } from '../achievements/achievements'
import type { SessionPage } from '../sessions/sessionApi'
import { periodLabel, periodRange, type Period } from './period'
import { SessionStrip } from './ProfileSocial'

/**
 * Embaixo dos números do resumo: as sessões do período numa fileira que passa para o lado (igual à do perfil) e
 * as conquistas que foram conquistadas no período.
 */
export function SummaryPeriod({ username, period, achievements }: { username: string; period: Period; achievements: Achievement[] }) {
  const { authRequest } = useAuth()
  const range = periodRange(period)
  const query = range ? `&fromUtc=${range.from.toISOString()}&toUtc=${range.to.toISOString()}` : ''
  const [loaded, setLoaded] = useState<{ query: string; page: SessionPage } | null>(null)
  const cache = useRef(new Map<string, SessionPage>())

  useEffect(() => {
    const cached = cache.current.get(query)
    if (cached) {
      setLoaded({ query, page: cached })
      return
    }
    const controller = new AbortController()
    authRequest<SessionPage>(`/api/profiles/${encodeURIComponent(username)}/sessions?pageSize=30${query}`, { signal: controller.signal })
      .then((page) => {
        cache.current.set(query, page)
        setLoaded({ query, page })
      })
      .catch(() => {})
    return () => controller.abort()
  }, [authRequest, username, query])

  // A fileira anterior fica na tela até a nova chegar (sem sumir nem pular).
  const sessions = loaded ? loaded.page.items : null
  const won = achievements.filter((a) => {
    if (!a.unlocked || !a.unlockedAtUtc) return false
    const at = new Date(a.unlockedAtUtc)
    return !range || (at >= range.from && at < range.to)
  })

  return (
    <>
      <section className="mt-7 border-t border-white/20 pt-5">
        <p className="text-[11px] font-extrabold tracking-[0.14em] text-white/60 uppercase">Suas sessões · {periodLabel(period)}</p>
        <div className="mt-3 [text-shadow:none]">
          {sessions === null ? <div className="h-40" aria-busy="true" /> : <SessionStrip sessions={sessions} />}
        </div>
      </section>

      <section className="mt-7 border-t border-white/20 pt-5">
        <p className="text-[11px] font-extrabold tracking-[0.14em] text-white/60 uppercase">
          Conquistas {period.kind === 'all' ? 'de sempre' : `· ${periodLabel(period)}`} <span className="text-sky-300">· {won.length}</span>
        </p>
        {won.length === 0 ? (
          <p className="mt-2 text-sm text-white/60">Nenhuma conquista neste período.</p>
        ) : (
          <div className="mt-2 grid grid-cols-4 gap-x-1 gap-y-3 [text-shadow:none] sm:flex sm:flex-wrap sm:gap-x-1.5 [&_svg]:size-[52px] sm:[&_svg]:size-[60px]">
            {won.map((a) => (
              <div key={a.id} className="min-w-0 text-center sm:w-[84px]">
                <AchievementBadge achievement={a} />
                <span className="mt-1 block text-[10px] leading-tight font-extrabold sm:text-[10.5px]">{a.title}</span>
              </div>
            ))}
          </div>
        )}
      </section>
    </>
  )
}
