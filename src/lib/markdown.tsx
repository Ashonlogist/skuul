import { Fragment, type ReactNode } from 'react'
import { splitLatex, LatexBlock } from './latex'

// Inline text renderer — handles `code`, **bold**, *italic*, [links](url)
// and $...$ math. Safe: no raw HTML is ever injected.
export function renderInline(text: string): ReactNode[] {
  const out: ReactNode[] = []
  const tokenRe = /(`[^`]+`|\*\*[^*]+\*\*|\*[^*]+\*|\[[^\]]+\]\([^)]+\))/g
  let last = 0
  let m: RegExpExecArray | null
  let i = 0
  while ((m = tokenRe.exec(text)) !== null) {
    if (m.index > last) {
      pushMixed(out, text.slice(last, m.index), i++)
    }
    const tok = m[0]
    if (tok.startsWith('`')) out.push(<code key={`c${i++}`}>{tok.slice(1, -1)}</code>)
    else if (tok.startsWith('**')) out.push(<strong key={`b${i++}`}>{tok.slice(2, -2)}</strong>)
    else if (tok.startsWith('*')) out.push(<em key={`i${i++}`}>{tok.slice(1, -1)}</em>)
    else {
      const link = /\[([^\]]+)\]\(([^)]+)\)/.exec(tok)!
      out.push(
        <a key={`l${i++}`} href={link[2]} target="_blank" rel="noreferrer noopener">
          {link[1]}
        </a>,
      )
    }
    last = m.index + tok.length
  }
  if (last < text.length) pushMixed(out, text.slice(last), i++)
  return out
}

function pushMixed(out: ReactNode[], text: string, key: number) {
  const segments = splitLatex(text)
  segments.forEach((seg, j) => {
    if (seg.kind === 'math') {
      out.push(<MathInline key={`${key}_m${j}`} expr={seg.value} display={seg.display} />)
    } else if (seg.value) {
      out.push(<Fragment key={`${key}_t${j}`}>{seg.value}</Fragment>)
    }
  })
}

export function MathInline({ expr, display }: { expr: string; display: boolean }) {
  // Lazy-load KaTeX rendering; a shared LatexBlock is used in larger views.
  return (
    <LatexLazy expr={expr} display={display} />
  )
}

function LatexLazy({ expr, display }: { expr: string; display: boolean }) {
  return <LatexBlock expr={expr} display={display} />
}

// Block parser for Markdown-ish content. Supports headings, paragraphs,
// lists, blockquotes, code fences, hr, and $ / $$ math blocks.
export function Markdown({ source }: { source: string }) {
  if (!source) return null
  const blocks = source.split(/\n{2,}/)
  return (
    <div className="markdown">
      {blocks.map((block, i) => {
        const trimmed = block.trim()
        if (!trimmed) return null

        // fenced code
        if (trimmed.startsWith('```')) {
          const lines = trimmed.split('\n')
          const code = lines.slice(1, -1).join('\n')
          return (
            <pre key={i}>
              <code>{code}</code>
            </pre>
          )
        }

        // heading
        const h = /^(#{1,6})\s+(.*)$/.exec(trimmed)
        if (h) {
          const level = h[1].length as 1 | 2 | 3 | 4 | 5 | 6
          return <Heading level={level} key={i}>{renderInline(h[2])}</Heading>
        }

        // hr
        if (/^(-{3,}|\*{3,}|_{3,})$/.test(trimmed)) return <hr key={i} />

        // display math $$...$$
        if (trimmed.startsWith('$$') && trimmed.endsWith('$$')) {
          return <LatexBlock key={i} expr={trimmed.slice(2, -2)} display />
        }

        // blockquote
        if (trimmed.startsWith('>')) {
          return <blockquote key={i}>{renderInline(trimmed.replace(/^>\s?/, ''))}</blockquote>
        }

        // list
        if (/^\s*[-*+]\s+/.test(trimmed)) {
          const items = trimmed
            .split('\n')
            .filter((l) => /^\s*[-*+]\s+/.test(l))
            .map((l) => l.replace(/^\s*[-*+]\s+/, ''))
          return (
            <ul key={i}>
              {items.map((it, j) => (
                <li key={j}>{renderInline(it)}</li>
              ))}
            </ul>
          )
        }
        if (/^\s*\d+[.)]\s+/.test(trimmed)) {
          const items = trimmed
            .split('\n')
            .filter((l) => /^\s*\d+[.)]\s+/.test(l))
            .map((l) => l.replace(/^\s*\d+[.)]\s+/, ''))
          return (
            <ol key={i}>
              {items.map((it, j) => (
                <li key={j}>{renderInline(it)}</li>
              ))}
            </ol>
          )
        }

        // table (simple pipes)
        if (trimmed.includes('|') && trimmed.split('\n').length >= 2) {
          const rows = trimmed.split('\n').map((r) => r.split('|').map((c) => c.trim()).filter((c, idx, arr) => !(c === '' && (idx === 0 || idx === arr.length - 1))))
          const isSep = rows[1]?.every((c) => /^:?-{2,}:?$/.test(c))
          if (isSep) {
            return (
              <table key={i}>
                <thead>
                  <tr>{rows[0].map((c, j) => <th key={j}>{renderInline(c)}</th>)}</tr>
                </thead>
                <tbody>
                  {rows.slice(2).map((row, j) => (
                    <tr key={j}>
                      {row.map((c, k) => <td key={k}>{renderInline(c)}</td>)}
                    </tr>
                  ))}
                </tbody>
              </table>
            )
          }
        }

        return <p key={i}>{renderInline(trimmed)}</p>
      })}
    </div>
  )
}

function Heading({ level, children }: { level: 1 | 2 | 3 | 4 | 5 | 6; children: ReactNode }) {
  const Tag = `h${level}` as 'h1'
  return <Tag>{children}</Tag>
}
