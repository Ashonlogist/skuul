import React, { useEffect } from 'react'
import { Loader2, Moon, Sun, X, AlertTriangle, RefreshCw } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { avatarColor, cn, getInitials } from '../../lib/utils'

/* ---------------- BrandLogo ---------------- */
export function BrandLogo({ compact = false }: { compact?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2.5 select-none">
      <span className="w-8 h-8 rounded-xl bg-[#1a4f8a] flex items-center justify-center shadow-sm shrink-0">
        <svg viewBox="0 0 32 32" className="w-5 h-5" fill="none" aria-hidden="true">
          <path
            d="M6 10C9.5 8.2 13.5 8.8 16 11.2C18.5 8.8 22.5 8.2 26 10V23.5C22.5 21.7 18.5 22.3 16 24.7C13.5 22.3 9.5 21.7 6 23.5V10Z"
            stroke="#f7f4ee"
            strokeWidth="2.1"
            strokeLinejoin="round"
          />
          <path d="M16 11.2V24.7" stroke="#f7f4ee" strokeWidth="1.9" strokeLinecap="round" />
          <circle cx="16" cy="6.2" r="2.1" fill="#d48f2a" />
        </svg>
      </span>
      {!compact && (
        <span className="font-bold tracking-tight text-lg text-ink leading-none">
          Skuul
        </span>
      )}
    </span>
  )
}

/* ---------------- ThemeToggle ---------------- */
export function ThemeToggle({ className }: { className?: string }) {
  const { isDark, toggleTheme } = useAuth()
  return (
    <button
      type="button"
      onClick={toggleTheme}
      title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
      aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
      className={cn(
        'w-9 h-9 rounded-full border border-line bg-surface hover:bg-surface2 flex items-center justify-center text-ink transition-colors',
        className
      )}
    >
      {isDark ? <Sun className="w-4 h-4 text-gold" /> : <Moon className="w-4 h-4 text-brand" />}
    </button>
  )
}

/* ---------------- Button ---------------- */
export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'ghost' | 'outline' | 'danger' | 'gold'
  size?: 'xs' | 'sm' | 'md' | 'lg'
  full?: boolean
  loading?: boolean
}

export function Button({
  children,
  variant = 'primary',
  size = 'md',
  full = false,
  loading = false,
  className,
  disabled,
  type = 'button',
  ...rest
}: ButtonProps) {
  const variants: Record<string, string> = {
    primary: 'bg-brand text-white hover:bg-brand-hover shadow-sm',
    secondary: 'bg-surface2 text-ink hover:bg-line/70',
    ghost: 'bg-transparent text-ink hover:bg-surface2',
    outline: 'bg-transparent text-ink border border-line hover:bg-surface2',
    danger: 'bg-red-600 text-white hover:bg-red-700',
    gold: 'bg-gold text-[#142030] hover:opacity-90 shadow-sm',
  }
  const sizes: Record<string, string> = {
    xs: 'px-2.5 py-1 text-xs rounded-lg',
    sm: 'px-3.5 py-1.5 text-sm rounded-xl',
    md: 'px-4.5 py-2.5 text-sm rounded-xl px-5',
    lg: 'px-6 py-3 text-base rounded-xl',
  }
  return (
    <button
      type={type}
      disabled={disabled || loading}
      className={cn(
        'inline-flex items-center justify-center gap-2 font-semibold transition-all active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed disabled:active:scale-100',
        full ? 'w-full' : 'w-auto',
        variants[variant],
        sizes[size],
        className
      )}
      {...rest}
    >
      {loading && <Loader2 className="w-4 h-4 animate-spin" />}
      {children}
    </button>
  )
}

/* ---------------- Card ---------------- */
export function Card({
  children,
  className,
  hover = false,
  onClick,
}: {
  children: React.ReactNode
  className?: string
  hover?: boolean
  onClick?: () => void
}) {
  return (
    <div
      onClick={onClick}
      className={cn(
        'skuul-card p-5',
        hover && 'transition-all hover:border-brand/40 hover:shadow-elevated cursor-pointer',
        className
      )}
    >
      {children}
    </div>
  )
}

