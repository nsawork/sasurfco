import { useState, type ChangeEvent, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import { Button, FormAlert, TextField } from '../../components/ui'
import { ApiError } from '../../lib/api'
import { AuthShell } from './AuthShell'
import { useAuth } from './authContext'

export function RegisterPage() {
  const { register } = useAuth()
  const navigate = useNavigate()

  const [form, setForm] = useState({ displayName: '', username: '', email: '', password: '' })
  const [error, setError] = useState<ApiError | null>(null)
  const [loading, setLoading] = useState(false)

  const update = (field: keyof typeof form) => (event: ChangeEvent<HTMLInputElement>) =>
    setForm((current) => ({ ...current, [field]: event.target.value }))

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    setError(null)
    setLoading(true)
    try {
      await register({ ...form, username: form.username.replace(/^@/, '') })
      navigate('/perfil', { replace: true })
    } catch (err) {
      setError(err instanceof ApiError ? err : new ApiError(0, 'Não foi possível criar a conta.'))
    } finally {
      setLoading(false)
    }
  }

  const hasFieldErrors = error && Object.keys(error.fieldErrors).length > 0

  return (
    <AuthShell
      title="Crie sua conta"
      subtitle="Registre suas sessões e acompanhe a comunidade."
      footer={
        <>
          Já tem conta?{' '}
          <Link to="/entrar" className="ml-1.5 font-semibold text-swell hover:underline">
            Entrar
          </Link>
        </>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        {error && !hasFieldErrors && <FormAlert>{error.message}</FormAlert>}
        <TextField pill label="Nome" name="displayName" autoComplete="name" required maxLength={60} value={form.displayName} onChange={update('displayName')} error={error?.fieldError('displayName')} />
        <TextField pill
          label="Nome de usuário"
          name="username"
          autoComplete="username"
          required
          maxLength={31}
          placeholder="@seu_nome"
          value={form.username}
          onChange={update('username')}
          error={error?.fieldError('username')}
          hint="Letras sem acento, números, _ ou ponto. É o seu @ na comunidade."
        />
        <TextField pill label="E-mail" name="email" type="email" autoComplete="email" required value={form.email} onChange={update('email')} error={error?.fieldError('email')} />
        <TextField pill
          label="Senha"
          name="password"
          type="password"
          autoComplete="new-password"
          required
          value={form.password}
          onChange={update('password')}
          error={error?.fieldError('password')}
          hint="Mínimo de 8 caracteres, com pelo menos um número."
        />
        <Button variant="pill" type="submit" loading={loading} className="w-full">
          Criar conta
        </Button>
      </form>
    </AuthShell>
  )
}
