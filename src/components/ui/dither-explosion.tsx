import { useRef, useEffect, useState } from 'react'

interface DitherExplosionProps {
  src: string
  className?: string
}

export function DitherExplosion({ src, className }: DitherExplosionProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [dots, setDots] = useState<Array<{ x: number; y: number; vx: number; vy: number; color: string }>>([])
  const [exploded, setExploded] = useState(false)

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

      const pts: Array<{ x: number; y: number; vx: number; vy: number; color: string }> = []
      for (let y = 0; y < rect.height; y += 6) {
        for (let x = 0; x < rect.width; x += 6) {
          const i = (y * rect.width + x) * 4
          const alpha = data[i + 3]
          if (alpha > 128) {
            pts.push({
              x,
              y,
              vx: (Math.random() - 0.5) * 2,
              vy: (Math.random() - 0.5) * 2,
              color: `rgb(${data[i]},${data[i+1]},${data[i+2]})`,
            })
          }
        }
      }
      setDots(pts)
    }

    const handleScroll = () => {
      setExploded(true)
    }
    window.addEventListener('scroll', handleScroll, { passive: true })

    let animId: number
    const draw = () => {
      ctx.clearRect(0, 0, rect.width, rect.height)
      for (const d of dots) {
        const explodedX = d.x + (d.vx * (exploded ? Date.now() % 5000 : 0) / 20)
        const explodedY = d.y + (d.vy * (exploded ? Date.now() % 5000 : 0) / 20)
        ctx.fillStyle = d.color
        ctx.beginPath()
        ctx.arc(explodedX, explodedY, 1.5, 0, Math.PI * 2)
        ctx.fill()
      }
      animId = requestAnimationFrame(draw)
    }
    draw()

    return () => {
      window.removeEventListener('scroll', handleScroll)
      cancelAnimationFrame(animId)
    }
  }, [src])

  return (
    <div className={`relative w-64 h-64 rounded-xl overflow-hidden border border-white/10 ${className ?? ''}`}>
      <canvas ref={canvasRef} className="w-full h-full block" />
    </div>
  )
}
