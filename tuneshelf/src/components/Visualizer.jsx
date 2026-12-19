/**
 * Decorative animated bars in the song's accent colours. They animate while `playing`.
 * (Not audio-reactive - YouTube's cross-origin iframe doesn't expose its audio.)
 * Give the parent a height, e.g. className="h-10".
 */
export default function Visualizer({ playing, bars = 24, className = '' }) {
  return (
    <div className={`flex items-end gap-[3px] ${className}`} aria-hidden="true">
      {Array.from({ length: bars }, (_, i) => (
        <span
          key={i}
          className="viz-bar"
          style={{
            animationDuration: `${0.7 + ((i * 37) % 10) / 10}s`,
            animationDelay: `${-((i * 53) % 10) / 10}s`,
            animationPlayState: playing ? 'running' : 'paused',
          }}
        />
      ))}
    </div>
  );
}
