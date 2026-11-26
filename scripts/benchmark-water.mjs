import { performance } from 'node:perf_hooks'
import { mkdir, writeFile } from 'node:fs/promises'
import { WaterSurface as Before } from '../tests/fixtures/water-surface-reference.ts'
import { WaterSurface as After } from '../src/water-surface.ts'

function measure(Surface) {
  const idle = new Surface(1440, 1050), active = new Surface(1440, 1050)
  active.disturb({ x: .3, y: .5 }, { x: .6, y: .5 }, .5)
  for (let i = 0; i < 180; i++) active.step()
  let start = performance.now()
  for (let i = 0; i < 600; i++) active.step()
  const stepMs = (performance.now() - start) / 600
  start = performance.now()
  for (let i = 0; i < 300; i++) for (let finger = 0; finger < 10; finger++) {
    active.disturb({ x: .15 + finger * .07, y: .45 }, { x: .155 + finger * .07, y: .455 }, .3)
  }
  const tenFingersMs = (performance.now() - start) / 300
  start = performance.now()
  for (let i = 0; i < 600; i++) idle.step()
  return { stepMs, tenFingersMs, idleStepMs: (performance.now() - start) / 600 }
}

const before = [], after = []
for (let sample = 0; sample < 7; sample++) {
  // Alternate the order to reduce warmup and changing clock-speed bias.
  if (sample % 2) { after.push(measure(After)); before.push(measure(Before)) }
  else { before.push(measure(Before)); after.push(measure(After)) }
}
const median = values => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)]
const summary = Object.fromEntries(['stepMs', 'tenFingersMs', 'idleStepMs'].map(key => {
  const oldMs = median(before.map(sample => sample[key])), newMs = median(after.map(sample => sample[key]))
  return [key, { before: oldMs, after: newMs, reductionPercent: (1 - newMs / oldMs) * 100 }]
}))
const report = { environment: { node: process.version, platform: process.platform, arch: process.arch, display: '1440×1050', grid: '320×233' }, summary, samples: { before, after } }
await mkdir(new URL('../output/water-optimization/', import.meta.url), { recursive: true })
await writeFile(new URL('../output/water-optimization/benchmark.json', import.meta.url), JSON.stringify(report, null, 2))
console.log(JSON.stringify(summary, null, 2))
