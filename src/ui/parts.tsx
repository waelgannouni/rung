import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { parseDecimal } from '../logic/weights'
import { Icon, type IconName } from './icons'
import { go } from './router'

/** Bottom sheet on the native dialog element: focus trap, Escape and backdrop come for free. */
export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  const id = useId()
  useEffect(() => {
    const d = ref.current!
    d.showModal()
    return () => d.close()
  }, [])
  return (
    <dialog ref={ref} className="sheet" aria-labelledby={id} onCancel={(e) => { e.preventDefault(); onClose() }}
      onClick={(e) => { if (e.target === ref.current) onClose() }}>
      <div className="sheet-in">
        <header className="sheet-head">
          <h2 id={id}>{title}</h2>
          <IconButton icon="close" label="Close" onClick={onClose} />
        </header>
        {children}
      </div>
    </dialog>
  )
}

export function IconButton({ icon, label, onClick, disabled, className = '' }:
  { icon: IconName; label: string; onClick: () => void; disabled?: boolean; className?: string }) {
  return <button type="button" className={`icon-btn ${className}`} aria-label={label} onClick={onClick} disabled={disabled}><Icon name={icon} /></button>
}

export function Page({ title, back, children, day }: { title: string; back?: string; children: ReactNode; day?: string }) {
  return (
    <main className="page" data-day={day}>
      <header className="page-head">
        {back && <IconButton icon="left" label="Back" onClick={() => go(back)} />}
        <h1>{title}</h1>
      </header>
      {children}
    </main>
  )
}

/** Big number with - and + underneath, and a numeric keypad when tapped. */
export function Stepper({ label, unit, value, step, onChange, placeholder = '0', decimal, hint }: {
  label: string; unit?: string; value: number | null; step: number; onChange: (n: number | null) => void
  placeholder?: string; decimal?: boolean; hint?: boolean
}) {
  const [text, setText] = useState<string | null>(null)
  const id = useId()
  const nudge = (dir: number) => {
    setText(null)
    const base = value ?? (Number(placeholder) || 0)
    onChange(Math.max(0, Math.min(9999, Math.round((base + dir * step) * 1000) / 1000)))
  }
  return (
    <div className={`stepper ${hint ? 'needs' : ''}`}>
      <label htmlFor={id}>{label}{unit && <span> {unit}</span>}</label>
      <input id={id} type="text" inputMode={decimal ? 'decimal' : 'numeric'} autoComplete="off" enterKeyHint="done" maxLength={6}
        value={text ?? value ?? ''} placeholder={placeholder}
        onFocus={(e) => { setText(value === null ? '' : String(value)); const el = e.target; requestAnimationFrame(() => el.select()) }}
        onChange={(e) => {
          const t = e.target.value
          setText(t)
          if (!t.trim()) onChange(null)
          else {
            const n = parseDecimal(t)
            if (n !== null) onChange(decimal ? n : Math.round(n))
          }
        }}
        onBlur={() => setText(null)}
        onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur() }} />
      <div className="stepper-btns">
        <button type="button" aria-label={`Less ${label.toLowerCase()}`} onClick={() => nudge(-1)}><Icon name="minus" /></button>
        <button type="button" aria-label={`More ${label.toLowerCase()}`} onClick={() => nudge(1)}><Icon name="plus" /></button>
      </div>
    </div>
  )
}

export function Choice<T extends string | number>({ label, value, options, onChange, hideLabel }: {
  label: string; value: T | null | undefined; options: { value: T; label: string }[]; onChange: (v: T) => void; hideLabel?: boolean
}) {
  return (
    <div className="choice" role="group" aria-label={label}>
      {!hideLabel && <span className="choice-label" aria-hidden="true">{label}</span>}
      <div className="choice-row">
        {options.map((o) => (
          <button type="button" key={o.value} aria-pressed={value === o.value} onClick={() => onChange(o.value)}>{o.label}</button>
        ))}
      </div>
    </div>
  )
}

export const Empty = ({ title, children }: { title: string; children: ReactNode }) => (
  <div className="empty"><Rungs count={4} done={0} /><strong>{title}</strong><p>{children}</p></div>
)

/** The app's mark: ladder rungs that fill up. Decorative, the text beside it carries the meaning. */
export const Rungs = ({ count, done }: { count: number; done: number }) => (
  <span className="rungs" aria-hidden="true">{Array.from({ length: count }, (_, i) => <i key={i} className={i < done ? 'on' : ''} />)}</span>
)

export const CheckRow = ({ name, dose, on, toggle }: { name: string; dose: string; on: boolean; toggle: () => void }) => (
  <li><button type="button" role="checkbox" aria-checked={on} onClick={toggle}>
    <span className="tick">{on && <Icon name="check" size={20} />}</span><span>{name}</span><b>{dose}</b></button></li>
)

export const Switch = ({ title, hint, on, onChange }: { title: string; hint?: string; on: boolean; onChange: (v: boolean) => void }) => (
  <label className="switch"><span><b>{title}</b>{hint && <small>{hint}</small>}</span>
    <input type="checkbox" role="switch" checked={on} onChange={(e) => onChange(e.target.checked)} /></label>
)

export const HeavyLegs = ({ on, onChange }: { on: boolean; onChange: (v: boolean) => void }) => (
  <Switch title="Legs still heavy?" hint="Hides swings and deadlift today" on={on} onChange={onChange} />
)
