import { cn } from '../lib/utils.js';

/** Themed range input. The filled part is drawn via the --pct CSS variable. */
export default function Slider({ value, max = 100, step = 1, label, valueText, onChange, onCommit, className }) {
  const pct = max > 0 ? Math.min(100, Math.max(0, (value / max) * 100)) : 0;
  return (
    <input
      type="range"
      min={0}
      max={max}
      step={step}
      value={value}
      aria-label={label}
      aria-valuetext={valueText}
      className={cn('slider w-full', className)}
      style={{ '--pct': `${pct}%` }}
      onChange={(e) => onChange(Number(e.target.value))}
      onPointerUp={onCommit}
      onKeyUp={onCommit}
      onBlur={onCommit}
    />
  );
}
