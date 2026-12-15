import { LoaderCircle } from 'lucide-react'
import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode, TextareaHTMLAttributes } from 'react'

interface FieldProps {
  label: string
  error?: string
  hint?: ReactNode
}

export function TextField({ label, error, hint, id, className = '', ...input }: FieldProps & InputHTMLAttributes<HTMLInputElement>) {
  const inputId = id ?? input.name
  return (
    <div className={className}>
      <label htmlFor={inputId} className="mb-1.5 block text-sm font-semibold text-white/80">
        {label}
      </label>
      <input
        id={inputId}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? `${inputId}-error` : undefined}
        className={`w-full rounded-xl border bg-abyss/60 px-4 py-3 text-[15px] text-white outline-none transition placeholder:text-white/30 focus:border-swell focus:ring-2 focus:ring-swell/25 ${
          error ? 'border-red-400/70' : 'border-white/15'
        }`}
        {...input}
      />
      {error ? (
        <p id={`${inputId}-error`} className="mt-1.5 text-xs text-red-300">
          {error}
        </p>
      ) : (
        hint && <p className="mt-1.5 text-xs text-white/45">{hint}</p>
      )}
    </div>
  )
}

export function TextArea({ label, error, hint, id, ...textarea }: FieldProps & TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const inputId = id ?? textarea.name
  return (
    <div>
      <label htmlFor={inputId} className="mb-1.5 block text-sm font-semibold text-white/80">
        {label}
      </label>
      <textarea
        id={inputId}
        aria-invalid={Boolean(error)}
        className={`w-full resize-none rounded-xl border bg-abyss/60 px-4 py-3 text-[15px] text-white outline-none transition placeholder:text-white/30 focus:border-swell focus:ring-2 focus:ring-swell/25 ${
          error ? 'border-red-400/70' : 'border-white/15'
        }`}
        {...textarea}
      />
      {error ? <p className="mt-1.5 text-xs text-red-300">{error}</p> : hint && <p className="mt-1.5 text-xs text-white/45">{hint}</p>}
    </div>
  )
}

export function Button({
  loading,
  variant = 'primary',
  children,
  className = '',
  ...button
}: ButtonHTMLAttributes<HTMLButtonElement> & { loading?: boolean; variant?: 'primary' | 'ghost' }) {
  const styles =
    variant === 'primary'
      ? 'bg-foam text-abyss hover:bg-white'
      : 'border border-white/20 bg-white/5 text-white hover:bg-white/10'
  return (
    <button
      disabled={loading || button.disabled}
      className={`flex items-center justify-center gap-2 rounded-xl px-5 py-3 text-[15px] font-bold transition disabled:cursor-not-allowed disabled:opacity-60 ${styles} ${className}`}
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
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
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
