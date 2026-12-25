import { useEffect, useRef, type ReactNode } from 'react'

const FOCUSABLE = 'input:not([type=hidden]):not([disabled]),select:not([disabled]),textarea:not([disabled]),button:not([disabled]),a[href]'

/** Dialog overlay: Esc closes it, Tab stays inside, focus returns where it was. */
export default function Modal({ label, onClose, children }: {
  label: string; onClose: () => void; children: ReactNode
}) {
  const ref     = useRef<HTMLDivElement>(null)
  const closeFn = useRef(onClose)
  closeFn.current = onClose

  useEffect(() => {
    const box      = ref.current!
    const previous = document.activeElement as HTMLElement | null
    const items    = () => [...box.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(el => el.offsetParent !== null)
    ;(box.querySelector<HTMLElement>('input:not([type=file]),select,textarea') ?? items()[0])?.focus()

    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') { e.stopPropagation(); closeFn.current(); return }
      if (e.key !== 'Tab') return
      const list = items()
      if (list.length === 0) return
      const first = list[0], last = list[list.length - 1]
      if (e.shiftKey && document.activeElement === first)      { e.preventDefault(); last.focus() }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus() }
    }
    box.addEventListener('keydown', onKey)
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      box.removeEventListener('keydown', onKey)
      document.body.style.overflow = overflow
      previous?.focus?.()
    }
  }, [])

  return (
    <div ref={ref} role="dialog" aria-modal="true" aria-label={label}
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4"
      style={{ background: 'rgba(3,7,18,0.72)' }}>
      {children}
    </div>
  )
}
