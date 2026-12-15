import { Camera, ChevronLeft, LoaderCircle } from 'lucide-react'
import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import { Avatar, Button, FormAlert, TextArea, TextField } from '../../components/ui'
import { ApiError } from '../../lib/api'
import { useAuth } from '../auth/authContext'
import type { Profile } from './ProfileView'

const MAX_AVATAR_BYTES = 5 * 1024 * 1024
const ACCEPTED_TYPES = ['image/jpeg', 'image/png', 'image/webp']
const BIO_MAX = 300

export function EditProfilePage() {
  const { authRequest, updateUser } = useAuth()
  const navigate = useNavigate()
  const fileInput = useRef<HTMLInputElement>(null)

  const [profile, setProfile] = useState<Profile | null>(null)
  const [form, setForm] = useState({ displayName: '', username: '', bio: '' })
  const [error, setError] = useState<ApiError | null>(null)
  const [saving, setSaving] = useState(false)
  const [avatarError, setAvatarError] = useState<string | null>(null)
  const [uploading, setUploading] = useState(false)

  useEffect(() => {
    authRequest<Profile>('/api/me/profile')
      .then((loaded) => {
        setProfile(loaded)
        setForm({ displayName: loaded.displayName, username: loaded.username, bio: loaded.bio ?? '' })
      })
      .catch((err: unknown) => setError(err instanceof ApiError ? err : new ApiError(0, 'Erro ao carregar o perfil.')))
  }, [authRequest])

  async function handleAvatar(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return

    // Checagem rápida no navegador; a validação de verdade (pelo conteúdo do arquivo) é feita na API.
    if (!ACCEPTED_TYPES.includes(file.type)) return setAvatarError('Envie uma imagem JPG, PNG ou WEBP.')
    if (file.size > MAX_AVATAR_BYTES) return setAvatarError('A imagem pode ter no máximo 5 MB.')

    setAvatarError(null)
    setUploading(true)
    try {
      const data = new FormData()
      data.append('file', file)
      const updated = await authRequest<Profile>('/api/me/avatar', { method: 'PUT', formData: data })
      setProfile(updated)
      updateUser({ avatarUrl: updated.avatarUrl })
    } catch (err) {
      setAvatarError(err instanceof ApiError ? err.message : 'Não foi possível enviar a foto.')
    } finally {
      setUploading(false)
    }
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    setError(null)
    setSaving(true)
    try {
      const updated = await authRequest<Profile>('/api/me/profile', {
        method: 'PUT',
        body: { displayName: form.displayName, username: form.username.replace(/^@/, ''), bio: form.bio || null },
      })
      updateUser({ username: updated.username, displayName: updated.displayName })
      navigate('/perfil')
    } catch (err) {
      setError(err instanceof ApiError ? err : new ApiError(0, 'Não foi possível salvar.'))
    } finally {
      setSaving(false)
    }
  }

  if (!profile) {
    return (
      <div className="grid h-full place-items-center text-sm text-white/60">{error ? error.message : 'Carregando…'}</div>
    )
  }

  const hasFieldErrors = error && Object.keys(error.fieldErrors).length > 0

  return (
    <main className="mx-auto min-h-full max-w-lg px-5 pt-[max(1.25rem,env(safe-area-inset-top))] pb-32">
      <Link to="/perfil" className="inline-flex items-center gap-1 text-sm text-white/60 hover:text-white">
        <ChevronLeft className="size-4" />
        Perfil
      </Link>
      <h1 className="mt-3 text-2xl font-bold tracking-tight">Editar perfil</h1>

      <div className="mt-6 flex items-center gap-4">
        <button
          type="button"
          onClick={() => fileInput.current?.click()}
          disabled={uploading}
          className="group relative rounded-full"
          aria-label="Trocar foto de perfil"
        >
          <Avatar name={form.displayName || profile.displayName} url={profile.avatarUrl} size={88} />
          <span className="absolute inset-0 grid place-items-center rounded-full bg-black/45 opacity-0 transition group-hover:opacity-100 group-focus-visible:opacity-100">
            {uploading ? <LoaderCircle className="size-6 animate-spin" /> : <Camera className="size-6" />}
          </span>
        </button>
        <div>
          <button type="button" onClick={() => fileInput.current?.click()} disabled={uploading} className="text-sm font-semibold text-swell hover:underline">
            {uploading ? 'Enviando…' : 'Trocar foto'}
          </button>
          <p className="text-xs text-white/45">JPG, PNG ou WEBP, até 5 MB.</p>
          {avatarError && <p className="mt-1 text-xs text-red-300">{avatarError}</p>}
        </div>
        <input ref={fileInput} type="file" accept={ACCEPTED_TYPES.join(',')} className="hidden" onChange={handleAvatar} />
      </div>

      <form onSubmit={handleSubmit} className="mt-8 space-y-4" noValidate>
        {error && !hasFieldErrors && <FormAlert>{error.message}</FormAlert>}
        <TextField
          label="Nome"
          name="displayName"
          required
          maxLength={60}
          value={form.displayName}
          onChange={(e) => setForm({ ...form, displayName: e.target.value })}
          error={error?.fieldError('displayName')}
        />
        <TextField
          label="Nome de usuário"
          name="username"
          required
          maxLength={31}
          value={form.username}
          onChange={(e) => setForm({ ...form, username: e.target.value })}
          error={error?.fieldError('username')}
          hint="Letras sem acento, números, _ ou ponto."
        />
        <TextArea
          label="Bio"
          name="bio"
          rows={4}
          maxLength={BIO_MAX}
          value={form.bio}
          onChange={(e) => setForm({ ...form, bio: e.target.value })}
          error={error?.fieldError('bio')}
          hint={`${form.bio.length}/${BIO_MAX}`}
          placeholder="Onde você surfa, há quanto tempo, sua prancha…"
        />
        <Button type="submit" loading={saving} className="w-full">
          Salvar
        </Button>
      </form>
    </main>
  )
}
