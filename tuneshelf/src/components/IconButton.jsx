import { forwardRef } from 'react';
import { cn } from '../lib/utils.js';

/**
 * Round icon-only button. `label` is required: it becomes the accessible name and tooltip.
 * Pass `pressed` for toggle buttons (shuffle, favourite...) so screen readers announce state.
 */
const IconButton = forwardRef(function IconButton({ label, pressed, className, children, ...props }, ref) {
  return (
    <button
      ref={ref}
      type="button"
      aria-label={label}
      title={label}
      aria-pressed={pressed}
      className={cn('icon-btn', className)}
      {...props}
    >
      {children}
    </button>
  );
});

export default IconButton;
