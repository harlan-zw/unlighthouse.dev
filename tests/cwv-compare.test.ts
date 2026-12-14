import assert from 'node:assert/strict'
import test from 'node:test'
import { computeNormalizedCwvScore, pickCwvCompareWinners } from '../layers/tools/server/utils/cwv-compare.ts'

test('normalized tiebreaker prevents millisecond LCP differences from drowning out CLS', () => {
  // Both sites pass all 3 Core Web Vitals (cwvScore = 3).
  // Site B is 50ms faster on LCP (0.02 ratio gain) but has 9x worse CLS (0.80 ratio penalty).
  // Under the old raw-sum tiebreaker (lcp + cls), Site B wrongly won (1950.09 < 2000.01).
  const siteA = {
    url: 'https://stable.example',
    hasData: true,
    cwvScore: 3,
    current: {
      lcp: { p75: 2000 },
      cls: { p75: 0.01 },
      inp: { p75: 120 },
      fcp: { p75: 1200 },
      ttfb: { p75: 500 },
    },
  }
  const siteB = {
    url: 'https://shifty.example',
    hasData: true,
    cwvScore: 3,
    current: {
      lcp: { p75: 1950 },
      cls: { p75: 0.09 },
      inp: { p75: 120 },
      fcp: { p75: 1200 },
      ttfb: { p75: 500 },
    },
  }

  assert.ok(computeNormalizedCwvScore(siteA.current) < computeNormalizedCwvScore(siteB.current))

  const winners = pickCwvCompareWinners([siteA, siteB])
  assert.equal(winners.lcp, 'https://shifty.example')
  assert.equal(winners.cls, 'https://stable.example')
  assert.equal(winners.overall, 'https://stable.example')
})

test('higher CWV pass count still beats lower normalized score', () => {
  const passesAll = {
    url: 'https://passes-all.example',
    hasData: true,
    cwvScore: 3,
    current: {
      lcp: { p75: 2400 },
      cls: { p75: 0.09 },
      inp: { p75: 190 },
      fcp: { p75: 1700 },
      ttfb: { p75: 750 },
    },
  }
  const failsCls = {
    url: 'https://fails-cls.example',
    hasData: true,
    cwvScore: 2,
    current: {
      lcp: { p75: 800 },
      cls: { p75: 0.15 },
      inp: { p75: 50 },
      fcp: { p75: 500 },
      ttfb: { p75: 150 },
    },
  }

  const winners = pickCwvCompareWinners([failsCls, passesAll])
  assert.equal(winners.overall, 'https://passes-all.example')
})

test('missing metrics incur a penalty so incomplete data does not unfairly win ties', () => {
  const complete = {
    url: 'https://complete.example',
    hasData: true,
    cwvScore: 2,
    current: {
      lcp: { p75: 1800 },
      cls: { p75: 0.05 },
      inp: { p75: 250 },
      fcp: { p75: 1200 },
      ttfb: { p75: 400 },
    },
  }
  const incomplete = {
    url: 'https://incomplete.example',
    hasData: true,
    cwvScore: 2,
    current: {
      lcp: { p75: 1700 },
      cls: { p75: 0.04 },
    },
  }

  const winners = pickCwvCompareWinners([incomplete, complete])
  assert.equal(winners.overall, 'https://complete.example')
})
