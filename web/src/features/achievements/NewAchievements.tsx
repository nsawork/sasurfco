import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { useAuth } from '../auth/authContext'
import { AchievementBadge } from './AchievementBadge'
import type { Achievement } from './achievements'

/** "Nova conquista!" logo depois de publicar a sessão: um cartão por conquista, com o botão de postar. */
export function NewAchievements({ sessionId }: { sessionId: string }) {
  const { authRequest } = useAuth()
  const [list, setList] = useState<Achievement[]>([])

  useEffect(() => {
    authRequest<Achievement[]>(`/api/me/achievements/from-session/${sessionId}`).then(setList, () => setList([]))
  }, [authRequest, sessionId])

  if (list.length === 0) return null
  return (
    <div className="mb-4 space-y-2">
      {list.map((a) => (
        <div key={a.id} className="sheet-up flex items-center gap-3 rounded-2xl border border-sky-400/50 bg-sky-500/15 p-3 shadow-[0_0_24px_rgb(14_165_233/0.25)]">
          <AchievementBadge achievement={a} size={48} />
          <p className="min-w-0 flex-1 text-sm leading-snug">
            <span className="block text-[11px] font-extrabold tracking-[0.14em] text-sky-300 uppercase">Nova conquista 🏅</span>
            <b>{a.title}!</b>
          </p>
          <Link
            to={`/sessoes/${sessionId}/story?conquista=${encodeURIComponent(a.id)}`}
            className="shrink-0 rounded-full bg-white/10 px-3 py-1.5 text-xs font-bold hover:bg-white/15"
          >
            Postar
          </Link>
        </div>
      ))}
    </div>
  )
}
