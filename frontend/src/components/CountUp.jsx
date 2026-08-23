import { useEffect, useRef, useState } from 'react';

/**
 * Animates a number counting up from 0 (or its previous value) to `value`
 * over `duration` ms, using an eased curve. Pure CSS can't animate arbitrary
 * numeric text content, so this is the one place a tiny bit of JS earns its
 * keep - everything else in the app stays static/CSS-driven.
 */
export default function CountUp({ value, duration = 900, prefix = '', decimals = 0 }) {
  const [display, setDisplay] = useState(0);
  const fromRef = useRef(0);
  const rafRef = useRef(null);

  useEffect(() => {
    const from = fromRef.current;
    const to = Number(value) || 0;
    const start = performance.now();

    function tick(now) {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3); // ease-out cubic
      setDisplay(from + (to - from) * eased);
      if (t < 1) {
        rafRef.current = requestAnimationFrame(tick);
      } else {
        fromRef.current = to;
      }
    }
    rafRef.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafRef.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  return <>{prefix}{display.toFixed(decimals)}</>;
}
