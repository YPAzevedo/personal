// Tells the page what is playing, for the small lettering in the corners.
export const status = () => ({ id: 'status', behaviors: [NowPlaying] });

const NowPlaying = {
  name: 'NowPlaying',
  on: {
    'media.changed': (s, m) => [{ type: 'view.patch', patch: { cart: m.cart } }],
  },
};
