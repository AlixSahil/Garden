import {
  roseHead, roseStem, peonyHead, peonyStem, tulipHead, tulipStem, lavenderClump,
  daisyHead, daisyStem, marigoldHead, marigoldStem, anemoneHead, anemoneStem, cosmosHead, cosmosStem,
  poppyHead, poppyStem, cornflowerHead, cornflowerStem, irisHead, irisStem, dahliaHead, dahliaStem,
  foxgloveSpike, bluebellClump, forgetMeNotClump,
} from './speciesGeometry'

// Rendering + behaviour settings per species. Heights are reference heights the
// geometry was modelled at; per-instance heights scale around them.
export const SPECIES = {
  rose: { key: 'rose', info: 'rose', head: roseHead, stem: roseStem, stemRef: 0.62, flex: 0.16, translucency: 0.7, glow: '#ff5c8a', glowStrength: 0.5, pickRadius: 0.12 },
  peony: { key: 'peony', info: 'peony', head: peonyHead, stem: peonyStem, stemRef: 0.56, flex: 0.15, translucency: 0.75, glow: '#ff9ec4', glowStrength: 0.5, pickRadius: 0.16 },
  tulip: { key: 'tulip', info: 'tulip', head: tulipHead, stem: tulipStem, stemRef: 0.42, flex: 0.14, translucency: 0.85, glow: '#ffb36b', glowStrength: 0.45, pickRadius: 0.1 },
  lavender: { key: 'lavender', info: 'lavender', stem: lavenderClump, stemRef: 0.62, flex: 0.22, stemTranslucency: 0.5, glow: '#b28cff', stemGlow: 0.9, pickRadius: 0.3 },
  daisy: { key: 'daisy', info: 'daisy', head: daisyHead, stem: daisyStem, stemRef: 0.32, flex: 0.2, translucency: 0.6, glow: '#fff2c4', glowStrength: 0.55, pickRadius: 0.07 },
  marigold: { key: 'marigold', info: 'marigold', head: marigoldHead, stem: marigoldStem, stemRef: 0.3, flex: 0.12, translucency: 0.7, glow: '#ffae3d', glowStrength: 0.7, pickRadius: 0.08 },
  anemone: { key: 'anemone', info: 'anemone', head: anemoneHead, stem: anemoneStem, stemRef: 0.26, flex: 0.22, translucency: 0.6, glow: '#d8e4ff', glowStrength: 0.8, pickRadius: 0.07 },
  poppy: { key: 'poppy', info: 'poppy', head: poppyHead, stem: poppyStem, stemRef: 0.5, flex: 0.3, translucency: 1.0, glow: '#ff6a4a', glowStrength: 0.45, pickRadius: 0.1 },
  cornflower: { key: 'cornflower', info: 'cornflower', head: cornflowerHead, stem: cornflowerStem, stemRef: 0.5, flex: 0.28, translucency: 0.7, glow: '#7fa8ff', glowStrength: 0.85, pickRadius: 0.07 },
  iris: { key: 'iris', info: 'iris', head: irisHead, stem: irisStem, stemRef: 0.62, flex: 0.12, translucency: 0.8, glow: '#a98bff', glowStrength: 0.6, pickRadius: 0.12 },
  dahlia: { key: 'dahlia', info: 'dahlia', head: dahliaHead, stem: dahliaStem, stemRef: 0.7, flex: 0.13, translucency: 0.65, glow: '#ff7fa8', glowStrength: 0.5, pickRadius: 0.13, castShadow: true },
  foxglove: { key: 'foxglove', info: 'foxglove', stem: foxgloveSpike, stemRef: 1.1, flex: 0.16, stemTranslucency: 0.75, glow: '#ff9ad8', stemGlow: 0.7, pickRadius: 0.22, pickAt: 0.72, castShadow: true },
  bluebell: { key: 'bluebell', info: 'bluebell', stem: bluebellClump, stemRef: 0.34, flex: 0.22, stemTranslucency: 0.7, glow: '#8fa8ff', stemGlow: 1.0, pickRadius: 0.15, pickAt: 0.8 },
  forgetMeNot: { key: 'forgetMeNot', info: 'forgetMeNot', stem: forgetMeNotClump, stemRef: 0.22, flex: 0.2, stemTranslucency: 0.6, glow: '#9cc8ff', stemGlow: 1.1, pickRadius: 0.13, pickAt: 0.95 },
  cosmos: { key: 'cosmos', info: 'cosmos', head: cosmosHead, stem: cosmosStem, stemRef: 0.72, flex: 0.28, translucency: 0.85, glow: '#ff7fc8', glowStrength: 0.6, pickRadius: 0.09 },
}
