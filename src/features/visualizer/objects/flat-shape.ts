import * as THREE from 'three'

export interface FlatShapeOptions {
  color: string
  color2: string
  gradient: boolean
  radius: number
  borderWidth: number
  borderColor: string
  shadow: number
}

function roundedRect(ctx: CanvasRenderingContext2D, size: number, radiusPx: number): void {
  const r = Math.max(0, Math.min(size / 2, radiusPx))
  ctx.beginPath()
  ctx.moveTo(r, 0)
  ctx.lineTo(size - r, 0)
  ctx.quadraticCurveTo(size, 0, size, r)
  ctx.lineTo(size, size - r)
  ctx.quadraticCurveTo(size, size, size - r, size)
  ctx.lineTo(r, size)
  ctx.quadraticCurveTo(0, size, 0, size - r)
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
    const size = 256
    const canvas = document.createElement('canvas')
    canvas.width = size
    canvas.height = size
    const ctx = canvas.getContext('2d')
    if (ctx) {
      const radiusPx = (Math.max(0, Math.min(50, options.radius)) / 50) * (size / 2)
      roundedRect(ctx, size, radiusPx)
      ctx.save()
      if (options.shadow > 0) {
        const blur = (options.shadow / 100) * size * 0.16
        ctx.shadowColor = 'rgba(0, 0, 0, 0.7)'
        ctx.shadowBlur = blur
        ctx.shadowOffsetY = blur * 0.35
      }
      ctx.fillStyle = options.gradient ? this.gradientFor(ctx, options.color, options.color2, size) : options.color
      ctx.fill()
      ctx.restore()
      const border = (Math.max(0, Math.min(8, options.borderWidth)) / 100) * size
      if (border > 0.1) {
        roundedRect(ctx, size - border, Math.max(0, radiusPx - border / 2))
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
    size: number,
  ): CanvasGradient {
    const gradient = ctx.createLinearGradient(0, 0, size, size)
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
