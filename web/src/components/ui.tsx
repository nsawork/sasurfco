import { AtSign, Eye, EyeOff, LoaderCircle, Lock, Mail, User } from 'lucide-react'
import { useState, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, type TextareaHTMLAttributes } from 'react'

interface FieldProps {
  label: string
  error?: string
  hint?: ReactNode
  /** Visual das telas de login: campo de vidro escuro arredondado, rótulo só para leitores de tela. */
  pill?: boolean
  /** Versão mais baixa, para formulários que precisam caber na tela sem rolar. */
  dense?: boolean
}

/** Ícone à esquerda dos campos de login, pelo tipo/nome do campo. */
function pillIcon(type: string | undefined, name: string | undefined): ReactNode {
  const className = 'pointer-events-none absolute top-1/2 left-4.5 z-10 size-[18px] -translate-y-1/2 text-white/55'
  if (type === 'email') return <Mail aria-hidden="true" className={className} />
  if (type === 'password') return <Lock aria-hidden="true" className={className} />
  if (name === 'username') return <AtSign aria-hidden="true" className={className} />
  if (name === 'displayName') return <User aria-hidden="true" className={className} />
  return null
}

const labelClass = (dense?: boolean) => `${dense ? 'mb-1 text-[13px]' : 'mb-1.5 text-sm'} block font-semibold text-white/80`

export function TextField({ label, error, hint, pill, dense, id, className = '', ...input }: FieldProps & InputHTMLAttributes<HTMLInputElement>) {
  const inputId = id ?? input.name
  const [showPassword, setShowPassword] = useState(false)
  const isPassword = input.type === 'password'
  const icon = pill ? pillIcon(input.type, input.name) : null
  const inputStyle = pill
    ? `field-glass rounded-full border bg-abyss/45 ${icon ? 'pl-12' : 'pl-5'} ${isPassword ? 'pr-12' : 'pr-5'} py-3 text-white backdrop-blur-md placeholder:text-white/50 focus:border-swell/70 focus:bg-abyss/60 focus:ring-2 focus:ring-swell/25 ${
        error ? 'border-red-400/70' : 'border-white/15'
      }`
    : `rounded-xl border bg-abyss/60 px-4 ${dense ? 'py-2.5' : 'py-3'} text-white placeholder:text-white/50 focus:border-swell focus:ring-2 focus:ring-swell/25 ${
        error ? 'border-red-400/70' : 'border-white/15'
      }`
  return (
    <div className={className}>
      <label htmlFor={inputId} className={pill ? 'sr-only' : labelClass(dense)}>
        {label}
      </label>
      <div className="relative">
        {icon}
        <input
          id={inputId}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${inputId}-error` : undefined}
          placeholder={pill ? label : undefined}
          className={`w-full text-base outline-none transition sm:text-[15px] ${inputStyle}`}
          {...input}
          type={isPassword && showPassword ? 'text' : input.type}
        />
        {/* Olhinho: mostra ou esconde a senha */}
        {pill && isPassword && (
          <button
            type="button"
            onClick={() => setShowPassword((v) => !v)}
            aria-label={showPassword ? 'Esconder a senha' : 'Mostrar a senha'}
            aria-pressed={showPassword}
            className="absolute top-1/2 right-2 z-10 grid size-9 -translate-y-1/2 place-items-center rounded-full text-white/55 hover:bg-white/10 hover:text-white"
          >
            {showPassword ? <EyeOff className="size-[18px]" /> : <Eye className="size-[18px]" />}
          </button>
        )}
      </div>
      {error ? (
        <p id={`${inputId}-error`} className="mt-1.5 text-xs text-red-300">
          {error}
        </p>
      ) : (
        hint && <p className="mt-1.5 text-xs text-white/50">{hint}</p>
      )}
    </div>
  )
}

export function TextArea({ label, error, hint, dense, id, ...textarea }: FieldProps & TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const inputId = id ?? textarea.name
  return (
    <div>
      <label htmlFor={inputId} className={labelClass(dense)}>
        {label}
      </label>
      <textarea
        id={inputId}
        aria-invalid={Boolean(error)}
        className={`w-full resize-none rounded-xl border bg-abyss/60 px-4 ${dense ? 'py-2.5' : 'py-3'} text-base text-white outline-none sm:text-[15px] transition placeholder:text-white/50 focus:border-swell focus:ring-2 focus:ring-swell/25 ${
          error ? 'border-red-400/70' : 'border-white/15'
        }`}
        {...textarea}
      />
      {error ? <p className="mt-1.5 text-xs text-red-300">{error}</p> : hint && <p className="mt-1.5 text-xs text-white/50">{hint}</p>}
    </div>
  )
}

export function Button({
  loading,
  variant = 'primary',
  children,
  className = '',
  ...button
}: ButtonHTMLAttributes<HTMLButtonElement> & { loading?: boolean; variant?: 'primary' | 'ghost' | 'pill' }) {
  const styles = {
    primary: 'rounded-xl bg-foam text-abyss hover:bg-white',
    ghost: 'rounded-xl border border-white/20 bg-white/5 text-white hover:bg-white/10',
    // Telas de login: botão azul arredondado, em caixa alta.
    pill: 'rounded-full bg-linear-to-r from-sky-400 to-sky-500 uppercase tracking-wide text-white shadow-lg shadow-sky-500/25 hover:from-sky-300 hover:to-sky-400',
  }[variant]
  return (
    <button
      disabled={loading || button.disabled}
      className={`flex items-center justify-center gap-2 px-5 py-3 text-[15px] font-bold transition disabled:cursor-not-allowed disabled:opacity-60 ${styles} ${className}`}
      {...button}
    >
      {loading && <LoaderCircle className="size-4 animate-spin" />}
      {children}
    </button>
  )
}

export function FormAlert({ children }: { children: ReactNode }) {
  return (
    <div role="alert" className="rounded-xl border border-red-400/30 bg-red-500/10 px-4 py-3 text-sm text-red-200">
      {children}
    </div>
  )
}

export function Avatar({ name, url, size = 96 }: { name: string; url: string | null; size?: number }) {
  // Primeiro e último nome ("Conta de Teste" → "CT").
  const parts = name.split(/\s+/).filter(Boolean)
  const initials = [parts[0], parts.length > 1 ? parts[parts.length - 1] : undefined]
    .filter(Boolean)
    .map((part) => part![0].toUpperCase())
    .join('')

  return (
    <span
      className="grid shrink-0 place-items-center overflow-hidden rounded-full bg-linear-to-br from-tide to-ocean font-bold text-foam ring-4 ring-abyss"
      style={{ width: size, height: size, fontSize: size * 0.36 }}
    >
      {url ? <img src={url} alt={`Foto de ${name}`} className="size-full object-cover" /> : initials}
    </span>
  )
}
