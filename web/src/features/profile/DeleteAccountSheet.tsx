import { UserX } from 'lucide-react'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router'
import { SheetButtons, SheetFrame, SheetHeader } from '../../components/ConfirmSheet'
import { TextField } from '../../components/ui'
import { ApiError } from '../../lib/api'
import { useAuth } from '../auth/authContext'

/** Segundos que o botão vermelho espera no passo 2 (para ninguém apagar a conta sem querer). */
const WAIT_SECONDS = 5

interface AccountData {
  sessions: number
  photos: number
  comments: number
}

/**
 * Apagar a conta em dois passos.
 * 1) mostra em números grandes o que vai sumir; 2) pede a senha, e o botão só libera depois de alguns segundos.
 * Depois de apagar, sai da conta e volta para o mapa.
 */
export function DeleteAccountSheet({ onCancel }: { onCancel(): void }) {
  const { authRequest, logout } = useAuth()
  const navigate = useNavigate()
  const [step, setStep] = useState<1 | 2>(1)
  const [data, setData] = useState<AccountData | null>(null)
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [wait, setWait] = useState(WAIT_SECONDS)
  const cancelRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    authRequest<AccountData>('/api/me/data-summary').then(setData, () => {})
  }, [authRequest])

  // Contagem do passo 2: 5, 4, 3... e o botão libera.
  useEffect(() => {
    if (step !== 2 || wait === 0) return
    const timer = window.setTimeout(() => setWait((w) => w - 1), 1000)
    return () => window.clearTimeout(timer)
  }, [step, wait])

  async function confirm(event?: FormEvent) {
    event?.preventDefault()
    if (wait > 0 || !password || busy) return
    setBusy(true)
    setError(null)
    try {
      await authRequest('/api/me', { method: 'DELETE', body: { password } })
      await logout()
      navigate('/', { replace: true })
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Não foi possível apagar a conta.')
      setBusy(false)
    }
  }

  const stats: [number | undefined, string, string][] = [
    [data?.sessions, 'sessão', 'sessões'],
    [data?.photos, 'foto', 'fotos'],
    [data?.comments, 'comentário', 'comentários'],
  ]

  return (
    <SheetFrame busy={busy} onCancel={onCancel} initialFocus={cancelRef}>
      <Steps step={step} />
      {step === 1 ? (
        <>
          <SheetHeader icon={UserX} title="Tem certeza?" text="Apagar a conta não tem volta." />
          <dl className="mt-5 grid grid-cols-3 gap-2 text-center">
            {stats.map(([value, one, many]) => (
              <div key={many}>
                <dd className="font-display text-3xl leading-none font-semibold tabular-nums">{value ?? '–'}</dd>
                <dt className="mt-1 text-[11px] text-white/60">{value === 1 ? one : many}</dt>
              </div>
            ))}
          </dl>
          <p className="mt-4 text-[13px] text-white/70">Tudo isso some, junto com as curtidas e notas que você deu, seus seguidores, amizades, avisos e praias favoritas.</p>
          <SheetButtons confirmLabel="Continuar" cancelLabel="Voltar" onConfirm={() => setStep(2)} onCancel={onCancel} cancelRef={cancelRef} />
        </>
      ) : (
        <form onSubmit={confirm}>
          <SheetHeader icon={UserX} title="Último passo" text="Digite sua senha. O botão libera em alguns segundos, para não apagar sem querer." />
          <TextField
            pill
            autoFocus
            className="mt-4"
            name="password"
            type="password"
            label="Sua senha"
            autoComplete="current-password"
            value={password}
            error={error ?? undefined}
            onChange={(e) => setPassword(e.target.value)}
          />
          <SheetButtons
            confirmLabel={wait > 0 ? `Apagar conta (${wait})` : 'Apagar conta'}
            busy={busy}
            disabled={wait > 0 || !password}
            onConfirm={() => void confirm()}
            onCancel={onCancel}
          />
        </form>
      )}
    </SheetFrame>
  )
}

/** As duas barrinhas no topo (passo 1 de 2, passo 2 de 2). */
function Steps({ step }: { step: 1 | 2 }) {
  return (
    <div className="mb-4 flex gap-1.5" aria-label={`Passo ${step} de 2`}>
      {[1, 2].map((n) => (
        <span key={n} className={`h-1 flex-1 rounded-full ${n <= step ? 'bg-rose-300' : 'bg-white/15'}`} />
      ))}
    </div>
  )
}
