import { LoaderCircle, Trash2, type LucideIcon } from 'lucide-react'
import { useEffect, useRef, type ReactNode, type RefObject } from 'react'
import { createPortal } from 'react-dom'

interface Props {
  title: string
  text: string
  confirmLabel: string
  /** Enquanto a ação roda: botões travados e rodinha no botão vermelho. */
  busy?: boolean
  /** Ícone ao lado do título (padrão: lixeira). */
  icon?: LucideIcon
  onConfirm(): void
  onCancel(): void
}

/**
 * Confirmação de ação que não dá para desfazer (no lugar do "localhost diz…" do navegador).
 * Celular: sobe de baixo, com o fundo escurecido. Computador: cartão pequeno no canto de baixo à direita.
 * Tocar fora ou apertar Esc cancela; o foco começa no "Cancelar" (Enter sem querer não apaga nada).
 */
export function ConfirmSheet({ title, text, confirmLabel, busy = false, icon: Icon = Trash2, onConfirm, onCancel }: Props) {
  const cancelRef = useRef<HTMLButtonElement>(null)

  return (
    <SheetFrame busy={busy} onCancel={onCancel} initialFocus={cancelRef}>
      <SheetHeader icon={Icon} title={title} text={text} />
      <SheetButtons confirmLabel={confirmLabel} busy={busy} onConfirm={onConfirm} onCancel={onCancel} cancelRef={cancelRef} />
    </SheetFrame>
  )
}

/** A moldura: fundo que escurece (e fecha ao tocar), painel que sobe de baixo / cartão no canto, Esc para cancelar. */
export function SheetFrame({ busy = false, onCancel, initialFocus, children }: {
  busy?: boolean
  onCancel(): void
  /** O que recebe o foco ao abrir (sem o contorno aparecer; ele volta ao usar o teclado). */
  initialFocus?: RefObject<HTMLElement | null>
  children: ReactNode
}) {
  useEffect(() => {
    initialFocus?.current?.focus({ focusVisible: false } as FocusOptions)
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !busy) onCancel()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [busy, onCancel, initialFocus])

  return createPortal(
    <div className="fixed inset-0 z-[60]">
      {/* Fundo: escurece no celular; no computador fica transparente (só serve para fechar ao clicar fora) */}
      <button type="button" aria-label="Cancelar" tabIndex={-1} onClick={busy ? undefined : onCancel} className="sheet-fade absolute inset-0 bg-[rgb(2_8_15/0.62)] backdrop-blur-[6px] lg:bg-transparent lg:backdrop-blur-none" />
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="confirm-sheet-title"
        aria-describedby="confirm-sheet-text"
        className="sheet-up absolute inset-x-2.5 bottom-2.5 rounded-[30px] border border-white/12 bg-[#071a2b] px-5 pt-2.5 pb-5 shadow-[0_-10px_40px_rgb(0_0_0/0.5)] lg:inset-x-auto lg:right-6 lg:bottom-6 lg:w-80 lg:rounded-3xl lg:px-4 lg:pt-4 lg:pb-4 lg:shadow-2xl lg:shadow-black/60"
      >
        <div className="mx-auto mb-4 h-[5px] w-11 rounded-full bg-white/25 lg:hidden" />
        {children}
      </div>
    </div>,
    document.body,
  )
}

export function SheetHeader({ icon: Icon = Trash2, title, text }: { icon?: LucideIcon; title: string; text: string }) {
  return (
    <div className="flex items-center gap-3.5 lg:gap-3">
      <Icon className="size-7 shrink-0 text-rose-300 lg:size-5" />
      <div className="min-w-0">
        <h2 id="confirm-sheet-title" className="text-lg font-extrabold lg:text-[15px]">
          {title}
        </h2>
        <p id="confirm-sheet-text" className="mt-0.5 text-[13px] text-white/60 lg:text-xs">
          {text}
        </p>
      </div>
    </div>
  )
}

/** Botão vermelho + "Cancelar" (no computador lado a lado, com o vermelho à direita). */
export function SheetButtons({ confirmLabel, cancelLabel = 'Cancelar', busy = false, disabled = false, onConfirm, onCancel, cancelRef }: {
  confirmLabel: string
  cancelLabel?: string
  busy?: boolean
  disabled?: boolean
  onConfirm(): void
  onCancel(): void
  cancelRef?: RefObject<HTMLButtonElement | null>
}) {
  return (
    <div className="mt-5 grid gap-2.5 lg:mt-4 lg:grid-cols-2 lg:gap-2">
      <button
        type="button"
        onClick={onConfirm}
        disabled={busy || disabled}
        className="flex h-12 items-center justify-center gap-2 rounded-full bg-linear-to-r from-rose-600 to-rose-500 text-[15px] font-extrabold shadow-lg shadow-rose-500/30 hover:from-rose-500 hover:to-rose-400 disabled:opacity-60 lg:order-2 lg:h-9 lg:text-sm"
      >
        {busy && <LoaderCircle className="size-4 animate-spin" />}
        {confirmLabel}
      </button>
      <button
        ref={cancelRef}
        type="button"
        onClick={onCancel}
        disabled={busy}
        className="h-12 rounded-full border border-white/16 bg-white/8 text-[15px] font-extrabold hover:bg-white/14 disabled:opacity-50 lg:order-1 lg:h-9 lg:text-sm"
      >
        {cancelLabel}
      </button>
    </div>
  )
}
