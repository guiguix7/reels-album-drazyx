import * as THREE from 'three'
import { radialGlowTexture } from './textures'

/**
 * Capa do álbum como card: painel de fundo, moldura fina e glow atrás.
 * O encaixe (cover/contain) usa uma textura clonada com repeat/offset — a
 * textura original continua sendo a fonte compartilhada do projeto.
 */
export class CoverCard {
  readonly group: THREE.Group
  private backing: THREE.Mesh
  private cover: THREE.Mesh
  private border: THREE.LineSegments
  private glow: THREE.Sprite
  private coverMaterial: THREE.MeshBasicMaterial
  private backingMaterial: THREE.MeshBasicMaterial
  private glowMaterial: THREE.SpriteMaterial
  private placeholder: THREE.CanvasTexture | null = null
  private sourceTexture: THREE.Texture | null = null
  private fittedTexture: THREE.Texture | null = null
  private fitMode: 'cover' | 'contain' = 'cover'
  private borderFrac = 0
  private baseGlow = 0.5
  private lastOpacity = 1
  private boxWidth = 1
  private boxHeight = 1

  constructor() {
    this.group = new THREE.Group()

    this.backingMaterial = new THREE.MeshBasicMaterial({ color: '#18131d', transparent: true, toneMapped: false })
    this.backing = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), this.backingMaterial)
    this.backing.position.z = -0.02
    this.backing.renderOrder = 10

    this.coverMaterial = new THREE.MeshBasicMaterial({ transparent: true, toneMapped: false })
    this.cover = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), this.coverMaterial)
    this.cover.renderOrder = 12

    const borderGeometry = new THREE.EdgesGeometry(new THREE.PlaneGeometry(1, 1))
    this.border = new THREE.LineSegments(borderGeometry, new THREE.LineBasicMaterial({ color: '#3a3050', transparent: true, opacity: 0.9, toneMapped: false }))
    this.border.position.z = 0.012
    this.border.renderOrder = 14

    this.glowMaterial = new THREE.SpriteMaterial({
      map: radialGlowTexture(),
      color: '#b84dff',
      transparent: true,
      opacity: 0.5,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
    this.glow = new THREE.Sprite(this.glowMaterial)
    this.glow.position.z = -0.06
    this.glow.renderOrder = 9

    this.group.add(this.glow, this.backing, this.cover, this.border)
    this.setPlaceholderTexture()
  }

  /** Tamanho do card em unidades de mundo; padding do painel em fração do tamanho. */
  setSize(width: number, height: number, padFrac = 0.045): void {
    this.boxWidth = Math.max(0.001, width)
    this.boxHeight = Math.max(0.001, height)
    const pad = this.borderFrac > 0 ? Math.max(0.012, this.borderFrac) : padFrac
    const padX = this.boxWidth * pad
    const padY = this.boxHeight * pad
    this.backing.scale.set(this.boxWidth + padX * 2, this.boxHeight + padY * 2, 1)
    this.border.scale.set(this.boxWidth, this.boxHeight, 1)
    this.glow.scale.set(Math.max(this.boxWidth, this.boxHeight) * 1.9, Math.max(this.boxWidth, this.boxHeight) * 1.9, 1)
    this.applyTexture()
  }

  /** cover = preenche e recorta; contain = cabe inteiro sem distorcer. */
  setFit(fit: 'cover' | 'contain'): void {
    if (fit === this.fitMode) return
    this.fitMode = fit
    this.applyTexture()
  }

  /** Moldura editável: fração 0–8% do lado menor + cor. */
  setFrame(borderWidth: number, color: string): void {
    this.borderFrac = Math.max(0, Math.min(8, borderWidth)) / 100
    this.backingMaterial.color.set(this.borderFrac > 0 ? color : '#18131d')
    ;(this.border.material as THREE.LineBasicMaterial).color.set(color)
    this.setSize(this.boxWidth, this.boxHeight)
  }

  setTexture(texture: THREE.Texture | null): void {
    if (texture) {
      this.sourceTexture = texture
      this.applyTexture()
    } else {
      this.sourceTexture = null
      this.setPlaceholderTexture()
    }
  }

  setGlowIntensity(intensity: number): void {
    this.baseGlow = 0.25 + Math.max(0, Math.min(1, intensity)) * 0.65
    this.glowMaterial.opacity = this.baseGlow * this.lastOpacity
  }

  /** Opacidade global do card (usada pelas camadas editáveis). */
  setOpacity(opacity: number): void {
    this.lastOpacity = Math.max(0, Math.min(1, opacity))
    this.backingMaterial.opacity = this.lastOpacity
    this.coverMaterial.opacity = this.lastOpacity
    ;(this.border.material as THREE.LineBasicMaterial).opacity = Math.min(1, this.lastOpacity * 0.9)
    // Multiplicar sobre o valor anterior zerava o glow a cada frame.
    this.glowMaterial.opacity = this.baseGlow * this.lastOpacity
  }

  /** Cor do glow/moldura seguindo a paleta (acento da capa). */
  setAccent(color: string, borderColor = color): void {
    this.glowMaterial.color.set(color)
    ;(this.border.material as THREE.LineBasicMaterial).color.set(borderColor)
  }

  private applyTexture(): void {
    const source = this.sourceTexture ?? this.placeholder
    if (!source) return
    this.disposeFitted()
    const image = source.image as { width?: number; height?: number } | undefined
    const imageAspect = image?.width && image?.height ? image.width / image.height : 1
    const boxAspect = this.boxWidth / this.boxHeight
    const needsCrop =
      this.fitMode === 'cover' && Math.abs(imageAspect - boxAspect) > 0.001
    // Sem recorte, compartilha a textura original (nenhum upload extra de GPU).
    const texture = needsCrop ? source.clone() : source
    if (this.fitMode === 'cover') {
      if (needsCrop) {
        if (imageAspect > boxAspect) {
          const repeatX = boxAspect / imageAspect
          texture.repeat.set(repeatX, 1)
          texture.offset.set((1 - repeatX) / 2, 0)
        } else {
          const repeatY = imageAspect / boxAspect
          texture.repeat.set(1, repeatY)
          texture.offset.set(0, (1 - repeatY) / 2)
        }
      }
      this.cover.scale.set(this.boxWidth, this.boxHeight, 1)
    } else {
      const fittedWidth = Math.min(this.boxWidth, this.boxHeight * imageAspect)
      const fittedHeight = fittedWidth / imageAspect
      this.cover.scale.set(Math.max(0.001, fittedWidth), Math.max(0.001, fittedHeight), 1)
    }
    if (needsCrop) {
      texture.wrapS = THREE.ClampToEdgeWrapping
      texture.wrapT = THREE.ClampToEdgeWrapping
      texture.needsUpdate = true
      this.fittedTexture = texture
    }
    this.coverMaterial.map = texture
    this.coverMaterial.needsUpdate = true
  }

  private disposeFitted(): void {
    if (this.fittedTexture) {
      this.fittedTexture.dispose()
      this.fittedTexture = null
    }
  }

  private setPlaceholderTexture(): void {
    if (!this.placeholder) {
      const canvas = document.createElement('canvas')
      canvas.width = 256
      canvas.height = 256
      const ctx = canvas.getContext('2d')
      if (ctx) {
        const gradient = ctx.createLinearGradient(0, 0, 256, 256)
        gradient.addColorStop(0, '#18131d')
        gradient.addColorStop(1, '#0a0912')
        ctx.fillStyle = gradient
        ctx.fillRect(0, 0, 256, 256)
        ctx.strokeStyle = '#b84dff'
        ctx.lineWidth = 5
        ctx.beginPath()
        ctx.arc(128, 118, 52, 0, Math.PI * 2)
        ctx.stroke()
        ctx.fillStyle = 'rgba(169, 158, 174, 0.8)'
        ctx.font = '600 20px "Inter", sans-serif'
        ctx.textAlign = 'center'
        ctx.fillText('MY MIRAGE', 128, 208)
      }
      this.placeholder = new THREE.CanvasTexture(canvas)
      this.placeholder.colorSpace = THREE.SRGBColorSpace
    }
    this.sourceTexture = null
    this.applyTexture()
  }

  dispose(): void {
    this.disposeFitted()
    this.placeholder?.dispose()
    this.backing.geometry.dispose()
    this.backingMaterial.dispose()
    this.cover.geometry.dispose()
    this.coverMaterial.dispose()
    this.border.geometry.dispose()
    ;(this.border.material as THREE.Material).dispose()
    this.glowMaterial.dispose()
    if (this.group.parent) this.group.parent.remove(this.group)
  }
}
