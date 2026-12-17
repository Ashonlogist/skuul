import { useRef, useState, useEffect } from 'react'

interface ParticlePortraitProps {
  src: string
  className?: string
}

export function ParticlePortrait({ src, className }: ParticlePortraitProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [particles, setParticles] = useState<Array<{ x: number; y: number; tx: number; ty: number; baseX: number; baseY: number }>>([])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const dpr = window.devicePixelRatio || 1
    const rect = canvas.getBoundingClientRect()
    canvas.width = rect.width * dpr
    canvas.height = rect.height * dpr
    ctx.scale(dpr, dpr)

    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.src = src
    img.onload = () => {
      ctx.drawImage(img, 0, 0, rect.width, rect.height)
      const imageData = ctx.getImageData(0, 0, rect.width, rect.height)
      const data = imageData.data

      const pts: Array<{ x: number; y: number; tx: number; ty: number; baseX: number; baseY: number }> = []
      for (let y = 0; y < rect.height; y += 4) {
        for (let x = 0; x < rect.width; x += 4) {
          const i = (y * rect.width + x) * 4
          const alpha = data[i + 3]
          if (alpha > 128) {
            pts.push({ x, y, tx: x, ty: y, baseX: x, baseY: y })
          }
        }
      }
      setParticles(pts)
    }

    const mouseRef = { x: -9999, y: -9999 }
    const handleMove = (e: MouseEvent) => {
      const r = canvas.getBoundingClientRect()
      mouseRef.x = e.clientX - r.left
      mouseRef.y = e.clientY - r.top
    }
    window.addEventListener('mousemove', handleMove)

    let animId: number
    const draw = () => {
      ctx.clearRect(0, 0, rect.width, rect.height)
      ctx.fillStyle = '#60a5fa'
      for (const p of particles) {
        const dx = mouseRef.x - p.tx
        const dy = mouseRef.y - p.ty
        const dist = Math.sqrt(dx * dx + dy * dy)
        const force = Math.max(0, 1 - dist / 120)
        p.x = p.baseX + dx * force * 0.6
        p.y = p.baseY + dy * force * 0.6
        ctx.fillRect(p.x, p.y, 2, 2)
      }
      animId = requestAnimationFrame(draw)
    }
    draw()

    return () => {
      window.removeEventListener('mousemove', handleMove)
      cancelAnimationFrame(animId)
    }
  }, [src])

  return (
    <div className={`relative w-64 h-64 rounded-full overflow-hidden border border-white/10 ${className ?? ''}`}>
      <canvas ref={canvasRef} className="w-full h-full block" />
    </div>
  )
}
