import { useState } from 'react';
import { Reader, linesOf } from './Reader';
import { buildList, nice } from './room/content/cartridges.js';
import { site } from './site';
import { useRoom, type View } from './useRoom';

const cartridges: any[] = buildList(site);

export function App() {
  const { root, canvas, view, status, post } = useRoom();
  const [reading, setReading] = useState(false); // only used when the 3D room can't run
  const cart = cartridges.find((c) => c.id === view.cart), busy = view.mode === 'busy';
  const showReader = reading || view.mode === 'reader', press = (key: string) => () => post({ type: 'button.press', key });

  return (
    <main className="stage" ref={root}>
      <canvas ref={canvas} aria-hidden="true" />

      <header className="header">
        <div>
          <h1>{site.name}</h1>
          <p className="corner">{site.role}</p>
        </div>
        <div className="signal corner" aria-hidden="true">
          <div><Dot color={busy ? '#e8b04a' : cart ? cart.color : '#4a5068'} />{busy ? 'LOADING' : cart ? 'ON AIR' : 'NO SIGNAL'}</div>
          <div>CH {cart ? cart.ch : '--'}</div>
        </div>
      </header>
      <p className="hint" aria-hidden="true">{hintFor(view, cart)}</p>

      <p className="sr">
        A dark desk with an old TV, a game console, a lava lamp and a cardboard box of cartridges. Each cartridge is a page.
        Pick one to see it on the TV, or read everything as text.
      </p>
      {/* invisible buttons; the room keeps each one exactly over its object */}
      <div role="group" aria-label="Things in the room">
        {!showReader && view.targets.map((t) => (
          <button
            key={t.key} className="spot" data-target={t.key} aria-label={t.label} aria-pressed={t.pressed} aria-disabled={!!t.disabled}
            onClick={press(t.key)} onFocus={() => post({ type: 'button.focus', key: t.key })}
          />
        ))}
      </div>

      {status === 'ready' && ['desk', 'play', 'busy'].includes(view.mode) && (
        <div className="footer" aria-hidden="true">
          <button className="link" tabIndex={-1} onClick={press('console/open')}>
            Open the box <span className="count">{String(cartridges.length).padStart(2, '0')}</span>
          </button>
          <button className="link" tabIndex={-1} onClick={press('console/eject')} style={{ opacity: cart && !busy ? 1 : 0.45 }}>
            <Dot color={cart ? cart.color : '#5c6378'} />Eject
          </button>
        </div>
      )}

      {view.caption && (
        <div aria-hidden="true">
          <div className="cap"><Dot color={view.caption.dot} /><strong>{view.caption.title}</strong><small>{view.caption.detail}</small></div>
          <p className="cap-hint">
            {view.mode === 'browse'
              ? 'Tap the sides or swipe to turn · swipe up to see the back · tap the desk to put them back'
              : 'Tap a wax drop or a glass bead · tap the desk to go back'}
          </p>
        </div>
      )}

      {status === 'loading' && <p className="notice pulse">WARMING UP THE TUBE</p>}
      {status === 'unsupported' && (
        <div className="notice">
          <p>The 3D room can't run in this browser.</p>
          <button className="link" onClick={() => setReading(true)}>Read everything as text</button>
        </div>
      )}

      <p className="sr" role="status">{view.say}</p>
      {cart && !busy && !showReader && (
        <section className="sr" aria-label={`On the TV: ${nice(cart.title)}`}>
          {linesOf(cart).map((l, i) => <p key={i}>{l.head} {l.text}</p>)}
        </section>
      )}
      {showReader && <Reader cartridges={cartridges} onClose={() => { setReading(false); post({ type: 'mode.leave' }); }} />}
    </main>
  );
}

const Dot = ({ color }: { color: string }) => <span className="dot" style={{ background: color, boxShadow: `0 0 8px ${color}` }} />;

function hintFor({ mode }: View, cart: any) {
  if (mode === 'browse') return 'Swipe or use the arrows. Tap the front cartridge to play';
  if (mode === 'lamp') return 'Pick a wax and a liquid. Arrows work too';
  if (mode === 'busy') return 'Loading cartridge...';
  if (!cart) return 'Click the box to pick a cartridge, or the lamp to recolour it';
  return cart.kind === 'game' ? 'Move over the screen or use W / S. Click to serve' : `Now playing: ${cart.title.toLowerCase()}`;
}
