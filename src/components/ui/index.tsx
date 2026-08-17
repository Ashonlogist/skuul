import { type ReactNode, type ButtonHTMLAttributes, type InputHTMLAttributes, type TextareaHTMLAttributes, type SelectHTMLAttributes, type CSSProperties, useEffect } from 'react'
import { create } from 'zustand'
import { initials } from '../../lib/utils'

// ----------------------------- Icons ----------------------------------------
export type IconName =
  | 'home' | 'courses' | 'homework' | 'classrooms' | 'reels' | 'live' | 'posts' | 'research'
  | 'tests' | 'marketplace' | 'schools' | 'clubs' | 'competitions' | 'news' | 'events' | 'profile'
  | 'guardian' | 'notifications' | 'search' | 'plus' | 'back' | 'close' | 'share' | 'like' | 'comment'
  | 'follow' | 'check' | 'chevron' | 'star' | 'play' | 'pause' | 'mute' | 'audio' | 'whiteboard'
  | 'send' | 'settings' | 'logout' | 'lock' | 'shield' | 'money' | 'users' | 'flag' | 'download'
  | 'book' | 'video' | 'camera' | 'pen' | 'text' | 'eraser' | 'undo' | 'clock' | 'calendar'
  | 'menu' | 'warning' | 'pin' | 'spark' | 'auntie' | 'globe' | 'trophy'
  | 'sun' | 'moon' | 'zap' | 'leaderboards' | 'payments'

