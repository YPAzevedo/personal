// A cartridge only knows how to look and how to travel. Where it goes is decided elsewhere.
import { Model, Follower } from '../behaviors/index.js';

export const cartridge = (data) => ({
  id: data.id,
  behaviors: [
    Model((ctx) => ctx.cartridges.build(data, ctx.props().name)),
    Follower((model, pose) => {
      model.label.emissiveIntensity = pose.lit == null ? 0.32 : 0.22 + 0.16 * pose.lit;
    }),
    Announce,
  ],
});

const Announce = {
  name: 'Announce',
  start: (s, { model }) => [{ type: 'cart.ready', object: model.object, parts: model.parts }],
};
