import { useEffect, useMemo, useRef } from 'react'
import katex from 'katex'
import 'katex/dist/katex.min.css'

export function hasLatex(text: string): boolean {
  return /\$[^$]+\$/.test(text)
}

// Render a LaTeX expression string (without $ delimiters) as an HTML string.
export function renderLatex(expr: string, displayMode: boolean): string {
  try {
    return katex.renderToString(expr, {
      displayMode,
      throwOnError: false,
      output: 'html',
      strict: false,
    })
  } catch {
    return `<span class="latex-error">${expr}</span>`
  }
}

export function LatexBlock({ expr, display = false }: { expr: string; display?: boolean }) {
  const ref = useRef<HTMLSpanElement>(null)
  const html = useMemo(() => renderLatex(expr, display), [expr, display])

  useEffect(() => {
    if (ref.current) ref.current.innerHTML = html
  }, [html])

  // eslint-disable-next-line react/no-danger
  return <span ref={ref} className={display ? 'latex-display' : 'latex-inline'} aria-label={`Math: ${expr}`} />
}

// Split a string containing $...$ / $$...$$ math into an array of mixed
// text / math segments so callers can render them progressively (helps
// low-end devices: text renders instantly, math after).
export function splitLatex(input: string): { kind: 'text' | 'math'; value: string; display: boolean }[] {
  const out: { kind: 'text' | 'math'; value: string; display: boolean }[] = []
  const regex = /(\$\$[^$]+?\$\$|\$[^$]+?\$)/g
  let lastIndex = 0
  let match: RegExpExecArray | null
  while ((match = regex.exec(input)) !== null) {
    if (match.index > lastIndex) out.push({ kind: 'text', value: input.slice(lastIndex, match.index), display: false })
    const token = match[0]
    const display = token.startsWith('$$')
    const value = display ? token.slice(2, -2) : token.slice(1, -1)
    out.push({ kind: 'math', value, display })
    lastIndex = regex.lastIndex
  }
  if (lastIndex < input.length) out.push({ kind: 'text', value: input.slice(lastIndex), display: false })
  return out
}
