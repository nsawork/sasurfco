import { Link } from 'react-router'
import { AchievementBadge } from './AchievementBadge'
import { GROUP_TITLE, progressLabel, type Achievement } from './achievements'

/**
 * Seção "Conquistas" do resumo: os selos por grupo (sessões, horas, picos, ondas, constância). Conquistados ficam
 * acesos com a data; os outros, apagados com quanto falta. Para o próprio surfista, tocar num conquistado abre o
 * "Story / Feed" daquela conquista.
 */
export function AchievementsSection({ achievements, isOwner }: { achievements: Achievement[]; isOwner: boolean }) {
  const unlocked = achievements.filter((a) => a.unlocked).length
  const groups = (Object.keys(GROUP_TITLE) as Achievement['group'][])
    .map((group) => [group, achievements.filter((a) => a.group === group)] as const)
    .filter(([, list]) => list.length > 0)

  return (
    <section className="mt-7 border-t border-white/20 pt-5">
      <p className="text-[11px] font-extrabold tracking-[0.14em] text-white/60 uppercase">
        Conquistas <span className="text-sky-300">· {unlocked} de {achievements.length}</span>
      </p>
      {groups.map(([group, list]) => (
        <div key={group} className="mt-4">
          <p className="text-[10.5px] font-bold tracking-[0.12em] text-white/45 uppercase">{GROUP_TITLE[group]}</p>
          {/* Celular: 4 por linha, selos de 52 px. Computador: fileira livre, selos de 60 px. */}
          <div className="mt-2 grid grid-cols-4 gap-x-1 gap-y-3 [text-shadow:none] sm:flex sm:flex-wrap sm:gap-x-1.5 [&_svg]:size-[52px] sm:[&_svg]:size-[60px]">
            {list.map((a) => {
              const content = (
                <>
                  <AchievementBadge achievement={a} />
                  <span className="mt-1 block text-[10px] leading-tight font-extrabold sm:text-[10.5px]">{a.title}</span>
                  <span className="mt-0.5 block text-[9.5px] text-white/55">{progressLabel(a)}</span>
                </>
              )
              return isOwner && a.unlocked && a.sessionId ? (
                <Link key={a.id} to={`/sessoes/${a.sessionId}/story?conquista=${encodeURIComponent(a.id)}`} className="min-w-0 text-center sm:w-[84px]" title={`Postar: ${a.title}`}>
                  {content}
                </Link>
              ) : (
                <div key={a.id} className="min-w-0 text-center sm:w-[84px]" title={a.description}>
                  {content}
                </div>
              )
            })}
          </div>
        </div>
      ))}
    </section>
  )
}
