import { useEffect, useRef, type CSSProperties, type ReactNode } from 'react';

/**
 * One animation per section change: the incoming view slides in from the
 * direction of travel. Direction comes from the index delta, so the page
 * never sits through an empty exit phase.
 */
export function PageTransition({
  active,
  index,
  render,
}: {
  active: string;
  index: number;
  render: (id: string) => ReactNode;
}) {
  const previous = useRef(index);
  const direction = index >= previous.current ? 1 : -1;

  useEffect(() => {
    previous.current = index;
  }, [index]);

  return (
    <div key={active} className="page" style={{ '--page-dir': direction } as CSSProperties}>
      {render(active)}
    </div>
  );
}
