import { useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import { Button, FormAlert, TextField } from '../../components/ui'
import { ApiError } from '../../lib/api'
import { SUPPORT_WHATSAPP } from '../../lib/support'
import { AuthShell } from './AuthShell'
import { useAuth } from './authContext'

export function LoginPage() {
  const { login } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const from = (location.state as { from?: string } | null)?.from ?? '/perfil'

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    setError(null)
    setLoading(true)
    try {
      await login(email, password)
      navigate(from, { replace: true })
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Não foi possível entrar.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <AuthShell
      title="Bem-vindo"
      subtitle="Entre para registrar suas sessões."
      footer={
        <>
          Ainda não tem conta?{' '}
          <Link to="/cadastro" className="ml-1.5 font-semibold text-swell hover:underline">
            Criar conta
          </Link>
          {/* Bem pequeno, logo abaixo; posicionado por fora para não mudar a altura de nada */}
          <a
            href={SUPPORT_WHATSAPP}
            target="_blank"
            rel="noopener noreferrer"
            className="absolute inset-x-0 top-full mt-3 text-[11px] text-white/50 underline-offset-2 hover:text-white/75 hover:underline"
          >
            Suporte
          </a>
        </>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        {error && <FormAlert>{error}</FormAlert>}
        <TextField pill label="E-mail" name="email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        <TextField pill
          label="Senha"
          name="password"
          type="password"
          autoComplete="current-password"
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
        <div className="text-center">
          <Link to="/esqueci-senha" className="text-sm text-white/60 hover:text-swell">
            Esqueci minha senha
          </Link>
        </div>
        <Button variant="pill" type="submit" loading={loading} className="w-full">
          Entrar
        </Button>
      </form>
    </AuthShell>
  )
}
