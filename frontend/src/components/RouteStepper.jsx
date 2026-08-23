const STAGES = ['Created', 'Picked Up', 'In Transit', 'Out for Delivery', 'Delivered'];
const ICONS = { Created: '●', 'Picked Up': '▲', 'In Transit': '➤', 'Out for Delivery': '◆', Delivered: '✓' };

export default function RouteStepper({ status }) {
  const isTerminalBad = status === 'Failed' || status === 'Rescheduled' || status === 'Cancelled';
  const currentIndex = isTerminalBad ? -1 : STAGES.indexOf(status);

  return (
    <div className="node-graph">
      {STAGES.map((stage, i) => {
        const done = !isTerminalBad && i < currentIndex;
        const current = !isTerminalBad && i === currentIndex;
        const stateClass = done ? 'done' : current ? 'current' : '';
        return (
          <div key={stage} className={`node-stage ${stateClass}`}>
            <div className={`node-connector ${done || current ? 'filled' : ''}`} />
            <div className={`node-dot ${done ? 'done' : ''} ${current ? 'current' : ''}`}>
              {done ? '✓' : ICONS[stage]}
            </div>
            <div className="node-stage-label">{stage}</div>
          </div>
        );
      })}
      {isTerminalBad && (
        <div className="node-stage current">
          <div className="node-connector filled" style={{ background: 'var(--rose)' }} />
          <div className="node-dot failed">✕</div>
          <div className="node-stage-label" style={{ color: 'var(--rose)' }}>{status}</div>
        </div>
      )}
    </div>
  );
}
