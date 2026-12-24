// @vitest-environment jsdom
import type { PlacedTool } from '@/types'
import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { BinEditor } from './BinEditor'
import { SNAP_GRID } from '@/lib/constants'

const baseProps = {
  placedTools: [],
  onPlacedToolsChange: () => {},
  textLabels: [],
  onTextLabelsChange: () => {},
  gridX: 2,
  gridY: 2,
  partialBins: false,
  partialBinsValues: [false, false],
  wallThickness: 1.6,
  fitMargin: 7.7,
  pocketPadding: 1,
  defaultCutoutDepth: 10,
  maxCutoutDepth: 20,
}

describe('BinEditor snap to grid', () => {
  afterEach(cleanup)

  it('defaults to off', () => {
    render(<BinEditor {...baseProps} />)

    expect(screen.getByTitle(`Snap to ${SNAP_GRID}mm grid (off)`)).toBeTruthy()
  })

  it('can be toggled on', () => {
    render(<BinEditor {...baseProps} />)

    fireEvent.click(screen.getByTitle(`Snap to ${SNAP_GRID}mm grid (off)`))

    expect(screen.getByTitle(`Snap to ${SNAP_GRID}mm grid (on)`)).toBeTruthy()
  })
})

describe('BinEditor auto-align', () => {
  afterEach(cleanup)

  const tools = [50, 10, 80, 130, 155].map((y, i) => ({
    id: String(i), tool_id: 'deck', name: 'Deck', rotation: 0,
    points: [{ x: 8 + i, y }, { x: 68 + i, y }, { x: 68 + i, y: y + 23 }, { x: 8 + i, y: y + 23 }],
    finger_holes: [], interior_rings: [],
  }))

  it('aligns the existing order and can undo the whole move', () => {
    let current: PlacedTool[] = tools
    const editor = () => <BinEditor {...baseProps} gridY={4} placedTools={current}
      onPlacedToolsChange={value => { current = value }} />
    const { rerender } = render(editor())
    fireEvent.click(screen.getByText('Auto-align'))
    expect(current.every(t => t.points[0].x === 12)).toBe(true)
    expect(current[1].points[0].y).toBeCloseTo(10.07)
    expect(current[2].points[0].y).toBeCloseTo(72.5)
    rerender(editor())
    fireEvent.click(screen.getByText('Undo align'))
    expect(current).toEqual(tools)
  })

  it('keeps the layout intact when it cannot fit', () => {
    render(<BinEditor {...baseProps} placedTools={tools} onPlacedToolsChange={() => { throw Error('moved') }} />)
    fireEvent.click(screen.getByText('Auto-align'))
    expect(screen.getByRole('status').textContent).toContain('No complete grid fits')
  })
})
