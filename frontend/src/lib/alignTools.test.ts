import { expect, it } from 'vitest'
import { alignTools } from './alignTools'

it('centres two uneven columns, keeping cutouts, rings and placement properties together', () => {
  const tools = [0, 1].flatMap(col => [4, 2, 3, 0, 1].map(row => {
    const x = 9 + col * 77 + row / 3, y = 8 + 32 * row + col
    return {
      id: col + '-' + row, tool_id: 'box', name: 'Box', rotation: 180, depth_override: 9,
      points: [{x, y}, {x: x + 60.54, y}, {x: x + 60.54, y: y + 22.96}, {x, y: y + 22.96}],
      finger_holes: [{ id: 'a', x: x + 5, y: y + 5, radius: 2 }],
      interior_rings: [[{x: x + 7, y: y + 7}, {x: x + 9, y: y + 7}, {x: x + 9, y: y + 9}]],
    }
  }))
  const aligned = alignTools(tools, 168, 168, 7.7, 1, 1.6)!
  aligned.forEach((tool, i) => {
    const [col, row] = tools[i].id.split('-').map(Number)
    const {x, y} = tool.points[0]
    expect(x + 30.27).toBeCloseTo(84 + (col - 0.5) * 74.94667)
    expect(y + 11.48).toBeCloseTo(21.58 + row * 31.21)
    expect(tool.finger_holes[0].x - x).toBeCloseTo(5)
    expect(tool.interior_rings[0][0].y - y).toBeCloseTo(7)
    expect(tool.depth_override).toBe(9)
    expect(tool.rotation).toBe(180)
  })
})

it('includes rotated attached cutouts and the wall between pockets in fit checks', () => {
  const tool = {
    id: 'one', name: 'Tool', tool_id: 'tool', rotation: 0,
    points: [{x:0,y:0}, {x:30,y:0}, {x:30,y:15}, {x:0,y:15}],
    finger_holes: [{id:'a', shape:'rectangle' as const, x:15, y:10, width:20, height:4, radius:1, rotation:90}],
    interior_rings: [],
  }
  const tools = [tool, {...tool,id:'two'}]
  expect(alignTools(tools, 42, 54, 7.7, 1, 1.6)).toBeNull()
  expect(alignTools(tools, 42, 55, 7.7, 1, 1.6)).toHaveLength(2)
})
