const STAGES = ['Created', 'Picked Up', 'In Transit', 'Out for Delivery', 'Delivered'];
const ICONS = { Created: '●', 'Picked Up': '▲', 'In Transit': '➤', 'Out for Delivery': '◆', Delivered: '✓' };

export default function RouteStepper({ status }) {
  const isFailed = status === 'Failed' || status === 'Rescheduled';
  const currentIndex = isFailed ? -1 : STAGES.indexOf(status);

  return (
    <div className="route-stepper">
      {STAGES.map((stage, i) => {
        const done = !isFailed && i < currentIndex;
        const current = !isFailed && i === currentIndex;
        const stateClass = done ? 'done' : current ? 'current' : '';
        return (
          <div key={stage} className={`route-stage ${stateClass}`}>
            <div className={`route-line ${done || current ? 'filled' : ''}`} />
            <div className={`route-dot ${done ? 'done' : ''} ${current ? 'current' : ''}`}>
              {done ? '✓' : ICONS[stage]}
            </div>
            <div className="route-stage-label">{stage}</div>
          </div>
        );
      })}
      {isFailed && (
        <div className="route-stage current">
          <div className="route-line filled" style={{ background: 'var(--danger)' }} />
          <div className="route-dot failed">✕</div>
          <div className="route-stage-label" style={{ color: 'var(--danger)' }}>{status}</div>
        </div>
      )}
    </div>
  );
}
