import type { Landmark } from '../../src/magic-world.ts'

export function openPalm(): Landmark[] {
  const hand = Array.from({ length: 21 }, () => ({ x: .5, y: .5 }))
  const positions: Record<number, [number, number]> = {
    0: [.5, .90], 1: [.12, .7], 4: [-.15, .45],
    5: [.15, .35], 6: [.15, .2], 8: [.14, -.2],
    9: [.4, .25], 10: [.4, .1], 12: [.4, -.3],
    13: [.68, .3], 14: [.68, .12], 16: [.68, -.22],
    17: [.87, .43], 18: [.9, .26], 20: [.94, -.08],
  }
  for (const [index, [x, y]] of Object.entries(positions)) hand[Number(index)] = { x, y }
  return hand
}
