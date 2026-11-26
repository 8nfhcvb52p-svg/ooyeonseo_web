import { test } from 'node:test'
import assert from 'node:assert/strict'
import { DEFAULT_FIGURE, cleanFigure, discoverFigure, figureSignature, parseCollection, randomFigure, renderFigure, validFigure } from '../src/figure-model.ts'

test('shape readings are deterministic and contrasting compositions produce different types', () => {
  const round = discoverFigure(DEFAULT_FIGURE)
  const angular = discoverFigure({ ...DEFAULT_FIGURE, head: 'triangle', body: 'diamond', armDirection: 'up', armShape: 'bent', legLength: 150 })
  const solid = discoverFigure({ ...DEFAULT_FIGURE, head: 'square', body: 'rectangle', armShape: 'straight', armDirection: 'down', legDirection: 'parallel', texture: 'plain' })
  assert.deepEqual(round, discoverFigure({ ...DEFAULT_FIGURE }))
  assert.notEqual(round.key, angular.key)
  assert.notEqual(solid.key, angular.key)
  assert.match(round.readings[0]!.text, /둥근/)
  assert.match(angular.readings[0]!.text, /뾰족/)
  assert.match(solid.readings[1]!.text, /직사각형/)
})

test('random creations stay inside the editable range and render without invalid geometry', () => {
  for (let i = 0; i < 100; i++) {
    const figure = randomFigure()
    assert.ok(validFigure(figure))
    const svg = renderFigure(figure)
    assert.doesNotMatch(svg, /NaN|undefined|Infinity/)
    assert.match(svg, /viewBox="0 0 480 600"/)
  }
  assert.equal(validFigure({ ...DEFAULT_FIGURE, armLength: -1 }), false)
  assert.equal(validFigure({ ...DEFAULT_FIGURE, color: 'red" onload="alert(1)' }), false)
})

test('collection parsing tolerates corrupt storage and rejects invalid or duplicate records', () => {
  const valid = { id: 'saved-figure', createdAt: 1_700_000_000_000, figure: DEFAULT_FIGURE }
  assert.deepEqual(parseCollection('{broken'), [])
  assert.deepEqual(parseCollection('null'), [])
  const records = [null, valid, valid, { ...valid, id: '<script>' }, { ...valid, id: 'bad-date', createdAt: 1e30 }, { ...valid, id: 'bad-figure', figure: { ...DEFAULT_FIGURE, texture: 'unknown' } }]
  assert.deepEqual(parseCollection(JSON.stringify(records)), [{ ...valid, figure: cleanFigure(DEFAULT_FIGURE) }])
  assert.equal(figureSignature(DEFAULT_FIGURE), figureSignature({ ...DEFAULT_FIGURE, color: '#FF006F' }))
})

test('exported SVG is standalone and each figure owns all its mask and texture references', () => {
  const a = renderFigure(DEFAULT_FIGURE, { export: true }), b = renderFigure(DEFAULT_FIGURE)
  const ids = new Set([...a.matchAll(/id="([^"]+)"/g)].map(match => match[1]))
  for (const ref of a.matchAll(/url\(#([^)]+)\)/g)) assert.ok(ids.has(ref[1]))
  for (const id of ids) assert.ok(!b.includes(`id="${id}"`))
  assert.match(a, /xmlns="http:\/\/www.w3.org\/2000\/svg"/)
  assert.match(a, /width="960" height="1200"/)
  assert.doesNotMatch(a, /https?:\/\/(?!www.w3.org)/)
})