const paths: Record<IconName, ReactNode> = {
  home: <path d="M3 10.5 12 3l9 7.5V21a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z" />,
  courses: <path d="M12 4 2 9l10 5 10-5zM6 13.5V18c0 1.5 3 2.5 6 2.5s6-1 6-2.5v-4.5M22 9v6" />,
  homework: <path d="M9 5H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-4M9 5a3 3 0 0 1 6 0M9 5a3 3 0 0 0 6 0M7 12h10M7 16h6" />,
  classrooms: <path d="M2 20h20M4 20V9l8-6 8 6v11M9 20v-6h6v6M9 11h.01M15 11h.01" />,
  reels: <path d="M2 7a3 3 0 0 1 3-3h14a3 3 0 0 1 3 3v10a3 3 0 0 1-3 3H5a3 3 0 0 1-3-3zM2 9h20M7 2v4M12 2v4M17 2v4M10.5 12.5l5 2.5-5 2.5z" />,
  live: <path d="M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM5 5a10 10 0 0 1 14 0M2 8a14 14 0 0 1 20 0" />,
  posts: <path d="M3 21h18M4 18h16l-3-9H7zM9 9V6a3 3 0 0 1 6 0v3" />,
  research: <path d="M21 21l-4.3-4.3M10 18a8 8 0 1 1 8-8 8 8 0 0 1-8 8zM14 10h-8M14 14H6" />,
  tests: <path d="M8 3h8a2 2 0 0 1 2 2v16l-6-3-6 3V5a2 2 0 0 1 2-2zM12 8v4M10 12h4" />,
  marketplace: <path d="M6 2h12l2 6a3 3 0 0 1-6 0 3 3 0 0 1-6 0 3 3 0 0 1-6 0zM7 10v10a1 1 0 0 0 1 1h8a1 1 0 0 0 1-1V10M10 15h4" />,
  schools: <path d="M12 3 2 8l10 5 10-5zM4 10v6a8 8 0 0 0 16 0v-6" />,
  clubs: <path d="M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 20c0-4 3.6-7 8-7s8 3 8 7" />,
  competitions: <path d="M8 21h8M12 17v4M7 4h10v4a5 5 0 0 1-10 0zM5 5H3a2 2 0 0 0 0 4h4M19 5h2a2 2 0 0 1 0 4h-4M12 8v4a4 4 0 0 0 4 4" />,
  news: <path d="M4 5h16v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2zM8 9h8M8 13h8M8 17h5" />,
  events: <path d="M6 2v4M18 2v4M4 8h16M4 6a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2zM9 15h6M12 12v6" />,
  profile: <path d="M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 20c0-4 4-6 8-6s8 2 8 6" />,
  guardian: <path d="M12 3l8 4v5c0 5-3.5 8-8 9-4.5-1-8-4-8-9V7zM9 12l2 2 4-4" />,
  notifications: <path d="M6 9a6 6 0 0 1 12 0c0 5 2 6 2 6H4s2-1 2-6M10 20a2 2 0 0 0 4 0" />,
  search: <path d="M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM21 21l-5-5" />,
  plus: <path d="M12 5v14M5 12h14" />,
  back: <path d="M15 5l-7 7 7 7" />,
  close: <path d="M6 6l12 12M18 6L6 18" />,
  share: <path d="M14 6l6 6-6 6M4 12h15M4 18h0" />,
  like: <path d="M20.8 5.6a5 5 0 0 0-7 0L12 7.4l-1.8-1.8a5 5 0 0 0-7 7L12 21l8.8-8.4a5 5 0 0 0 0-7z" />,
  comment: <path d="M21 11.5a8 8 0 0 1-8 8H5l-2 2V11.5a8 8 0 0 1 8-8h2a8 8 0 0 1 8 8z" />,
  follow: <path d="M12 5a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM4 20c0-4 3.6-7 8-7s8 3 8 7" />,
  check: <path d="M4 12l5 5L20 7" />,
  chevron: <path d="M9 5l7 7-7 7" />,
  star: <path d="M12 3l2.7 5.6 6 .8-4.4 4.2 1.1 6-5.4-2.9-5.4 2.9 1.1-6L3.3 9.4l6-.8z" />,
  play: <path d="M7 4l13 8-13 8z" />,
  pause: <path d="M7 4h4v16H7zM13 4h4v16h-4z" />,
  mute: <path d="M4 9v6h4l5 4V5L8 9zM16 9l5 6M21 9l-5 6" />,
  audio: <path d="M4 9v6h4l5 4V5L8 9zM17 9a4 4 0 0 1 0 6M19 6a8 8 0 0 1 0 12" />,
  whiteboard: <path d="M4 20h16M4 4h16v12H4zM8 15l4-6 3 4 2-3" />,
  send: <path d="M3 11l18-8-7 18-2-7zM3 11l9 3" />,
  settings: <path d="M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19 12a7 7 0 0 0-.1-1.2l2-1.5-2-3.5-2.4 1a7 7 0 0 0-2-1.2L14 3h-4l-.5 2.6a7 7 0 0 0-2 1.2l-2.4-1-2 3.5 2 1.5a7 7 0 0 0 0 2.4l-2 1.5 2 3.5 2.4-1a7 7 0 0 0 2 1.2L10 21h4l.5-2.6a7 7 0 0 0 2-1.2l2.4 1 2-3.5-2-1.5a7 7 0 0 0 .1-1.2z" />,
  logout: <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9" />,
  lock: <path d="M5 11h14a1 1 0 0 1 1 1v8a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1v-8a1 1 0 0 1 1-1zM8 11V7a4 4 0 0 1 8 0v4" />,
  shield: <path d="M12 3l8 4v5c0 5-3.5 8-8 9-4.5-1-8-4-8-9V7z" />,
  money: <path d="M2 7h20v10H2zM12 14a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM6 11h.01M18 13h.01" />,
  users: <path d="M16 20v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM22 20v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8" />,
  flag: <path d="M5 21V4M5 4h13l-2.5 3L18 10H5" />,
  download: <path d="M12 3v12M7 10l5 5 5-5M4 21h16" />,
  book: <path d="M12 6c-2-1.5-5-1.5-8 0v14c3-1.5 6-1.5 8 0 2-1.5 5-1.5 8 0V6c-3-1.5-6-1.5-8 0zM12 6v14" />,
  video: <path d="M3 5h12a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2zM17 10l5-3v10l-5-3" />,
  camera: <path d="M4 7h3l2-3h6l2 3h3a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1zM12 17a4 4 0 1 0 0-8 4 4 0 0 0 0 8z" />,
  pen: <path d="M17 3l4 4L8 20l-5 1 1-5z" />,
  text: <path d="M4 6V4h16v2M12 4v16M9 20h6" />,
  eraser: <path d="M21 21H8L2 15l7-7 12 12zM10 6l8 8M16 2l6 6-4 4-6-6z" />,
  undo: <path d="M9 14L4 9l5-5M4 9h11a6 6 0 0 1 0 12h-3" />,
  clock: <path d="M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3 3" />,
  calendar: <path d="M6 2v4M18 2v4M4 8h16M4 6a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2zM8 12h.01M12 12h.01M16 12h.01M8 16h.01M12 16h.01" />,
  menu: <path d="M4 6h16M4 12h16M4 18h16" />,
  warning: <path d="M12 3l10 18H2zM12 10v5M12 18h.01" />,
  pin: <path d="M12 2l7 7-3 3-4 9-4-9-3-3z" />,
  spark: <path d="M12 2l2 6 6 2-6 2-2 6-2-6-6-2 6-2zM19 17l1 3 3 1-3 1-1 3-1-3-3-1 3-1z" />,
  auntie: <path d="M12 3a6 6 0 0 0-6 6v2a2 2 0 0 1 2 2v6a2 2 0 0 0 2 2h4a2 2 0 0 0 2-2v-6a2 2 0 0 1 2-2V9a6 6 0 0 0-6-6zM12 3v-1M10 3v1M12 6v2" />,
  globe: <path d="M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM3 12h18M12 3a15 15 0 0 1 0 18M12 3a15 15 0 0 0 0 18" />,
  trophy: <path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0zM7 6H4a2 2 0 0 0 0 4h3M17 6h3a2 2 0 0 1 0 4h-3" />,
  leaderboards: <path d="M8 21h8M12 17v4M7 4h10v4a5 5 0 0 1-10 0zM12 8v4M9 10h6M4 12h2M18 12h2" />,
  payments: <path d="M3 10V6a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v4M3 10h18M3 10v8a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-8M7 15h.01M17 15h.01" />,
  sun: <path d="M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10zM12 1v2M12 21v2M4.22 4.22l1.42 1.42M18.36 18.36l1.42 1.42M1 12h2M21 12h2M4.22 19.78l1.42-1.42M18.36 5.64l1.42-1.42" />,
  moon: <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />,
  zap: <path d="M13 2L3 14h9l-1 8 10-12h-9l1-8z" />,
}

