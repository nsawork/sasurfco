import { BellRing, Check, Share, SquarePlus } from 'lucide-react'
import { useEffect, useState } from 'react'
import { apiGet } from '../../lib/api'
import { currentSubscription, isInstalled, isIos, pushSupported, subscribe, subscriptionBody } from '../../lib/push'
import { useAuth } from '../auth/authContext'

type State =
  | { kind: 'loading' | 'hidden' | 'denied' | 'unsupported' | 'install' | 'off' | 'busy' }
  | { kind: 'on'; sub: PushSubscription }

/**
 * Cartão "Alertas do mar no celular" no topo das notificações. No iPhone pelo Safari, ensina a pôr o site na tela de
 * início (a Apple só deixa notificar assim); instalado (ou no Android), mostra o botão de ativar/desativar.
 */
export function PushCard() {
  const { authRequest } = useAuth()
  const [state, setState] = useState<State>({ kind: 'loading' })
  const [publicKey, setPublicKey] = useState<string | null>(null)
  // "Enviar teste": null = parado; 'sending' = mandando; texto = o que aconteceu.
  const [test, setTest] = useState<string | null>(null)

  useEffect(() => {
    let alive = true
    ;(async () => {
      const { publicKey } = await apiGet<{ publicKey: string | null }>('/api/push/public-key').catch(() => ({ publicKey: null }))
      if (!alive) return
      setPublicKey(publicKey)
      if (!publicKey) return setState({ kind: 'hidden' }) // servidor sem as chaves: nada a oferecer
      if (isIos() && !isInstalled()) return setState({ kind: 'install' })
      if (!pushSupported()) return setState({ kind: 'unsupported' })
      if (Notification.permission === 'denied') return setState({ kind: 'denied' })
      const sub = await currentSubscription()
      if (alive) setState(sub ? { kind: 'on', sub } : { kind: 'off' })
    })()
    return () => {
      alive = false
    }
  }, [])

  async function turnOn() {
    if (!publicKey) return
    setState({ kind: 'busy' })
    try {
      const sub = await subscribe(publicKey)
      if (!sub) return setState({ kind: Notification.permission === 'denied' ? 'denied' : 'off' })
      await authRequest('/api/me/push-devices', { method: 'PUT', body: subscriptionBody(sub) })
      setState({ kind: 'on', sub })
    } catch {
      setState({ kind: 'off' })
    }
  }

  async function sendTest() {
    setTest('sending')
    try {
      const result = await authRequest<{ sent: number; problem: string | null }>('/api/me/push-devices/test', { method: 'POST' })
      setTest(result.problem ?? 'Enviado! Deve chegar em alguns segundos.')
    } catch {
      setTest('Não foi possível enviar agora. Tente de novo.')
    }
  }

  async function turnOff(sub: PushSubscription) {
    setState({ kind: 'busy' })
    await authRequest('/api/me/push-devices/remove', { method: 'POST', body: { endpoint: sub.endpoint } }).catch(() => {})
    await sub.unsubscribe().catch(() => {})
    setState({ kind: 'off' })
  }

  if (state.kind === 'loading' || state.kind === 'hidden') return null

  return (
    <section className="mt-5 rounded-2xl border border-sky-300/30 bg-sky-500/10 p-3.5 text-sm [text-shadow:none]">
      <p className="flex items-center gap-2 font-bold">
        <BellRing className="size-4.5 text-sky-300" /> Alertas do mar no celular
      </p>

      {state.kind === 'install' && (
        <div className="mt-1.5 text-white/80">
          <p>No iPhone, as notificações só funcionam com o Sá Surf Waves na tela de início:</p>
          {/* Texto corrido com o ícone no meio da linha (sem flex: no celular o flex quebrava o texto em colunas). */}
          <ol className="mt-1.5 space-y-1 [&_svg]:mx-0.5 [&_svg]:inline [&_svg]:size-4 [&_svg]:-translate-y-px [&_svg]:align-middle [&_svg]:text-sky-300">
            <li>
              1. Toque em <Share /> <b>Compartilhar</b> (na barra do Safari, embaixo)
            </li>
            <li>
              2. Toque em <SquarePlus /> <b>Adicionar à Tela de Início</b>
            </li>
            <li>3. Abra o Sá Surf Waves pelo ícone e volte aqui para ativar.</li>
          </ol>
        </div>
      )}

      {state.kind === 'unsupported' && <p className="mt-1 text-white/70">Este navegador não recebe notificações.</p>}

      {state.kind === 'denied' && (
        <p className="mt-1 text-white/70">
          As notificações estão bloqueadas. Para liberar: Ajustes do celular → Notificações → Sá Surf Waves.
        </p>
      )}

      {(state.kind === 'off' || state.kind === 'busy') && (
        <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2">
          <p className="text-white/75">Receba na tela os alertas das 6h e das 18h, mesmo com o site fechado.</p>
          <button
            type="button"
            onClick={turnOn}
            disabled={state.kind === 'busy'}
            className="rounded-full bg-sky-500 px-4 py-1.5 font-bold text-white hover:bg-sky-400 disabled:opacity-60"
          >
            {state.kind === 'busy' ? 'Ativando…' : 'Ativar no celular'}
          </button>
        </div>
      )}

      {state.kind === 'on' && (
        <>
          <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2">
            <p className="flex items-center gap-1.5 text-emerald-200">
              <Check className="size-4" /> Ligado neste celular.
            </p>
            <span className="flex items-center gap-3">
              {/* Teste com a previsão real de amanhã, só para os aparelhos desta conta (não cria aviso no sino). */}
              <button
                type="button"
                onClick={sendTest}
                disabled={test === 'sending'}
                className="rounded-full border border-sky-300/50 px-3 py-1 text-xs font-bold text-sky-200 hover:bg-sky-500/20 disabled:opacity-60"
              >
                {test === 'sending' ? 'Enviando…' : 'Enviar teste'}
              </button>
              <button type="button" onClick={() => turnOff(state.sub)} className="text-xs font-semibold text-white/60 underline hover:text-white">
                Desativar
              </button>
            </span>
          </div>
          {test && test !== 'sending' && <p className="mt-1.5 text-xs text-white/70">{test}</p>}
        </>
      )}
    </section>
  )
}
