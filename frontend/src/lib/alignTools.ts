import type { PlacedTool, Point } from '@/types'
import { isRectangularCutout } from './cutouts'

export function translateTool(tool: PlacedTool, dx: number, dy: number): PlacedTool {
  const move = <T extends Point>(p: T) => ({ ...p, x: p.x + dx, y: p.y + dy })
  return {
    ...tool,
    points: tool.points.map(move),
    finger_holes: tool.finger_holes.map(move),
    interior_rings: (tool.interior_rings ?? []).map(ring => ring.map(move)),
  }
}

function footprint(tool: PlacedTool, index: number) {
  let left = Infinity, top = Infinity, right = -Infinity, bottom = -Infinity
  function include(x: number, y: number) {
    left = Math.min(left, x)
    right = Math.max(right, x)
    top = Math.min(top, y)
    bottom = Math.max(bottom, y)
  }
  for (const p of tool.points) include(p.x, p.y)
  for (const hole of tool.finger_holes) {
    let dx = hole.radius, dy = hole.radius
    if (isRectangularCutout(hole.shape) || hole.shape === 'square') {
      const angle = (hole.rotation ?? 0) * Math.PI / 180
      const c = Math.abs(Math.cos(angle)), s = Math.abs(Math.sin(angle))
      const w = hole.shape !== 'square' && hole.width ? hole.width / 2 : hole.radius
      const h = hole.shape !== 'square' && hole.height ? hole.height / 2 : hole.radius
      dx = c * w + s * h
      dy = s * w + c * h
    }
    include(hole.x - dx, hole.y - dy)
    include(hole.x + dx, hole.y + dy)
  }
  return { index, x: (left + right) / 2, y: (top + bottom) / 2, w: right - left, h: bottom - top }
}

// Leave equal space between pocket edges and at both ends inside the wall.
function centres(sizes: number[], span: number, margin: number, padding: number, wall: number) {
  const gap = (span - margin - sizes.reduce((a, b) => a + b, 0)
    - 2 * padding * (sizes.length - 1)) / (sizes.length + 1)
  if (gap < 0 || (sizes.length > 1 && gap < wall)) return null
  let cursor = margin / 2 + gap
  return sizes.map(size => {
    const centre = cursor + size / 2
    cursor += size + 2 * padding + gap
    return centre
  })
}

// Try full rectangular grids. Keep reading order within rows and prefer
// the grid that moves the current placements the shortest distance.
export function alignTools(tools: PlacedTool[], width: number, height: number,
  margin: number, padding: number, wall: number): PlacedTool[] | null {
  const boxes = tools.map(footprint).sort((a, b) => a.y - b.y)
  let best: Point[] | null = null
  let cost = Infinity
  for (let cols = 1; cols <= boxes.length; cols++) {
    if (boxes.length % cols !== 0) continue
    const rows = boxes.length / cols
    const widths = Array<number>(cols).fill(0), heights = Array<number>(rows).fill(0)
    const grid = Array.from({ length: rows }, (_, row) => {
      const cells = boxes.slice(row * cols, (row + 1) * cols).sort((a, b) => a.x - b.x)
      cells.forEach((cell, col) => {
        widths[col] = Math.max(widths[col], cell.w)
        heights[row] = Math.max(heights[row], cell.h)
      })
      return cells
    })
    const xs = centres(widths, width, margin, padding, wall)
    const ys = centres(heights, height, margin, padding, wall)
    if (!xs || !ys) continue
    const shifts: Point[] = []
    let distance = 0
    grid.forEach((row, r) => row.forEach((box, c) => {
      const x = xs[c] - box.x, y = ys[r] - box.y
      shifts[box.index] = { x, y }
      distance += x * x + y * y
    }))
    if (distance < cost) {
      cost = distance
      best = shifts
    }
  }
  return best?.map(({ x, y }, i) => translateTool(tools[i], x, y)) ?? null
}
