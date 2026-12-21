// Starts the 3D room, turns browser events into messages for it, and returns what it reports back.
import { useEffect, useRef, useState } from 'react';
import { createRoom } from './room/room.js';
import { animation, site } from './site';
import { T } from './three';

export interface Target { key: string; label: string; pressed?: boolean; disabled?: boolean }
export interface View {
  mode: 'desk' | 'browse' | 'lamp' | 'play' | 'reader' | 'busy';
  targets: Target[];
  caption?: { title: string; detail: string; dot: string } | null;
  cart?: string | null;
  say?: string;
}
type Message = { type: string; [field: string]: unknown };

const EMPTY: View = { mode: 'desk', targets: [] };

export function useRoom() {
  const root = useRef<HTMLElement>(null), canvas = useRef<HTMLCanvasElement>(null);
  const post = useRef<(message: Message) => void>(() => {});
  const mode = useRef<View['mode']>('desk');
  const [view, setView] = useState<View>(EMPTY);
  const [status, setStatus] = useState<'loading' | 'ready' | 'unsupported'>('loading');

  useEffect(() => {
    try {
      const room = createRoom({
        T, root: root.current, canvas: canvas.current, config: animation, props: site,
        publish: (next: Partial<View>) => {
          mode.current = next.mode ?? 'desk';
          setView({ ...EMPTY, ...next });
        },
      });
      post.current = room.post;
      setStatus('ready');
      const stopListening = listen(root.current!, canvas.current!, room.post, () => mode.current);
      return () => {
        stopListening();
        room.dispose();
      };
    } catch (error) {
      console.error(error);
      setStatus('unsupported');
    }
  }, []);

  return { root, canvas, view, status, post: (message: Message) => post.current(message) };
}

function listen(root: HTMLElement, canvas: HTMLElement, post: (m: Message) => void, mode: () => View['mode']) {
  const stop = new AbortController(), { signal } = stop;

  const pointer = (type: string, kind: string) =>
    canvas.addEventListener(type as 'pointerdown', (e) => {
      root.dataset.keys = 'off'; // hides the keyboard outline
      if (kind === 'down') canvas.setPointerCapture(e.pointerId);
      post({ type: 'pointer.event', kind, x: e.clientX, y: e.clientY });
    }, { signal });
  pointer('pointerdown', 'down');
  pointer('pointermove', 'move');
  pointer('pointerup', 'up');
  pointer('pointercancel', 'cancel');
  pointer('pointerleave', 'leave');

  canvas.addEventListener('wheel', (e) => {
    if (mode() !== 'browse') return;
    e.preventDefault();
    post({ type: 'wheel.turn', delta: Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY });
  }, { signal, passive: false });

  const key = (type: 'keydown' | 'keyup') =>
    window.addEventListener(type, (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      root.dataset.keys = 'on';
      const onControl = e.target instanceof Element && e.target.closest('button, a');
      if (onControl && (e.key === 'Enter' || e.key === ' ')) return; // the control handles these itself
      if (e.key.startsWith('Arrow') && mode() !== 'reader') e.preventDefault();
      post({ type: 'key.event', key: e.key, down: type === 'keydown' });
    }, { signal });
  key('keydown');
  key('keyup');

  return () => stop.abort();
}
