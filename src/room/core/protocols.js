// Every message in the room, and the fields it must carry.
// This file is the contract between modules: they share these names and nothing else.

export const PROTOCOLS = {
  // things that can be pressed, by finger, mouse, keyboard or screen reader
  'target.offer': ['targets'], //   entity → access: everything of mine that can be pressed
  'target.press': ['part', 'by'], //   access → owner
  'target.hover': ['part'], //   access → owner (part is null when it ends)
  'target.miss': ['x', 'y'], //   access → whoever cares: pressed on nothing
  'target.focus': ['part'], //   entity → access: move keyboard focus here

  // raw input, translated once
  'pointer.event': ['kind', 'x', 'y'],
  'button.press': ['key'],
  'button.focus': ['key'],
  'key.event': ['key', 'down'],
  'drag.move': ['dx', 'dy'],
  'drag.end': ['dx', 'dy', 'speed'],
  'wheel.turn': ['delta'],
  'key.browse': ['key', 'down'],
  'key.lamp': ['key', 'down'],
  'key.play': ['key', 'down'],

  // what the room is doing right now
  'mode.enter': ['mode'],
  'mode.leave': [],
  'mode.rest': ['mode'], //   where leaving should return to
  'mode.changed': ['mode', 'was'],

  // cartridges
  'cart.ready': ['object', 'parts'],
  'motion.follow': ['pose', 'ms'], //   travel to a pose over time, then stay with it
  'shelf.open': [],
  'shelf.take': ['cart'], //   take this cartridge back
  'media.insert': ['cart'],
  'media.eject': [],
  'media.changed': ['cart'], //   what is in the slot now (null = nothing)

  // the television
  'screen.power': ['on', 'ms'],
  'screen.show': ['cart', 'boot'],
  'light.level': ['value'],
  'camera.shot': ['shot'],
  'camera.steady': ['on'],

  // picking one of several values
  'choice.open': ['groups', 'values', 'at', 'shot'],
  'choice.value': ['values'],
  'choice.close': [],
  'choice.made': ['group', 'value'],

  // the outside world
  'motion.toggle': [],
  'motion.changed': ['paused'],
  'content.changed': [],
  'props.changed': [],
  'view.patch': ['patch'],
  say: ['text'],
};

export function checkMessage(message) {
  const fields = PROTOCOLS[message.type];
  if (!fields) throw new Error(`"${message.type}" is not in the protocols`);
  for (const field of fields) if (!(field in message)) throw new Error(`"${message.type}" needs "${field}"`);
}
