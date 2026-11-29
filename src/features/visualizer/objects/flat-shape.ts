import * as THREE from 'three'

export interface FlatShapeOptions {
  color: string
  color2: string
  gradient: boolean
  radius: number
  borderWidth: number
  borderColor: string
  shadow: number
  /** Largura/altura da caixa; mantém cantos e borda circulares ao esticar. */
  aspect?: number
}

function roundedRect(ctx: CanvasRenderingContext2D, width: number, height: number, radiusPx: number): void {
  const r = Math.max(0, Math.min(Math.min(width, height) / 2, radiusPx))
  ctx.beginPath()
  ctx.moveTo(r, 0)
  ctx.lineTo(width - r, 0)
  ctx.quadraticCurveTo(width, 0, width, r)
  ctx.lineTo(width, height - r)
  ctx.quadraticCurveTo(width, height, width - r, height)
  ctx.lineTo(r, height)
  ctx.quadraticCurveTo(0, height, 0, height - r)
  ctx.lineTo(0, r)
  ctx.quadraticCurveTo(0, 0, r, 0)
  ctx.closePath()
}

/**
 * Forma 2D com raio, gradiente, borda e sombra renderizados no canvas (textura).
 * Estilo é "assado" na textura — mudanças de estilo recriam a forma, enquanto
 * opacidade é aplicada sem redesenhar.
 */
export class FlatShape {
  readonly mesh: THREE.Mesh
  private material: THREE.MeshBasicMaterial
  private texture: THREE.CanvasTexture

  constructor(options: FlatShapeOptions) {
    const height = 256
    const aspect = Math.max(0.05, Math.min(20, options.aspect ?? 1))
    // Textura limitada para formas muito largas/estreitas não gastarem MBs.
    const width = Math.min(2048, Math.max(2, Math.round(height * aspect)))
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const ctx = canvas.getContext('2d')
    if (ctx) {
      const radiusPx = (Math.max(0, Math.min(50, options.radius)) / 50) * (Math.min(width, height) / 2)
      roundedRect(ctx, width, height, radiusPx)
      ctx.save()
      if (options.shadow > 0) {
        const blur = (options.shadow / 100) * Math.min(width, height) * 0.16
        ctx.shadowColor = 'rgba(0, 0, 0, 0.7)'
        ctx.shadowBlur = blur
        ctx.shadowOffsetY = blur * 0.35
      }
      ctx.fillStyle = options.gradient ? this.gradientFor(ctx, options.color, options.color2, width, height) : options.color
      ctx.fill()
      ctx.restore()
      const border = (Math.max(0, Math.min(8, options.borderWidth)) / 100) * Math.min(width, height)
      if (border > 0.1) {
        roundedRect(ctx, width - border, height - border, Math.max(0, radiusPx - border / 2))
        ctx.strokeStyle = options.borderColor
        ctx.lineWidth = border
        ctx.stroke()
      }
    }
    this.texture = new THREE.CanvasTexture(canvas)
    this.texture.colorSpace = THREE.SRGBColorSpace
    this.texture.minFilter = THREE.LinearFilter
    this.texture.generateMipmaps = false
    this.material = new THREE.MeshBasicMaterial({
      map: this.texture,
      transparent: true,
      depthWrite: false,
      toneMapped: false,
    })
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), this.material)
  }

  private gradientFor(
    ctx: CanvasRenderingContext2D,
    color: string,
    color2: string,
    width: number,
    height: number,
  ): CanvasGradient {
    const gradient = ctx.createLinearGradient(0, 0, width, height)
    gradient.addColorStop(0, color)
    gradient.addColorStop(1, color2)
    return gradient
  }

  setOpacity(opacity: number): void {
    this.material.opacity = Math.max(0, Math.min(1, opacity))
    this.mesh.visible = this.material.opacity > 0.01
  }

  dispose(): void {
    this.texture.dispose()
    this.material.dispose()
    this.mesh.geometry.dispose()
    if (this.mesh.parent) this.mesh.parent.remove(this.mesh)
  }
}
