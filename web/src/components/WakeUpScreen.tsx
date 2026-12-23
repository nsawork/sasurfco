import { useEffect, useState } from 'react'

/** Só aparece se a API demorar mais que isto: com o ping a cada 10 min, quase ninguém vê esta tela. */
export const SHOW_AFTER_MS = 2000
const RETRY_EVERY_MS = 3000
const GIVE_UP_AFTER_MS = 90_000
const TIP_EVERY_MS = 4000

const TIPS = [
  { term: 'Swell', text: 'é a ondulação que vem de longe; quanto maior o período, mais força a onda tem.' },
  { term: 'Vento terral', text: '(da terra para o mar) deixa a onda mais lisinha.' },
  { term: 'Maré', text: 'muda o pico: tem praia que só funciona na enchente.' },
  { term: 'Período', text: 'acima de 12 s costuma trazer séries mais organizadas.' },
  { term: 'Vento maral', text: '(do mar para a terra) bagunça a onda e deixa o mar mexido.' },
]

type Phase = 'checking' | 'waking' | 'ready' | 'failed'

/**
 * Tela "acordando o servidor": ao abrir o site, chama /ping (rota da API que não usa o banco).
 * Se a resposta demorar mais de 2 s (API dormindo no Render), cobre a tela com o logo e dicas de surf
 * até a API responder. Depois de 90 s sem resposta, oferece tentar de novo.
 */
export function WakeUpScreen() {
  const [phase, setPhase] = useState<Phase>('checking')
  const [attempt, setAttempt] = useState(0)
  const [tip, setTip] = useState(0)

  useEffect(() => {
    let done = false
    let retryTimer: ReturnType<typeof setTimeout> | undefined
    const showTimer = setTimeout(() => !done && setPhase('waking'), SHOW_AFTER_MS)
    const giveUpTimer = setTimeout(() => {
      if (done) return
      done = true
      clearTimeout(retryTimer)
      setPhase('failed')
    }, GIVE_UP_AFTER_MS)

    async function ping() {
      try {
        const response = await fetch('/ping', { cache: 'no-store' })
        if (response.ok) {
          done = true
          clearTimeout(showTimer)
          clearTimeout(giveUpTimer)
          setPhase('ready')
          return
        }
      } catch {
        // API ainda subindo: tenta de novo abaixo.
      }
      if (!done) retryTimer = setTimeout(ping, RETRY_EVERY_MS)
    }
    void ping()

    return () => {
      done = true
      clearTimeout(showTimer)
      clearTimeout(giveUpTimer)
      clearTimeout(retryTimer)
    }
  }, [attempt])

  useEffect(() => {
    if (phase !== 'waking') return
    const timer = setInterval(() => setTip((t) => (t + 1) % TIPS.length), TIP_EVERY_MS)
    return () => clearInterval(timer)
  }, [phase])

  if (phase === 'checking' || phase === 'ready') return null

  const current = TIPS[tip]
  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed inset-0 z-[100] flex flex-col items-center justify-center gap-3 bg-gradient-to-b from-deep to-abyss px-6 text-center text-foam"
    >
      <div className="relative grid size-28 place-items-center">
        <span className="absolute inset-0 rounded-full border-2 border-swell motion-safe:animate-[wake-ripple_2.4s_ease-out_infinite]" />
        <span className="absolute inset-0 rounded-full border-2 border-swell motion-safe:animate-[wake-ripple_2.4s_ease-out_1.2s_infinite]" />
        <img src="/logo-sasurf-waves-256.png" alt="" width={64} height={64} className="size-16" />
      </div>

      {phase === 'waking' ? (
        <>
          <p className="mt-2 font-display text-lg font-semibold">Acordando o servidor…</p>
          <p className="max-w-xs text-sm text-sky-200/80">Pode levar até 1 minuto na primeira visita.</p>
          <p
            key={tip}
            className="mt-4 min-h-20 max-w-xs rounded-2xl border border-tide/60 bg-ocean/40 px-4 py-3 text-sm leading-relaxed motion-safe:animate-[wake-fade_0.4s_ease-out]"
          >
            <strong className="text-sand">{current.term}</strong> {current.text}
          </p>
        </>
      ) : (
        <>
          <p className="mt-2 font-display text-lg font-semibold">O servidor não respondeu</p>
          <p className="max-w-xs text-sm text-sky-200/80">Confira sua internet e tente de novo.</p>
          <button
            type="button"
            onClick={() => {
              setPhase('checking')
              setAttempt((a) => a + 1)
            }}
            className="mt-3 rounded-full bg-swell px-5 py-2 text-sm font-bold text-abyss transition-colors hover:bg-foam"
          >
            Tentar de novo
          </button>
        </>
      )}
    </div>
  )
}
