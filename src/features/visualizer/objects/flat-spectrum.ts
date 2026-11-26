import * as THREE from 'three'
import type { CompositionFrequencyRange } from '../../project/project.types'
import { computeSpectrumBars, spectrumBarHeight } from './spectrum-bars'

export interface FlatSpectrumOptions {
  count: number
  color: string
  color2: string
  gradient: boolean
  glow: number
  thickness: number
}

/**
 * Espectro 2D plano: quads instanciados alinhados a uma baseline inferior.
 * Sem BoxGeometry, sem profundidade e sem perspectiva própria — ao contrário
 * do FFTBars 3D usado pelos templates, aqui a leitura é frontal e chapada.
 */
export class FlatSpectrum {
  readonly group = new THREE.Group()
  readonly mesh: THREE.InstancedMesh
  private glowMesh: THREE.InstancedMesh
  private material: THREE.MeshBasicMaterial
  private glowMaterial: THREE.MeshBasicMaterial
  private dummy = new THREE.Object3D()
  private smoothed: Float32Array
  private colorA: THREE.Color
  private colorB: THREE.Color
  private colorKey = ''
  private count: number

  constructor(options: FlatSpectrumOptions) {
    this.count = Math.max(4, Math.min(96, Math.round(options.count)))
    this.colorA = new THREE.Color(options.color)
    this.colorB = new THREE.Color(options.color2)
    this.smoothed = new Float32Array(this.count)

    const geometry = new THREE.PlaneGeometry(1, 1)
    this.material = new THREE.MeshBasicMaterial({
      transparent: true,
      depthWrite: false,
      depthTest: false,
      toneMapped: false,
    })
    this.mesh = new THREE.InstancedMesh(geometry, this.material, this.count)
    this.mesh.frustumCulled = false

    this.glowMaterial = new THREE.MeshBasicMaterial({
      transparent: true,
      depthWrite: false,
      depthTest: false,
      toneMapped: false,
      blending: THREE.AdditiveBlending,
      opacity: 0,
    })
    this.glowMesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), this.glowMaterial, this.count)
    this.glowMesh.frustumCulled = false
    this.glowMesh.renderOrder = 1

    // Depois dos dois meshes: applyColors escreve instanceColor em ambos.
    this.applyColors(options.gradient)

    this.group.add(this.glowMesh, this.mesh)
    this.group.renderOrder = 210
    this.resetMatrices()
  }

  setRenderOrder(order: number): void {
    this.mesh.renderOrder = order
    this.glowMesh.renderOrder = order - 1
  }

  private applyColors(gradient: boolean): void {
    const key = `${this.colorA.getHexString()}|${this.colorB.getHexString()}|${gradient}`
    if (key === this.colorKey) return
    this.colorKey = key
    const color = new THREE.Color()
    for (let i = 0; i < this.count; i++) {
      const t = this.count === 1 ? 0 : i / (this.count - 1)
      color.copy(this.colorA)
      if (gradient) color.lerp(this.colorB, t)
      this.mesh.setColorAt(i, color)
      this.glowMesh.setColorAt(i, color)
    }
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true
    if (this.glowMesh.instanceColor) this.glowMesh.instanceColor.needsUpdate = true
  }

  private resetMatrices(): void {
    this.dummy.position.set(0, 0, 0)
    this.dummy.scale.set(0.001, 0.001, 1)
    this.dummy.updateMatrix()
    for (let i = 0; i < this.count; i++) {
      this.mesh.setMatrixAt(i, this.dummy.matrix)
      this.glowMesh.setMatrixAt(i, this.dummy.matrix)
    }
    this.mesh.instanceMatrix.needsUpdate = true
    this.glowMesh.instanceMatrix.needsUpdate = true
  }

  /**
   * Atualiza alturas a partir das bandas reais. `x`/`y` são o canto inferior
   * esquerdo da área do espectro no espaço local do grupo do elemento.
   */
  update(
    bars: Float32Array,
    options: {
      width: number
      height: number
      opacity: number
      color: string
      color2: string
      gradient: boolean
      glow: number
      thickness: number
      sensitivity: number
      smoothing: number
      range: CompositionFrequencyRange
    },
  ): void {
    this.colorA.set(options.color)
    this.colorB.set(options.color2)
    this.applyColors(options.gradient)

    const values = computeSpectrumBars(
      bars,
      {
        count: this.count,
        sensitivity: options.sensitivity,
        smoothing: options.smoothing,
        range: options.range,
      },
      this.smoothed,
    )
    this.smoothed = values

    const width = Math.max(0.001, options.width)
    const height = Math.max(0.001, options.height)
    const slot = width / this.count
    const barWidth = Math.max(0.001, slot * Math.max(0.15, Math.min(1, options.thickness)))
    const baseline = -height / 2
    for (let i = 0; i < this.count; i++) {
      const barHeight = spectrumBarHeight(values[i], height)
      const centerX = -width / 2 + slot * (i + 0.5)
      const centerY = baseline + barHeight / 2
      this.dummy.position.set(centerX, centerY, 0)
      this.dummy.rotation.set(0, 0, 0)
      this.dummy.scale.set(barWidth, Math.max(0.0005, barHeight), 1)
      this.dummy.updateMatrix()
      this.mesh.setMatrixAt(i, this.dummy.matrix)

      this.dummy.position.set(centerX, centerY, -0.001)
      this.dummy.scale.set(barWidth * 1.7, Math.max(0.0005, barHeight * 1.02), 1)
      this.dummy.updateMatrix()
      this.glowMesh.setMatrixAt(i, this.dummy.matrix)
    }
    this.mesh.instanceMatrix.needsUpdate = true
    this.glowMesh.instanceMatrix.needsUpdate = true

    const opacity = Math.max(0, Math.min(1, options.opacity))
    this.material.opacity = opacity
    this.glowMaterial.opacity = opacity * Math.max(0, Math.min(1, options.glow / 100)) * 0.24
    this.mesh.visible = opacity > 0.01
    this.glowMesh.visible = opacity > 0.01 && this.glowMaterial.opacity > 0.01
  }

  dispose(): void {
    this.mesh.geometry.dispose()
    this.material.dispose()
    this.glowMesh.geometry.dispose()
    this.glowMaterial.dispose()
    this.group.remove(this.glowMesh, this.mesh)
    if (this.group.parent) this.group.parent.remove(this.group)
  }
}