export function Icon({ name, size = 22, className = '' }: { name: IconName; size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      {paths[name]}
    </svg>
  )
}

// ----------------------------- Primitives -----------------------------------

export function Button({
  variant = 'primary', size = 'md', full, children, icon, ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'secondary' | 'ghost' | 'danger' | 'success' | 'outline'; size?: 'sm' | 'md' | 'lg'; full?: boolean; icon?: IconName }) {
  return (
    <button
      {...rest}
      className={`btn btn-${variant} btn-${size} ${full ? 'btn-full' : ''} ${rest.className ?? ''}`}
    >
      {icon && <Icon name={icon} size={size === 'sm' ? 16 : size === 'lg' ? 24 : 18} />}
      {children}
    </button>
  )
}

export function Input({ icon, label, hint, ...rest }: InputHTMLAttributes<HTMLInputElement> & { icon?: IconName; label?: string; hint?: string }) {
  return (
    <label className="field">
      {label && <span className="field-label">{label}</span>}
      <span className="field-control">
        {icon && <Icon name={icon} size={18} className="field-icon" />}
        <input {...rest} className="field-input" />
      </span>
      {hint && <span className="field-hint">{hint}</span>}
    </label>
  )
}

export function Textarea({ label, ...rest }: TextareaHTMLAttributes<HTMLTextAreaElement> & { label?: string }) {
  return (
    <label className="field">
      {label && <span className="field-label">{label}</span>}
      <textarea {...rest} className="field-input field-textarea" />
    </label>
  )
}

export function Select({ label, children, ...rest }: SelectHTMLAttributes<HTMLSelectElement> & { label?: string }) {
  return (
    <label className="field">
      {label && <span className="field-label">{label}</span>}
      <select {...rest} className="field-input">
        {children}
      </select>
    </label>
  )
}

