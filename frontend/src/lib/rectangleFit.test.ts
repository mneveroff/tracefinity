import { describe, expect, it } from 'vitest'
import { rotateGeometry, sizeOf } from './geometry'
import { fitFrame, fitRectangle } from './rectangleFit'

const base = [{ x: -88, y: -7 }, { x: 88, y: -7 }, { x: 88, y: 7 }, { x: -88, y: 7 }]
const options = { radius: 1.5, align: true, padding: 0 }

describe('rectangle fitting', () => {
  it.each([-5, 3.7, 4.8, 0])('removes %d° of tilt from an uneven trace', angle => {
    const pts = rotateGeometry([...base, base[3], { x: -86, y: 0 }], [], [], angle).points
    const frame = fitFrame(pts, true)!
    expect(frame.angle).toBeCloseTo(-angle)
    expect(frame.width).toBeCloseTo(176)
    expect(frame.height).toBeCloseTo(14)
    expect(fitFrame(pts.reverse(), true)!.angle).toBeCloseTo(-angle)
  })

  it('keeps a vertical tool upright and supports fitting in the current axes', () => {
    const pts = rotateGeometry(base, [], [], 87).points
    expect(fitFrame(pts, true)!.angle).toBeCloseTo(3)
    expect(fitFrame(pts, false)!.angle).toBe(0)
    expect(fitFrame(pts, false)!.width).toBeCloseTo(sizeOf(pts).width)
  })

  it('fits square corners exactly and adds padding once per side', () => {
    const rect = fitRectangle(fitFrame(base, true)!, { ...options, radius: 0, padding: .2 })
    expect(rect.points).toHaveLength(4)
    expect(sizeOf(rect.points)).toEqual({ width: 176.4, height: 14.4 })
  })

  it.each([.1, 1.5, 2, 8])('contains the whole trace plus padding at radius %d', radius => {
    const frame = fitFrame(base, true)!
    const fit = fitRectangle(frame, { ...options, radius, padding: .3 })
    expect(fit.radius).toBeLessThanOrEqual(7)
    expect(fit.growth).toBeGreaterThan(0)
    for (const [i, a] of fit.points.entries()) {
      const b = fit.points[(i + 1) % fit.points.length]
      const dx = b.x - a.x, dy = b.y - a.y
      for (const p of frame.trace) {
        const gap = (dx * (p.y - a.y) - dy * (p.x - a.x)) / Math.hypot(dx, dy)
        expect(gap).toBeGreaterThanOrEqual(.3 - 1e-8)
      }
    }
  })

  it('does not inflate an already rounded outline', () => {
    const first = fitRectangle(fitFrame(base, true)!, options)
    const second = fitRectangle(fitFrame(first.points, true)!, options)
    expect(second.growth).toBeCloseTo(0)
    expect(second.width).toBeCloseTo(first.width)
  })

  it('declines an empty or degenerate outline', () => {
    expect(fitFrame([], true)).toBeNull()
    expect(fitFrame([base[0], base[0], base[1]], true)).toBeNull()
  })
})
