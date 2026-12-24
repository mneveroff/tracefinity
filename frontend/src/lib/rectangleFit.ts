import type { Point } from '@/types'
import { rotateGeometry } from './geometry'

export interface FitOptions {
  align: boolean
  radius: number
  padding: number
}

function hull(points: Point[]): Point[] {
  const sorted = [...points].sort((a, b) => a.x - b.x || a.y - b.y)
  function half(sequence: Point[]) {
    const result: Point[] = []
    for (const p of sequence) {
      while (result.length > 1) {
        const a = result[result.length - 2], b = result[result.length - 1]
        if ((b.x - a.x) * (p.y - a.y) > (b.y - a.y) * (p.x - a.x)) break
        result.pop()
      }
      result.push(p)
    }
    return result.slice(0, -1)
  }
  return half(sorted).concat(half(sorted.reverse()))
}

function bounds(points: Point[]) {
  let left = Infinity, top = Infinity, right = -Infinity, bottom = -Infinity
  for (const p of points) {
    left = Math.min(left, p.x)
    right = Math.max(right, p.x)
    top = Math.min(top, p.y)
    bottom = Math.max(bottom, p.y)
  }
  return {
    cx: (left + right) / 2, cy: (top + bottom) / 2,
    width: right - left, height: bottom - top,
  }
}

// One side of a minimum-area rectangle is parallel to a convex hull edge.
// Prefer the nearest equivalent rotation so an upright tool stays upright.
export function fitFrame(points: Point[], align: boolean) {
  if (points.length < 3 || points.some(p => !Number.isFinite(p.x) || !Number.isFinite(p.y))) return null
  const outline = hull(points)
  if (outline.length < 3) return null
  const { cx, cy, width, height } = bounds(outline)
  const center = { x: cx, y: cy }
  let bestArea = width * height
  let angle = 0
  if (align) {
    for (let i = 0; i < outline.length; i++) {
      const a = outline[i], b = outline[(i + 1) % outline.length]
      const deg = -Math.atan2(b.y - a.y, b.x - a.x) * 180 / Math.PI
      const correction = deg - 90 * Math.round(deg / 90)
      const box = bounds(rotateGeometry(outline, [], [], correction, center).points)
      const area = box.width * box.height
      if (area < bestArea - 1e-8 ||
          (Math.abs(area - bestArea) <= 1e-8 && Math.abs(correction) < Math.abs(angle))) {
        bestArea = area
        angle = correction
      }
    }
  }
  const trace = rotateGeometry(points, [], [], angle, center).points
  const box = bounds(trace)
  if (Math.min(box.width, box.height) < 1e-6) return null
  return { ...box, trace, angle, center, maxRadius: Math.min(box.width, box.height) / 2 }
}

export type FitFrame = NonNullable<ReturnType<typeof fitFrame>>

// Intersect successive tangents instead of inscribing chords inside the radius.
// For each tangent, compute how far the four sides must move out together
// to contain the entire trace. Extra user padding is added only once at the end.
export function fitRectangle(frame: FitFrame, options: FitOptions) {
  const { cx, cy, width, height, trace } = frame
  const radius = Math.max(0, Math.min(options.radius, frame.maxRadius))
  // Limit radial error to 0.025 mm for normal tools and bound work for extreme input.
  const segments = Math.ceil(Math.PI / (4 * Math.acos(radius / (radius + 0.025))))
  const steps = radius === 0 ? 1 : Math.min(256, Math.max(3, segments))
  const step = Math.PI / (2 * steps)
  let growth = 0
  for (let i = 1; i < steps; i++) {
    const nx = Math.cos(i * step), ny = Math.sin(i * step)
    for (const p of trace) {
      const dx = Math.abs(p.x - cx) - width / 2 + radius
      const dy = Math.abs(p.y - cy) - height / 2 + radius
      growth = Math.max(growth, (dx * nx + dy * ny - radius) / (nx + ny))
    }
  }
  const expansion = growth + Math.max(0, options.padding)
  const x = width / 2 + expansion - radius, y = height / 2 + expansion - radius
  const r = radius / Math.cos(step / 2)
  const points: Point[] = []
  for (let i = 0; i < 4 * steps; i++) {
    const angle = (i + 0.5) * step
    const cos = Math.cos(angle), sin = Math.sin(angle)
    points.push({ x: cx + Math.sign(cos) * x + r * cos, y: cy + Math.sign(sin) * y + r * sin })
  }
  return { points, radius, growth, width: width + 2 * expansion, height: height + 2 * expansion }
}