export function Card({ children, className = '', onClick, style }: { children: ReactNode; className?: string; onClick?: () => void; style?: CSSProperties }) {
  return (
    <div className={`card ${onClick ? 'card-tappable' : ''} ${className}`} onClick={onClick} role={onClick ? 'button' : undefined} tabIndex={onClick ? 0 : undefined} style={style}>
      {children}
    </div>
  )
}

export function Badge({ children, tone = 'neutral' }: { children: ReactNode; tone?: 'neutral' | 'success' | 'danger' | 'warn' | 'info' | 'gold' }) {
  return <span className={`badge badge-${tone}`}>{children}</span>
}

export function Spinner({ label }: { label?: string }) {
  return (
    <div className="spinner-wrap">
      <span className="spinner" />
      {label && <span className="spinner-label">{label}</span>}
    </div>
  )
}

export function EmptyState({ icon, title, body, action }: { icon: IconName; title: string; body?: string; action?: ReactNode }) {
  return (
    <div className="empty-state">
      <span className="empty-icon"><Icon name={icon} size={34} /></span>
      <h3>{title}</h3>
      {body && <p>{body}</p>}
      {action && <div className="empty-action">{action}</div>}
    </div>
  )
}

export function Avatar({ name, url, size = 40 }: { name: string; url?: string; size?: number }) {
  if (url) return <img src={url} alt={name} width={size} height={size} className="avatar" style={{ width: size, height: size }} />
  return <span className="avatar avatar-fallback" style={{ width: size, height: size, fontSize: size * 0.38 }}>{initials(name)}</span>
}

export function ProgressBar({ value, tone = 'primary' }: { value: number; tone?: 'primary' | 'success' }) {
  return (
    <div className="progress-track">
      <div className={`progress-fill progress-${tone}`} style={{ width: `${Math.max(0, Math.min(100, value))}%` }} />
    </div>
  )
}

export function SegmentedControl<T extends string>({ options, value, onChange }: { options: { value: T; label: string }[]; value: T; onChange: (v: T) => void }) {
  return (
    <div className="segmented">
      {options.map((o) => (
        <button key={o.value} className={`segmented-btn ${value === o.value ? 'segmented-active' : ''}`} onClick={() => onChange(o.value)}>
          {o.label}
        </button>
      ))}
    </div>
  )
}

// ----------------------------- Modal / sheet --------------------------------
export function Sheet({ open, onClose, title, children }: { open: boolean; onClose: () => void; title?: string; children: ReactNode }) {
  useEffect(() => {
    if (open) document.body.classList.add('no-scroll')
    else document.body.classList.remove('no-scroll')
    return () => document.body.classList.remove('no-scroll')
  }, [open])

  if (!open) return null
  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="sheet" onClick={(e) => e.stopPropagation()}>
        <div className="sheet-handle" />
        {title && (
          <div className="sheet-header">
            <h3>{title}</h3>
            <button className="icon-btn" onClick={onClose} aria-label="Close"><Icon name="close" size={20} /></button>
          </div>
        )}
        <div className="sheet-body">{children}</div>
      </div>
    </div>
  )
}

// ----------------------------- Toast system ---------------------------------
interface ToastItem { id: number; message: string; tone: 'info' | 'success' | 'error' }

let toastId = 0
const useToasts = create<{ toasts: ToastItem[]; push: (message: string, tone: ToastItem['tone']) => void; dismiss: (id: number) => void }>((set) => ({
  toasts: [],
  push: (message, tone) => {
    const id = ++toastId
    set((s) => ({ toasts: [...s.toasts, { id, message, tone }] }))
    setTimeout(() => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })), 4200)
  },
  dismiss: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
}))

export function toast(message: string, tone: ToastItem['tone'] = 'info') {
  useToasts.getState().push(message, tone)
}

export function ToastHost() {
  const toasts = useToasts((s) => s.toasts)
  const dismiss = useToasts((s) => s.dismiss)
  return (
    <div className="toast-host">
      {toasts.map((t) => (
        <button key={t.id} className={`toast toast-${t.tone}`} onClick={() => dismiss(t.id)}>
          {t.message}
        </button>
      ))}
    </div>
  )
}