/* ---------------- Badge ---------------- */
export function Badge({
  children,
  tone = 'neutral',
  className,
}: {
  children: React.ReactNode
  tone?: 'neutral' | 'brand' | 'gold' | 'green' | 'red'
  className?: string
}) {
  const tones: Record<string, string> = {
    neutral: 'bg-surface2 text-muted border border-line',
    brand: 'bg-brand-soft text-brand border border-brand/20',
    gold: 'bg-gold-soft text-[#9a6310] dark:text-gold border border-gold/25',
    green: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-accent border border-emerald-500/20',
    red: 'bg-red-500/10 text-red-700 dark:text-red-400 border border-red-500/20',
  }
  return (
    <span className={cn('skuul-pill whitespace-nowrap', tones[tone], className)}>
      {children}
    </span>
  )
}

/* ---------------- Form Controls ---------------- */
export function Label({ children, className, htmlFor }: { children: React.ReactNode; className?: string; htmlFor?: string }) {
  return (
    <label htmlFor={htmlFor} className={cn('block text-xs font-semibold text-muted mb-1.5', className)}>
      {children}
    </label>
  )
}

export const Input = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(
  ({ className, ...props }, ref) => (
    <input
      ref={ref}
      className={cn(
        'w-full rounded-xl border border-line bg-bg px-3.5 py-2.5 text-sm text-ink placeholder:text-muted/65 focus:outline-none focus:border-brand focus:ring-2 focus:ring-brand/15 transition',
        className
      )}
      {...props}
    />
  )
)
Input.displayName = 'Input'

export const Textarea = React.forwardRef<HTMLTextAreaElement, React.TextareaHTMLAttributes<HTMLTextAreaElement>>(
  ({ className, ...props }, ref) => (
    <textarea
      ref={ref}
      className={cn(
        'w-full rounded-xl border border-line bg-bg px-3.5 py-2.5 text-sm text-ink placeholder:text-muted/65 focus:outline-none focus:border-brand focus:ring-2 focus:ring-brand/15 transition resize-y',
        className
      )}
      {...props}
    />
  )
)
Textarea.displayName = 'Textarea'

export const Select = React.forwardRef<HTMLSelectElement, React.SelectHTMLAttributes<HTMLSelectElement>>(
  ({ className, children, ...props }, ref) => (
    <select
      ref={ref}
      className={cn(
        'w-full rounded-xl border border-line bg-bg px-3.5 py-2.5 text-sm text-ink focus:outline-none focus:border-brand focus:ring-2 focus:ring-brand/15 transition',
        className
      )}
      {...props}
    >
      {children}
    </select>
  )
)
Select.displayName = 'Select'

/* ---------------- Avatar ---------------- */
export function Avatar({
  name,
  src,
  size = 'md',
  className,
}: {
  name?: string | null
  src?: string | null
  size?: 'sm' | 'md' | 'lg' | 'xl'
  className?: string
}) {
  const sizes: Record<string, string> = {
    sm: 'w-8 h-8 text-xs',
    md: 'w-10 h-10 text-sm',
    lg: 'w-12 h-12 text-base',
    xl: 'w-16 h-16 text-xl',
  }
  if (src) {
    return (
      <img
        src={src}
        alt={name || 'Avatar'}
        className={cn('rounded-full object-cover border border-line shrink-0', sizes[size], className)}
      />
    )
  }
  return (
    <span
      className={cn(
        'rounded-full inline-flex items-center justify-center font-bold shrink-0 select-none',
        avatarColor(name),
        sizes[size],
        className
      )}
    >
      {getInitials(name)}
    </span>
  )
}

/* ---------------- Modal ---------------- */
export function Modal({
  open,
  onClose,
  title,
  subtitle,
  children,
  maxWidth = 'max-w-lg',
}: {
  open: boolean
  onClose: () => void
  title: string
  subtitle?: string
  children: React.ReactNode
  maxWidth?: string
}) {
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  if (!open) return null
  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="absolute inset-0 bg-[#0c1118]/60 backdrop-blur-[2px]" onClick={onClose} />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={cn(
          'relative z-10 w-full bg-surface border border-line rounded-t-3xl sm:rounded-2xl shadow-elevated max-h-[90vh] flex flex-col overflow-hidden',
          maxWidth
        )}
      >
        <div className="flex items-start justify-between gap-4 px-5 py-4 border-b border-line">
          <div>
            <h3 className="text-base font-bold text-ink">{title}</h3>
            {subtitle && <p className="text-xs text-muted mt-0.5">{subtitle}</p>}
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-lg hover:bg-surface2 flex items-center justify-center text-muted hover:text-ink transition-colors"
            aria-label="Close dialog"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-5 overflow-y-auto">{children}</div>
      </div>
    </div>
  )
}

