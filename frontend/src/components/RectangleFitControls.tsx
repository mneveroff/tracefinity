import { useEffect } from 'react'
import { RectangleHorizontal } from 'lucide-react'
import type { FitOptions, fitRectangle, FitFrame } from '@/lib/rectangleFit'

interface Props {
  options: FitOptions
  frame: FitFrame | null
  fit: ReturnType<typeof fitRectangle> | null
  onChange: (options: FitOptions) => void
  apply: () => void
  cancel: () => void
}

export function RectangleFitControls({ options, frame, fit, onChange, apply, cancel }: Props) {
  useEffect(() => {
    function escape(e: KeyboardEvent) {
      if (e.key === 'Escape') cancel()
    }
    window.addEventListener('keydown', escape)
    return () => window.removeEventListener('keydown', escape)
  }, [cancel])

  return (
    <div role="group" aria-label="Fit rectangle" className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2 px-2 py-1 text-xs text-text-secondary">
      <div className="flex items-center gap-2 font-medium text-text-primary">
        <RectangleHorizontal className="w-4 h-4 text-accent" />
        Fit rectangle
      </div>
      {fit && frame ? <>
        <label className="flex items-center gap-1.5 cursor-pointer" title="Straighten the smallest enclosing rectangle">
          <input type="checkbox" aria-label="Auto-align" checked={options.align} className="accent-accent"
            onChange={e => onChange({ ...options, align: e.target.checked })} />
          Auto-align
          <span className="tabular-nums text-accent">{frame.angle.toFixed(2)}°</span>
        </label>
        {(['radius', 'padding'] as const).map(key => {
          const label = key === 'radius' ? 'Corner radius' : 'Padding per side'
          const value = key === 'radius' ? fit.radius : options.padding
          return (
            <label key={key} className="flex items-center gap-2">
              {label}
              <input aria-label={label} type="range" className="w-24 accent-accent"
                min={0} max={key === 'radius' ? Math.floor(frame.maxRadius * 10) / 10 : 5}
                step={0.1} value={value}
                onChange={e => onChange({ ...options, [key]: Number(e.target.value) })} />
              <span className="tabular-nums text-text-primary">{value.toFixed(1)} mm</span>
            </label>
          )
        })}
      </> : <span>Fit needs a trace with a nonzero area.</span>}
      <div className="flex gap-2">
        <button className="rounded-[7px] px-3 py-1.5 hover:bg-border/50" onClick={cancel}>Cancel</button>
        <button className="rounded-[7px] px-3 py-1.5 bg-accent text-white font-medium disabled:opacity-40" disabled={!fit} onClick={apply}>Apply fit</button>
      </div>
      {fit && <p role="status" className="basis-full text-center text-[11px]">
        <strong className="text-text-primary tabular-nums">{fit.width.toFixed(2)} × {fit.height.toFixed(2)} mm</strong>
        {' · Dashed line shows the current trace. '}
        {fit.growth > 0.005 && `Added ${fit.growth.toFixed(2)} mm per side to keep corners outside the trace. `}
        Applies Accurate output. Bin clearance is separate.
      </p>}
    </div>
  )
}
