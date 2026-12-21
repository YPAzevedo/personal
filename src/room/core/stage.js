// The runtime. Entities are lists of behaviors; behaviors only talk by messages.
//
//   behavior = {
//     name,
//     init(ctx)              → its private state
//     start(state, ctx)      → messages (optional, runs once after init)
//     on: { 'type': (state, message, ctx) → messages }
//     frame(state, ctx)      → messages (optional, every animation frame)
//   }
//
// A returned message travels one of three ways:
//   { type, ... }              to whoever the wiring table lists for that type
//   { type, ..., to: id }      to an address learned from a message or from content
//   { type, ..., local: true } to the other behaviors of the same entity
// Add `after: ms` to any of them to send it later.

const MAX_ROUNDS = 16; // a tap can ripple this far within one frame

export function createStage({ wiring, clock, check }) {
  const entities = new Map();
  let inbox = [];
  let waiting = [];

  function add(definition, context) {
    const entity = {
      id: definition.id,
      context: { ...context, id: definition.id },
      slots: definition.behaviors.map((behavior) => ({ behavior, state: null })),
    };
    entities.set(entity.id, entity);
    for (const slot of entity.slots) slot.state = slot.behavior.init ? slot.behavior.init(entity.context) : {};
    for (const slot of entity.slots) run(entity, slot, slot.behavior.start, [slot.state, entity.context]);
  }

  function remove(id) {
    const entity = entities.get(id);
    if (!entity) return;
    for (const slot of entity.slots) if (slot.behavior.stop) slot.behavior.stop(slot.state, entity.context);
    entities.delete(id);
  }

  function tick() {
    releaseDue();
    for (let round = 0; inbox.length && round < MAX_ROUNDS; round++) {
      const batch = inbox;
      inbox = [];
      batch.forEach(deliver);
    }
    for (const entity of entities.values()) {
      for (const slot of entity.slots) run(entity, slot, slot.behavior.frame, [slot.state, entity.context]);
    }
  }

  function releaseDue() {
    const due = waiting.filter((w) => w.at <= clock.now);
    if (!due.length) return;
    waiting = waiting.filter((w) => w.at > clock.now);
    due.sort((a, b) => a.at - b.at).forEach((w) => inbox.push(w.envelope));
  }

  function deliver({ to, message }) {
    const entity = entities.get(to);
    if (!entity) return;
    for (const slot of entity.slots) {
      const handler = slot.behavior.on && slot.behavior.on[message.type];
      run(entity, slot, handler, [slot.state, message, entity.context]);
    }
  }

  // One failing behavior is reported by name and never stops the frame.
  function run(entity, slot, fn, args) {
    if (!fn) return;
    try {
      const messages = fn(...args);
      if (messages) for (const message of messages) if (message) send(entity.id, message);
    } catch (error) {
      console.error(`${entity.id} › ${slot.behavior.name}`, error);
    }
  }

  function send(from, { to, local, after, ...data }) {
    const message = { ...data, from };
    if (check && !local) check(message);
    const addresses = local ? [from] : to ? [to] : wiring[message.type] || [];
    for (const address of addresses) {
      const envelope = { to: address, message };
      if (after) waiting.push({ at: clock.now + after, envelope });
      else inbox.push(envelope);
    }
  }

  return { add, remove, tick, post: (message) => send('outside', message) };
}