/* ---------------- Tabs ---------------- */
export function Tabs<T extends string>({
  tabs,
  value,
  onChange,
  className,
}: {
  tabs: ReadonlyArray<{ id: T; label: string; count?: number }>
  value: T
  onChange: (id: any) => void
  className?: string
}) {
  return (
    <div className={cn('inline-flex items-center gap-1 p-1 rounded-xl bg-surface2 border border-line overflow-x-auto max-w-full scrollbar-none', className)}>
      {tabs.map((t) => (
        <button
          key={t.id}
          type="button"
          onClick={() => onChange(t.id)}
          className={cn(
            'px-3.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-all inline-flex items-center gap-1.5',
            value === t.id
              ? 'bg-surface text-ink shadow-sm'
              : 'text-muted hover:text-ink'
          )}
        >
          {t.label}
          {t.count !== undefined && (
            <span className={cn('px-1.5 py-0.5 rounded-full text-[10px]', value === t.id ? 'bg-brand-soft text-brand' : 'bg-line/70 text-muted')}>
              {t.count}
            </span>
          )}
        </button>
      ))}
    </div>
  )
}

/* ---------------- ProgressBar ---------------- */
export function ProgressBar({ value, className }: { value: number; className?: string }) {
  const pct = Math.max(0, Math.min(100, value))
  return (
    <div className={cn('w-full h-2 rounded-full bg-surface2 overflow-hidden', className)}>
      <div
        className="h-full rounded-full bg-brand transition-all duration-300"
        style={{ width: `${pct}%` }}
      />
    </div>
  )
}

/* ---------------- StatCard ---------------- */
export function StatCard({
  label,
  value,
  hint,
  icon: Icon,
  tone = 'brand',
}: {
  label: string
  value: string | number
  hint?: string
  icon: React.ComponentType<{ className?: string }>
  tone?: 'brand' | 'gold' | 'green'
}) {
  const toneCls =
    tone === 'gold'
      ? 'bg-gold-soft text-[#9a6310] dark:text-gold'
      : tone === 'green'
        ? 'bg-emerald-500/10 text-emerald-accent'
        : 'bg-brand-soft text-brand'
  return (
    <Card className="p-4 flex items-start justify-between gap-3">
      <div className="min-w-0">
        <p className="text-xs font-medium text-muted truncate">{label}</p>
        <p className="text-2xl font-bold tracking-tight text-ink mt-1 truncate">{value}</p>
        {hint && <p className="text-[11px] text-muted mt-1 truncate">{hint}</p>}
      </div>
      <div className={cn('w-10 h-10 rounded-xl flex items-center justify-center shrink-0', toneCls)}>
        <Icon className="w-5 h-5" />
      </div>
    </Card>
  )
}

/* ---------------- PageHeader ---------------- */
export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
}: {
  eyebrow?: string
  title: string
  description?: string
  actions?: React.ReactNode
}) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
      <div className="min-w-0">
        {eyebrow && (
          <p className="text-[11px] font-bold uppercase tracking-wider text-brand mb-1">{eyebrow}</p>
        )}
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-ink">{title}</h1>
        {description && <p className="text-sm text-muted mt-1 max-w-2xl">{description}</p>}
      </div>
      {actions && <div className="flex items-center gap-2 shrink-0 flex-wrap">{actions}</div>}
    </div>
  )
}

/* ---------------- EmptyState ---------------- */
export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
}: {
  icon: React.ComponentType<{ className?: string }>
  title: string
  description: string
  action?: React.ReactNode
}) {
  return (
    <div className="skuul-card p-10 text-center flex flex-col items-center justify-center">
      <div className="w-12 h-12 rounded-2xl bg-brand-soft text-brand flex items-center justify-center mb-3">
        <Icon className="w-6 h-6" />
      </div>
      <h3 className="text-base font-bold text-ink">{title}</h3>
      <p className="text-sm text-muted max-w-sm mt-1 mb-5">{description}</p>
      {action}
    </div>
  )
}

