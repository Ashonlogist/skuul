import { useAppStore } from '../../context/store'
import { Icon } from './index'

const THEMES = ['light', 'dark', 'neon'] as const
const ICONS = { light: 'sun' as const, dark: 'moon' as const, neon: 'zap' as const }

export function ThemeToggle({ className = '' }: { className?: string }) {
  const theme = useAppStore((s) => s.theme)
  const setTheme = useAppStore((s) => s.setTheme)

  const cycle = () => {
    const idx = THEMES.indexOf(theme)
    setTheme(THEMES[(idx + 1) % THEMES.length])
  }

  return (
    <button className={`icon-btn ${className}`} onClick={cycle} aria-label={`Theme: ${theme}`} type="button">
      <Icon name={ICONS[theme]} size={20} />
    </button>
  )
}
