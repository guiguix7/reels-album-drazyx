import * as THREE from 'three'
import type { StageContext, TemplateInstance, TemplateUpdateArgs, VisualTemplate } from '../visual.types'
import { GradientBackground } from '../objects/background'
import { FlatSpectrum } from '../objects/flat-spectrum'
import { ParticleField } from '../objects/particles'
import { CoverCard } from '../objects/cover-card'
import { TextLayer } from '../objects/text-layer'
import { radialGlowTexture } from '../objects/textures'
import { derivePalette } from './template-utils'
import type { PaletteColors } from './template-utils'
import { mixHex, withAlpha } from '../../palette/palette'

/**
 * LAYOUT 05 — ALBUM PLAYER SPLIT
 * Capa/identidade à esquerda e painel de player à direita em 16:9 e 1:1.
 * Em 9:16 a composição empilha (capa em cima, player embaixo) em vez de
 * encolher o layout paisagem. O progresso é o trecho real selecionado.
 */
export const Template05: VisualTemplate = {
  id: 't5',
  name: '05 — ALBUM PLAYER SPLIT',
  description: 'Capa com órbitas e poeira reativas; player com espectro estável e progresso real (empilhado em 9:16).',
  build(ctx: StageContext): TemplateInstance {
    const disposables: Array<{ dispose(): void }> = []
    const track = <T extends { dispose(): void }>(item: T): T => {
      disposables.push(item)
      return item
    }

    const background = track(new GradientBackground())
    background.setColors('#14060c', '#070810', '#4a1024')
    ctx.scene.add(background.mesh)

    // Textura atmosférica duplicada da capa (não destrói a arte original).
    const washGeometry = new THREE.PlaneGeometry(1, 1)
    const washMaterial = new THREE.MeshBasicMaterial({ map: radialGlowTexture(), color: '#b84dff', transparent: true, opacity: 0.12, depthWrite: false, toneMapped: false, blending: THREE.AdditiveBlending })
    const wash = new THREE.Mesh(washGeometry, washMaterial)
    wash.position.z = -4.5
    wash.renderOrder = -5
    ctx.scene.add(wash)
    disposables.push(washGeometry, washMaterial)

    const cover = track(new CoverCard())
    ctx.scene.add(cover.group)

    // Painel do player
    const panelGeometry = new THREE.PlaneGeometry(1, 1)
    const panelMaterial = new THREE.MeshBasicMaterial({ color: '#11101a', transparent: true, opacity: 0.9, toneMapped: false })
    const panel = new THREE.Mesh(panelGeometry, panelMaterial)
    panel.renderOrder = 5
    const panelBorderGeometry = new THREE.EdgesGeometry(new THREE.PlaneGeometry(1, 1))
    const panelBorderMaterial = new THREE.LineBasicMaterial({ color: '#b84dff', transparent: true, opacity: 0.32, toneMapped: false })
    const panelBorder = new THREE.LineSegments(panelBorderGeometry, panelBorderMaterial)
    panelBorder.renderOrder = 6
    ctx.scene.add(panel, panelBorder)
    disposables.push(panelGeometry, panelMaterial, panelBorderGeometry, panelBorderMaterial)

    const panelGlowMaterial = new THREE.SpriteMaterial({ map: radialGlowTexture(), color: '#b84dff', transparent: true, opacity: 0.22, depthWrite: false, blending: THREE.AdditiveBlending })
    const panelGlow = new THREE.Sprite(panelGlowMaterial)
    panelGlow.renderOrder = 4
    ctx.scene.add(panelGlow)
    disposables.push(panelGlowMaterial)

    const trackTitle = track(new TextLayer({ font: 'title', weight: 700, sizeFrac: 0.052, color: '#f2edf5', tracking: 2, align: 'left', anchor: 'topLeft', lineHeight: 1.24, uppercase: true, wrap: true }))
    ctx.scene.add(trackTitle.mesh)
    // Régua fina sob o título: separa sem a caixa escura que parecia um input.
    const titleRuleGeometry = new THREE.PlaneGeometry(1, 1)
    const titleRuleMaterial = new THREE.MeshBasicMaterial({ color: '#b84dff', transparent: true, opacity: 0.75, toneMapped: false })
    const titleRule = new THREE.Mesh(titleRuleGeometry, titleRuleMaterial)
    titleRule.renderOrder = 7
    ctx.scene.add(titleRule)
    disposables.push(titleRuleGeometry, titleRuleMaterial)
    const artist = track(new TextLayer({ font: 'ui', weight: 500, sizeFrac: 0.042, color: '#a99eae', tracking: 5, align: 'left', anchor: 'topLeft', lineHeight: 1.3, uppercase: true }))
    ctx.scene.add(artist.mesh)
    const album = track(new TextLayer({ font: 'ui', weight: 500, sizeFrac: 0.036, color: '#8d8398', tracking: 4, align: 'left', anchor: 'topLeft', lineHeight: 1.3, uppercase: true }))
    ctx.scene.add(album.mesh)

    const status = track(new TextLayer({ font: 'ui', weight: 500, sizeFrac: 0.032, color: '#a99eae', tracking: 6, align: 'left', anchor: 'topLeft', lineHeight: 1.3, uppercase: true }))
    ctx.scene.add(status.mesh)

    // O mesmo espectro 2D dos Elementos: barras estáveis, sem opacidade
    // pulsando a cada frame (o FFTBars antigo parecia piscar no painel).
    const spectrum = track(new FlatSpectrum({
      count: 32,
      color: '#f2edf5',
      color2: '#b84dff',
      gradient: true,
      glow: 26,
      thickness: 0.62,
    }))
    spectrum.setRenderOrder(20)
    ctx.scene.add(spectrum.group)

    const spectrumBaselineGeometry = new THREE.PlaneGeometry(1, 1)
    const spectrumBaselineMaterial = new THREE.MeshBasicMaterial({ color: '#b84dff', transparent: true, opacity: 0.18, depthWrite: false, toneMapped: false })
    const spectrumBaseline = new THREE.Mesh(spectrumBaselineGeometry, spectrumBaselineMaterial)
    spectrumBaseline.renderOrder = 19
    ctx.scene.add(spectrumBaseline)
    disposables.push(spectrumBaselineGeometry, spectrumBaselineMaterial)

    // Poeira em profundidade: dá vida ao card sem competir com a capa. A
    // quantidade/opacidade segue o slider “Partículas” de Aparência.
    const particles = track(new ParticleField({
      count: 700,
      area: { x: 24, y: 18, z: 8 },
      color: '#cf8aff',
      size: 0.08,
      opacity: 0.5,
      seed: 0x7a5,
    }))
    particles.points.position.z = -3
    particles.points.renderOrder = 1
    ctx.scene.add(particles.points)

    // Dois arcos orbitais atrás da capa: movimento contínuo, sem depender de
    // sorte aleatória. Reagem aos graves e acompanham a paleta.
    const orbitGeometry = new THREE.RingGeometry(0.985, 1, 96, 1, 0, Math.PI * 1.25)
    const orbitMaterialA = new THREE.MeshBasicMaterial({ color: '#cf8aff', transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false })
    const orbitMaterialB = new THREE.MeshBasicMaterial({ color: '#6b4a9f', transparent: true, opacity: 0.35, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false })
    const orbitA = new THREE.Mesh(orbitGeometry, orbitMaterialA)
    const orbitB = new THREE.Mesh(orbitGeometry, orbitMaterialB)
    orbitA.renderOrder = 8
    orbitB.renderOrder = 8
    ctx.scene.add(orbitA, orbitB)
    disposables.push(orbitGeometry, orbitMaterialA, orbitMaterialB)

    // Trilha e preenchimento do progresso (o preenchimento é o trecho real).
    const progressTrackGeometry = new THREE.PlaneGeometry(1, 1)
    const progressTrackMaterial = new THREE.MeshBasicMaterial({ color: '#4a3c64', transparent: true, opacity: 0.9, toneMapped: false })
    const progressTrack = new THREE.Mesh(progressTrackGeometry, progressTrackMaterial)
    progressTrack.renderOrder = 20
    const progressFillGeometry = new THREE.PlaneGeometry(1, 1)
    const progressFillMaterial = new THREE.MeshBasicMaterial({ color: '#b84dff', transparent: true, toneMapped: false })
    const progressFill = new THREE.Mesh(progressFillGeometry, progressFillMaterial)
    progressFill.renderOrder = 21
    const progressThumbGeometry = new THREE.CircleGeometry(1, 32)
    const progressThumbMaterial = new THREE.MeshBasicMaterial({ color: '#f2edf5', transparent: true, toneMapped: false })
    const progressThumb = new THREE.Mesh(progressThumbGeometry, progressThumbMaterial)
    progressThumb.renderOrder = 23
    ctx.scene.add(progressTrack, progressFill, progressThumb)
    disposables.push(progressTrackGeometry, progressTrackMaterial, progressFillGeometry, progressFillMaterial, progressThumbGeometry, progressThumbMaterial)

    // Símbolos decorativos de transporte (não são controles de playback).
    const playGeometry = new THREE.CircleGeometry(1, 3)
    const playMaterial = new THREE.MeshBasicMaterial({ color: '#f2edf5', transparent: true, toneMapped: false })
    const playGlyph = new THREE.Mesh(playGeometry, playMaterial)
    playGlyph.renderOrder = 22
    const pauseGeometry = new THREE.PlaneGeometry(1, 1)
    const pauseMaterial = new THREE.MeshBasicMaterial({ color: '#a99eae', transparent: true, toneMapped: false })
    const pauseA = new THREE.Mesh(pauseGeometry, pauseMaterial)
    const pauseB = new THREE.Mesh(pauseGeometry, pauseMaterial)
    pauseA.renderOrder = 22
    pauseB.renderOrder = 22
    ctx.scene.add(playGlyph, pauseA, pauseB)
    disposables.push(playGeometry, playMaterial, pauseGeometry, pauseMaterial)

            const timeLabel = track(new TextLayer({ font: 'ui', weight: 500, sizeFrac: 0.036, color: '#a99eae', tracking: 1.5, align: 'right', anchor: 'topLeft', lineHeight: 1.3, uppercase: false }))
    ctx.scene.add(timeLabel.mesh)

    const cta = track(new TextLayer({ font: 'ui', weight: 600, sizeFrac: 0.038, color: '#cf8aff', tracking: 5, align: 'center', lineHeight: 1.3, uppercase: true }))
    ctx.scene.add(cta.mesh)

    let viewW = ctx.viewWidth
    let viewH = ctx.viewHeight
    let lastTexture: THREE.Texture | null = null
    let palette: PaletteColors | null = null
    let paletteKey = ''

    const applyPalette = (colors: PaletteColors): void => {
      background.setColors(colors.top, colors.bottom, colors.backgroundGlow)
      // O player mantém um acento violeta mesmo quando a capa é dessaturada;
      // sem isso a barra de progresso sumia no cinza da paleta automática.
      const playerAccent = mixHex(colors.accent, '#b84dff', 0.65)
      panelGlowMaterial.color.set(colors.accent)
      particles.setColor(colors.glow)
      orbitMaterialA.color.set(colors.glow)
      orbitMaterialB.color.set(colors.secondary)
      spectrumBaselineMaterial.color.set(playerAccent)
      cover.setAccent(colors.accent, withAlpha(colors.accent, 0.5))
      progressFillMaterial.color.set(playerAccent)
      progressThumbMaterial.color.set(mixHex(colors.glow, '#f2edf5', 0.55))
      panelBorderMaterial.color.set(playerAccent)
      titleRuleMaterial.color.set(playerAccent)
      playMaterial.color.set(colors.glow)
      washMaterial.color.set(colors.accent)
    }

    const formatClock = (seconds: number): string => {
      const safe = Math.max(0, Math.round(seconds))
      return `${Math.floor(safe / 60)}:${String(safe % 60).padStart(2, '0')}`
    }

    return {
      update(args: TemplateUpdateArgs): void {
        const { frame, visual, type, time, clip } = args
        const nextPalette = derivePalette(args.palette)
        if (nextPalette.key !== paletteKey) {
          paletteKey = nextPalette.key
          palette = nextPalette
          applyPalette(nextPalette)
        }
        const pal = palette as PaletteColors
        const bass = frame.bass * visual.bassForce

        if (ctx.assets.coverTexture !== lastTexture) {
          lastTexture = ctx.assets.coverTexture
          cover.setTexture(lastTexture)
        }

        background.update(time, 0.24 + visual.glow * 0.3 + bass * 0.16, Math.sin(time * 0.04) * 0.05)
        particles.update(args.dt, bass, 0.3 + visual.cameraSpeed * 0.8)
        particles.setOpacity(visual.particleCount * (0.4 + frame.energy * 0.35))

        const portrait = viewH > viewW * 1.15
        const coverSize = portrait ? Math.min(viewW * 0.6, viewH * 0.3) : Math.min(viewW * 0.42, viewH * 0.58)
        const coverX = portrait ? 0 : -viewW * 0.22
        const coverY = portrait ? viewH * 0.21 : 0.45

        cover.setSize(coverSize, coverSize)
        cover.setGlowIntensity(0.22 + visual.glow * 0.4 + bass * 0.26)
        cover.group.position.set(coverX, coverY + Math.sin(time * 0.3) * 0.06, 0)
        cover.group.rotation.z = Math.sin(time * 0.14) * 0.01
        cover.group.rotation.y = Math.sin(time * 0.18) * 0.04
        cover.group.scale.setScalar(1 + bass * 0.024 + frame.beatPulse * 0.01)

        // Halo da capa: brilho suave da paleta (não duplica a arte como fundo).
        wash.scale.set(coverSize * 2.4, coverSize * 2.4, 1)
        wash.position.set(coverX, coverY, -4.5)
        washMaterial.opacity = 0.07 + frame.energy * 0.04

        // Órbitas: giro lento e oposto, raio respirando com os graves.
        const orbitRadius = coverSize * (0.56 + bass * 0.035)
        orbitA.position.set(coverX, coverY, -0.09)
        orbitB.position.set(coverX, coverY, -0.09)
        orbitA.scale.setScalar(orbitRadius)
        orbitB.scale.setScalar(orbitRadius * 1.12)
        orbitA.rotation.z = time * 0.12
        orbitB.rotation.z = -time * 0.08 + 1.9
        orbitMaterialA.opacity = 0.38 + frame.energy * 0.32
        orbitMaterialB.opacity = 0.24 + frame.mid * 0.26

        const panelW = portrait ? viewW * 0.87 : viewW * 0.44
        const panelH = portrait ? viewH * 0.3 : viewH * 0.62
        const panelX = portrait ? 0 : viewW * 0.23
        const panelY = portrait ? -viewH * 0.15 : 0.3
        panel.scale.set(panelW, panelH, 1)
        panel.position.set(panelX, panelY, 0)
        panelBorder.scale.set(panelW, panelH, 1)
        panelBorder.position.set(panelX, panelY, 0.012)
        panelGlow.position.set(panelX, panelY, -0.2)
        panelGlow.scale.setScalar(Math.max(panelW, panelH) * 1.3)

        const left = panelX - panelW / 2 + panelW * 0.07
        const contentW = panelW * 0.86
        const top = panelY + panelH / 2 - panelH * 0.09

        status.set(['NOW PLAYING'], contentW, { color: pal.glow })
        status.setOpacity(0.85)
        status.mesh.position.set(left, top, 0)

        const titleH = trackTitle.set([type.showTrack ? type.trackTitle : ''], contentW, {})
        trackTitle.setOpacity(type.showTrack ? 0.98 : 0)
        const titleTop = top - panelH * 0.11
        trackTitle.mesh.position.set(left, titleTop, 0)

        titleRule.scale.set(contentW * 0.18, Math.max(0.008, panelH * 0.004), 1)
        titleRule.position.set(left + contentW * 0.09, titleTop - titleH - panelH * 0.015, 0.01)
        titleRule.visible = type.showTrack

        const artistH = artist.set([type.showArtist ? type.artistName : ''], contentW, {})
        artist.setOpacity(type.showArtist ? 0.9 : 0)
        const artistTop = titleTop - titleH - panelH * 0.035
        artist.mesh.position.set(left, artistTop, 0)

        const albumH = album.set([type.showAlbum ? type.albumTitle : ''], contentW, {})
        album.setOpacity(type.showAlbum ? 0.7 : 0)
        const albumTop = artistTop - artistH - panelH * 0.03
        album.mesh.position.set(left, albumTop, 0)

        // Progresso real do trecho selecionado.
        const progressW = contentW
        const progressY = panelY - panelH * 0.34
        const progressH = Math.max(0.018, panelH * 0.011)

        // Espectro no vão entre o metadado e o progresso. A mesma largura e
        // baseline do card, mas com o renderizador estável dos Elementos.
        const albumBottom = albumTop - albumH
        const barsBottom = progressY + panelH * 0.065
        const barsTop = albumBottom - panelH * 0.025
        const barsHeight = Math.max(0.12, barsTop - barsBottom)
        spectrum.group.position.set(left + contentW / 2, barsBottom + barsHeight / 2, 0)
        spectrum.update(frame.bars, {
          width: contentW,
          height: barsHeight,
          opacity: 0.92,
          color: mixHex(pal.glow, '#f2edf5', 0.3),
          color2: mixHex(pal.accent, '#b84dff', 0.65),
          gradient: true,
          glow: 30,
          thickness: 0.62,
          sensitivity: 1,
          smoothing: 0.35,
          range: 'full',
        })
        spectrumBaseline.scale.set(contentW, Math.max(0.006, panelH * 0.003), 1)
        spectrumBaseline.position.set(left + contentW / 2, barsBottom, 0.01)
        spectrumBaseline.visible = type.showTrack
        progressTrack.scale.set(progressW, progressH, 1)
        progressTrack.position.set(left + progressW / 2, progressY, 0)
        const progressValue = clip.end > clip.start + 0.01 ? Math.max(0, Math.min(1, clip.progress)) : 0
        const filled = progressValue * progressW
        progressFill.scale.set(Math.max(0.001, filled), progressH, 1)
        progressFill.position.set(left + filled / 2, progressY, 0.01)
        const thumbSize = Math.max(0.024, progressH * 2.1)
        progressThumb.scale.set(thumbSize, thumbSize, 1)
        progressThumb.position.set(left + filled, progressY, 0.02)

        // Símbolos decorativos abaixo do progresso.
        const glyphY = progressY - panelH * 0.065
        const glyphSize = Math.max(0.08, panelH * 0.038)
        // Só um estado por vez: triângulo quando pausado, duas barras quando
        // tocando. Mostrar os dois juntos parecia um controle quebrado.
        const playing = frame.playing
        playGlyph.visible = !playing
        pauseA.visible = playing
        pauseB.visible = playing
        playGlyph.scale.set(glyphSize * 0.46, glyphSize * 0.46, 1)
        playGlyph.position.set(left + glyphSize * 0.65, glyphY, 0)
        playGlyph.rotation.z = 0
        pauseA.scale.set(glyphSize * 0.16, glyphSize * 0.86, 1)
        pauseA.position.set(left + glyphSize * 0.5, glyphY, 0)
        pauseB.scale.set(glyphSize * 0.16, glyphSize * 0.86, 1)
        pauseB.position.set(left + glyphSize * 0.82, glyphY, 0)

        const clipStart = Math.max(0, clip.start)
        const clipEnd = Math.max(clipStart + 0.5, clip.end)
        const currentTime = clipStart + progressValue * (clipEnd - clipStart)
        timeLabel.set([`${formatClock(currentTime)} / ${formatClock(clipEnd)}`], contentW * 0.5, {})
        timeLabel.setOpacity(0.75)
        timeLabel.mesh.position.set(left + contentW * 0.5, glyphY - glyphSize * 0.4, 0)

        const ctaOpacity = type.showCta && progressValue > 0.84 ? Math.min(1, (progressValue - 0.84) / 0.08) : 0
        cta.set([type.ctaText], viewW * 0.8, { color: pal.glow })
        cta.setOpacity(ctaOpacity)
        // CTA sempre dentro da zona segura inferior (o painel não o cobre).
        cta.mesh.position.set(0, -viewH / 2 + viewH * 0.16 + 0.2, 0)

        const camSpeed = 0.14 + visual.cameraSpeed * 0.35
        ctx.camera.position.set(Math.sin(time * 0.04) * 0.08 * camSpeed, Math.cos(time * 0.03) * 0.06 * camSpeed, 10 - clip.progress * 0.2 * camSpeed)
        ctx.camera.lookAt(0, 0, 0)
      },
      resize(vw: number, vh: number): void {
        viewW = vw
        viewH = vh
        background.resize(vw, vh, -6, 10)
      },
      dispose(): void {
        disposables.forEach((item) => item.dispose())
      },
    }
  },
}
