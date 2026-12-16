import { Camera, ChevronLeft, LoaderCircle } from 'lucide-react'
import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import { Avatar, Button, FormAlert, TextArea, TextField } from '../../components/ui'
import { ApiError } from '../../lib/api'
import { useAuth } from '../auth/authContext'
import { glass, overlapCover, overlapCoverSecond, ProfileBackdrop, profileGrid } from './ProfileBackdrop'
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
    <main className="relative isolate min-h-full overflow-hidden">
      <ProfileBackdrop />

      <Link
        to="/perfil"
        className={`absolute top-[max(1rem,env(safe-area-inset-top))] left-5 z-20 inline-flex items-center gap-1 rounded-full py-1.5 pr-4 pl-2.5 text-sm font-semibold hover:bg-white/15 lg:left-10 ${glass}`}
      >
        <ChevronLeft className="size-4" />
        Perfil
      </Link>

      <div className={profileGrid}>
        {/* Foto de perfil */}
        <aside className={`${overlapCover} lg:flex lg:flex-col lg:justify-center lg:rounded-3xl lg:border lg:border-white/15 lg:bg-white/[0.07] lg:p-6 lg:text-center lg:backdrop-blur-md`}>
          <div className="flex items-center gap-4 lg:flex-col lg:gap-3">
            <button
              type="button"
              onClick={() => fileInput.current?.click()}
              disabled={uploading}
              className="group relative shrink-0 rounded-full"
              aria-label="Trocar foto de perfil"
            >
              <Avatar name={form.displayName || profile.displayName} url={profile.avatarUrl} size={112} />
              <span className="absolute inset-0 grid place-items-center rounded-full bg-black/45 opacity-0 transition group-hover:opacity-100 group-focus-visible:opacity-100">
                {uploading ? <LoaderCircle className="size-7 animate-spin" /> : <Camera className="size-7" />}
              </span>
              <span className="absolute right-1 bottom-1 grid size-8 place-items-center rounded-full border-2 border-abyss bg-sky-500 text-white shadow-lg">
                <Camera className="size-4" />
              </span>
            </button>
            <div className="pt-6 lg:pt-0">
              <h1 className="text-2xl font-bold tracking-tight">Editar perfil</h1>
              <button
                type="button"
                onClick={() => fileInput.current?.click()}
                disabled={uploading}
                className="mt-1 text-sm font-semibold text-swell hover:underline"
              >
                {uploading ? 'Enviando…' : 'Trocar foto'}
              </button>
              <p className="text-xs text-white/50">JPG, PNG ou WEBP, até 5 MB.</p>
              {avatarError && <p className="mt-1 text-xs text-red-300">{avatarError}</p>}
            </div>
          </div>
          <input ref={fileInput} type="file" accept={ACCEPTED_TYPES.join(',')} className="hidden" onChange={handleAvatar} />
        </aside>

        {/* Dados */}
        <form
          onSubmit={handleSubmit}
          noValidate
          className={`${overlapCoverSecond} mt-6 space-y-3.5 rounded-3xl p-5 lg:p-6 ${glass}`}
        >
          {error && !hasFieldErrors && <FormAlert>{error.message}</FormAlert>}
          <div className="grid gap-4 sm:grid-cols-2">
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
          </div>
          <TextArea
            label="Bio"
            name="bio"
            rows={3}
            maxLength={BIO_MAX}
            value={form.bio}
            onChange={(e) => setForm({ ...form, bio: e.target.value })}
            error={error?.fieldError('bio')}
            hint={`${form.bio.length}/${BIO_MAX}`}
            placeholder="Onde você surfa, há quanto tempo, sua prancha…"
          />
          <div className="flex gap-3 pt-1">
            <Link
              to="/perfil"
              className="flex flex-1 items-center justify-center rounded-full border border-white/20 bg-white/5 px-5 py-3 text-[15px] font-bold hover:bg-white/10"
            >
              Cancelar
            </Link>
            <Button variant="pill" type="submit" loading={saving} className="flex-1">
              Salvar
            </Button>
          </div>
        </form>
      </div>
    </main>
  )
}
