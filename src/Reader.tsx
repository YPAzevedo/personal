// The whole site as plain, selectable text.
import { useEffect, useRef } from 'react';
import { nice, readerLines } from './room/content/cartridges.js';
import { site } from './site';

interface Line { head: string; text: string; href: string | null }
export const linesOf = (cartridge: unknown) => readerLines(cartridge) as Line[];

export function Reader({ cartridges, onClose }: { cartridges: any[]; onClose: () => void }) {
  const title = useRef<HTMLHeadingElement>(null);
  useEffect(() => title.current?.focus({ preventScroll: true }), []);

  return (
    <div className="reader" role="dialog" aria-modal="true" aria-labelledby="reader-title" tabIndex={-1}
      onKeyDown={(e) => e.key === 'Escape' && onClose()}>
      <div>
        <div className="top">
          <h2 id="reader-title" ref={title} tabIndex={-1}>{site.name}</h2>
          <button className="link" onClick={onClose}>Close</button>
        </div>
        <p className="role">{site.role}</p>
        {cartridges.map((c) => (
          <section key={c.id}>
            <h3>{nice(c.title)}</h3>
            {linesOf(c).map((l, i) => (
              <p key={i}>{l.head && <strong>{l.head} </strong>}{l.href ? <a href={l.href}>{l.text}</a> : l.text}</p>
            ))}
          </section>
        ))}
      </div>
    </div>
  );
}
