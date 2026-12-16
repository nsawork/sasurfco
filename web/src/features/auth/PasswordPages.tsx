import { useState, type FormEvent } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { Button, FormAlert, TextField } from '../../components/ui'
import { ApiError, apiRequest } from '../../lib/api'
import { AuthShell } from './AuthShell'

const backToLogin = (
  <Link to="/entrar" className="font-semibold text-swell hover:underline">
    Voltar para o login
  </Link>
)

export function ForgotPasswordPage() {
  const [email, setEmail] = useState('')
  const [sent, setSent] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    setError(null)
    setLoading(true)
    try {
      await apiRequest('/api/auth/forgot-password', { method: 'POST', body: { email } })
      setSent(true)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Não foi possível enviar.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <AuthShell title="Recuperar senha" subtitle="Enviamos um link para você criar uma senha nova." footer={backToLogin}>
      {sent ? (
        <p className="text-sm leading-relaxed text-white/80">
          Se existir uma conta com <strong>{email}</strong>, o link de redefinição chega em instantes. Ele vale por 1 hora.
        </p>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          {error && <FormAlert>{error}</FormAlert>}
          <TextField pill label="E-mail" name="email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
          <Button variant="pill" type="submit" loading={loading} className="w-full">
            Enviar link
          </Button>
        </form>
      )}
    </AuthShell>
  )
}

export function ResetPasswordPage() {
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const email = params.get('email') ?? ''
  const token = params.get('token') ?? ''

  const [password, setPassword] = useState('')
  const [error, setError] = useState<ApiError | null>(null)
  const [loading, setLoading] = useState(false)

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    setError(null)
    setLoading(true)
    try {
      await apiRequest('/api/auth/reset-password', { method: 'POST', body: { email, token, newPassword: password } })
      navigate('/entrar', { replace: true })
    } catch (err) {
      setError(err instanceof ApiError ? err : new ApiError(0, 'Não foi possível redefinir a senha.'))
    } finally {
      setLoading(false)
    }
  }

  if (!email || !token) {
    return (
      <AuthShell title="Link inválido" footer={backToLogin}>
        <p className="text-sm text-white/70">Este link está incompleto. Peça um novo em "Esqueci minha senha".</p>
      </AuthShell>
    )
  }

  return (
    <AuthShell title="Nova senha" subtitle={email} footer={backToLogin}>
      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        {error?.fieldError('token') && <FormAlert>{error.fieldError('token')}</FormAlert>}
        {error && !error.fieldError('token') && !error.fieldError('newPassword') && <FormAlert>{error.message}</FormAlert>}
        <TextField pill
          label="Nova senha"
          name="newPassword"
          type="password"
          autoComplete="new-password"
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          error={error?.fieldError('newPassword')}
          hint="Mínimo de 8 caracteres, com pelo menos um número."
        />
        <Button variant="pill" type="submit" loading={loading} className="w-full">
          Salvar nova senha
        </Button>
      </form>
    </AuthShell>
  )
}