/* ---------------- ErrorState ---------------- */
export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="skuul-card p-8 text-center border-red-500/30 flex flex-col items-center">
      <div className="w-11 h-11 rounded-2xl bg-red-500/10 text-red-600 dark:text-red-400 flex items-center justify-center mb-3">
        <AlertTriangle className="w-5 h-5" />
      </div>
      <h3 className="text-sm font-bold text-ink">Couldn’t load data from API</h3>
      <p className="text-xs text-muted max-w-md mt-1 mb-4">{message}</p>
      {onRetry && (
        <Button size="sm" variant="outline" onClick={onRetry}>
          <RefreshCw className="w-3.5 h-3.5" /> Retry
        </Button>
      )}
    </div>
  )
}

/* ---------------- LoadingState ---------------- */
export function LoadingState({ label = 'Loading…' }: { label?: string }) {
  return (
    <div className="flex flex-col items-center justify-center py-14 text-muted gap-3">
      <Loader2 className="w-6 h-6 animate-spin text-brand" />
      <span className="text-sm font-medium">{label}</span>
    </div>
  )
}

/* ---------------- Safe Markdown Renderer ---------------- */
export function MarkdownView({ text, className }: { text?: string | null; className?: string }) {
  if (!text) return null
  const lines = text.replace(/\r\n/g, '\n').split('\n')
  const blocks: React.ReactNode[] = []
  let i = 0

  const renderInline = (line: string, keyPrefix: string) => {
    const tokens = line.split(/(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`)/g)
    return tokens.map((tok, idx) => {
      if (tok.startsWith('**') && tok.endsWith('**')) return <strong key={`${keyPrefix}-${idx}`}>{tok.slice(2, -2)}</strong>
      if (tok.startsWith('*') && tok.endsWith('*')) return <em key={`${keyPrefix}-${idx}`}>{tok.slice(1, -1)}</em>
      if (tok.startsWith('`') && tok.endsWith('`')) return <code key={`${keyPrefix}-${idx}`}>{tok.slice(1, -1)}</code>
      return <React.Fragment key={`${keyPrefix}-${idx}`}>{tok}</React.Fragment>
    })
  }

  while (i < lines.length) {
    const line = lines[i]
    if (line.trim().startsWith('```')) {
      const codeLines: string[] = []
      i++
      while (i < lines.length && !lines[i].trim().startsWith('```')) {
        codeLines.push(lines[i])
        i++
      }
      i++
      blocks.push(
        <pre key={`pre-${i}`}>
          <code>{codeLines.join('\n')}</code>
        </pre>
      )
      continue
    }
    if (line.startsWith('### ')) {
      blocks.push(<h3 key={`h3-${i}`}>{renderInline(line.slice(4), `h3-${i}`)}</h3>)
      i++
      continue
    }
    if (line.startsWith('## ')) {
      blocks.push(<h2 key={`h2-${i}`}>{renderInline(line.slice(3), `h2-${i}`)}</h2>)
      i++
      continue
    }
    if (line.startsWith('# ')) {
      blocks.push(<h1 key={`h1-${i}`}>{renderInline(line.slice(2), `h1-${i}`)}</h1>)
      i++
      continue
    }
    if (line.startsWith('> ')) {
      blocks.push(<blockquote key={`bq-${i}`}>{renderInline(line.slice(2), `bq-${i}`)}</blockquote>)
      i++
      continue
    }
    if (/^[-*]\s+/.test(line)) {
      const items: string[] = []
      while (i < lines.length && /^[-*]\s+/.test(lines[i])) {
        items.push(lines[i].replace(/^[-*]\s+/, ''))
        i++
      }
      blocks.push(
        <ul key={`ul-${i}`}>
          {items.map((it, idx) => (
            <li key={idx}>{renderInline(it, `ul-${i}-${idx}`)}</li>
          ))}
        </ul>
      )
      continue
    }
    if (/^\d+\.\s+/.test(line)) {
      const items: string[] = []
      while (i < lines.length && /^\d+\.\s+/.test(lines[i])) {
        items.push(lines[i].replace(/^\d+\.\s+/, ''))
        i++
      }
      blocks.push(
        <ol key={`ol-${i}`}>
          {items.map((it, idx) => (
            <li key={idx}>{renderInline(it, `ol-${i}-${idx}`)}</li>
          ))}
        </ol>
      )
      continue
    }
    if (!line.trim()) {
      i++
      continue
    }
    blocks.push(<p key={`p-${i}`}>{renderInline(line, `p-${i}`)}</p>)
    i++
  }

  return <div className={cn('skuul-prose', className)}>{blocks}</div>
}
