import { useRef, useState, type ReactNode } from 'react'

/** Transparência de cada cartão conforme a distância do que está "em foco" (o primeiro lugar da fileira). */
function opacityAt(distance: number) {
  if (distance === 0) return 1
  if (distance < 0) return 0 // os que já passaram (à esquerda) somem
  return Math.max(0.06, 0.42 - (distance - 1) * 0.15)
}

/** Lugares tracejados depois dos cartões (o "espaço para os próximos"). */
const PLACEHOLDER = 'border border-dashed border-white/20 bg-white/[0.03]'

/**
 * Fileira que rola para o lado com UM lugar em foco: só o cartão no primeiro lugar fica inteiro e dá
 * para clicar; os próximos vão ficando invisíveis e os que já passaram somem. Rolando, o próximo
 * chega ao primeiro lugar e aparece; voltando, o anterior reaparece e este some de novo.
 * Sem painel nem desfoque em volta: aparece o fundo da página.
 */
export function FocusStrip<T>({ items, getKey, children, minSlots = 4 }: {
  items: T[]
  getKey(item: T): string
  /** Desenha um cartão (o tamanho é dado pela fileira). */
  children(item: T): ReactNode
  /** Com poucos cartões, completa com lugares tracejados até este total. */
  minSlots?: number
}) {
  const [active, setActive] = useState(0)
  const first = useRef<HTMLDivElement>(null)
  const placeholders = Math.max(0, minSlots - items.length)

  function onScroll(event: React.UIEvent<HTMLDivElement>) {
    const step = (first.current?.offsetWidth ?? 1) + 12 // largura do cartão + espaço entre eles
    setActive(Math.min(items.length - 1, Math.max(0, Math.round(event.currentTarget.scrollLeft / step))))
  }

  const slot = 'aspect-[4/5] w-32 shrink-0 lg:w-36'
  return (
    <div onScroll={onScroll} className="no-scrollbar -mx-1 flex snap-x snap-mandatory gap-3 overflow-x-auto px-1 pb-1">
      {items.map((item, i) => (
        <div
          key={getKey(item)}
          ref={i === 0 ? first : undefined}
          // Fora do primeiro lugar: não dá para clicar nem chegar pelo teclado (inert).
          inert={i !== active}
          className={`${slot} snap-start transition-opacity duration-300`}
          style={{ opacity: opacityAt(i - active) }}
        >
          {children(item)}
        </div>
      ))}
      {Array.from({ length: placeholders }, (_, i) => (
        <div
          key={`vago-${i}`}
          aria-hidden="true"
          className={`${slot} rounded-3xl transition-opacity duration-300 ${PLACEHOLDER}`}
          style={{ opacity: opacityAt(items.length + i - active) }}
        />
      ))}
      {/* Folga no fim: o último cartão também consegue chegar ao primeiro lugar */}
      <div aria-hidden="true" className="w-[calc(100%-8.75rem)] shrink-0 lg:w-[calc(100%-9.75rem)]" />
    </div>
  )
}
