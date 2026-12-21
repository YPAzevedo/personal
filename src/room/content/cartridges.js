// Turns the content in site.ts into the list of cartridges, and cartridges into readable text.
import { hexMix, okHex } from '../core/canvas.js';
import { STYLES } from '../art/labels.js';
export function parseBody(body) {
  var rows = [],
    n = 0;
  String(body || '')
    .split(/\r?\n|\s\/\/\s/)
    .forEach(function (raw) {
      var l = raw.trim(),
        m;
      if (!l) return;
      if (/^[-*]\s+/.test(l)) {
        var parts = l.replace(/^[-*]\s+/, '').split('|');
        n++;
        rows.push({ t: 'item', tag: '1-' + n, title: parts[0].trim(), desc: parts.slice(1).join('|').trim() });
      } else if ((m = l.match(/^([^:]{1,9}):\s+(.+)$/)) && !/^https?$/i.test(m[1]))
        rows.push({ t: 'kv', k: m[1].trim().toUpperCase(), v: m[2].trim() });
      else rows.push({ t: 'p', text: l });
    });
  return rows;
}
const MOST = 6; // how many fit in the box

export function buildList({ cartridges }) {
  return cartridges.slice(0, MOST).map((c, i) => {
    const color = okHex(c.color, '#5b97ee');
    return {
      id: `c${i + 1}`,
      kind: c.kind || 'page',
      style: STYLES[c.style] ? c.style : 'pocket',
      title: c.title.trim().toUpperCase().slice(0, 18),
      tag: (c.tag || '').trim().toUpperCase().slice(0, 24),
      color,
      deep: hexMix(color, '#0d0e14', 0.8),
      icon: c.icon,
      body: c.body,
      rows: parseBody(c.body),
      ch: String(i + 1).padStart(2, '0'),
    };
  });
}
export function listKey(props) {
  return (
    JSON.stringify(
      buildList(props).map(function (c) {
        return [c.id, c.kind, c.style, c.title, c.tag, c.color, c.icon, c.body];
      }),
    ) +
    '|' +
    (props.name ?? '')
  );
}
export function nice(t) {
  return t.charAt(0) + t.slice(1).toLowerCase();
}
// the same content as the TV screens, as real text for the text version
export function readerLines(c) {
  if (c.kind === 'game')
    return [
      {
        head: '',
        text: 'A paddle game against the computer. The first to 7 points wins. Move with W and S, the arrow keys, or by dragging on the screen. Press Space or tap to serve.',
        href: null,
        plain: true,
      },
    ];
  return c.rows.map(function (r) {
    if (r.t === 'kv') {
      var v = String(r.v).trim(),
        href = /^[^\s@\[\]]+@[^\s@\[\]]+\.[^\s@\[\]]+$/.test(v)
          ? 'mailto:' + v.toLowerCase()
          : /^https?:\/\/\S+$/i.test(v)
            ? v
            : /^[\w-]+(\.[\w-]+)+(\/\S*)?$/.test(v)
              ? 'https://' + v.toLowerCase()
              : null;
      return { head: nice(r.k) + ':', text: r.v, href: href, plain: !href };
    }
    if (r.t === 'item') return { head: r.title + (r.desc ? '.' : ''), text: r.desc || '', href: null, plain: true };
    return { head: '', text: r.text, href: null, plain: true };
  });
}
