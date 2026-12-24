import { useState } from 'react'
import { LayoutGrid, Undo2 } from 'lucide-react'
import type { PlacedTool } from '@/types'
import { alignTools } from '@/lib/alignTools'

interface Props {
  tools: PlacedTool[]
  onChange: (tools: PlacedTool[]) => void
  width: number
  height: number
  margin: number
  padding: number
  wall: number
}

export function AutoAlign({ tools, onChange, width, height, margin, padding, wall }: Props) {
  const [last, setLast] = useState<{ before: PlacedTool[], after: PlacedTool[] | null } | null>(null)
  const undo = last?.after === tools
  const failed = last?.before === tools && !last.after

  function handleClick() {
    if (undo) {
      onChange(last.before)
      setLast(null)
      return
    }
    const after = alignTools(tools, width, height, margin, padding, wall)
    setLast({ before: tools, after })
    if (after) onChange(after)
  }

  const Icon = undo ? Undo2 : LayoutGrid
  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        title={undo ? 'Restore previous tool positions' : 'Centre all tools in evenly spaced rows and columns'}
        className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-[7px] text-[11px] font-medium cursor-pointer whitespace-nowrap text-text-muted hover:text-text-secondary hover:bg-accent-muted"
      >
        <Icon className="w-3.5 h-3.5" />
        {undo ? 'Undo align' : 'Auto-align'}
      </button>
      {failed && (
        <div role="status"
          className="absolute top-full mt-2 left-1/2 -translate-x-1/2 w-64 p-2 rounded-lg bg-elevated text-xs text-text-primary shadow-lg">
          No complete grid fits. Enlarge the bin or remove a tool.
          <button aria-label="Dismiss" className="ml-2" onClick={() => setLast(null)}>×</button>
        </div>
      )}
    </>
  )
}
