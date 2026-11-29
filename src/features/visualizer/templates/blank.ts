import type { StageContext, TemplateInstance, TemplateUpdateArgs, VisualTemplate } from '../visual.types'
import { GradientBackground } from '../objects/background'
import { derivePalette } from './template-utils'

/**
 * BASE LIVRE — fundo neutro, sem capa, textos ou player assados no template.
 * É o ponto de partida para compor 100% pelos Elementos, sem conteúdo
 * duplicado e sem esconder o que o usuário criou.
 */
export const BlankTemplate: VisualTemplate = {
  id: 'blank',
  name: 'BASE LIVRE',
  description: 'Fundo neutro; toda a composição vem dos Elementos, sem conteúdo duplicado.',
  build(ctx: StageContext): TemplateInstance {
    const background = new GradientBackground()
    background.setColors('#0d0a18', '#070810', '#241a3d')
    ctx.scene.add(background.mesh)

    let viewW = ctx.viewWidth
    let viewH = ctx.viewHeight
    let paletteKey = ''

    return {
      update(args: TemplateUpdateArgs): void {
        const next = derivePalette(args.palette)
        if (next.key !== paletteKey) {
          paletteKey = next.key
          background.setColors(next.top, next.bottom, next.backgroundGlow)
        }
        const bass = args.frame.bass * args.visual.bassForce
        background.update(args.time, 0.14 + args.visual.glow * 0.22 + bass * 0.14, Math.sin(args.time * 0.05) * 0.04)
        // Mantém o gradiente cobrindo o palco; o resize cobre as três razões.
        background.resize(viewW, viewH, -6, 10)
      },
      resize(vw: number, vh: number): void {
        viewW = vw
        viewH = vh
        background.resize(vw, vh, -6, 10)
      },
      dispose(): void {
        background.dispose()
      },
    }
  },
}
