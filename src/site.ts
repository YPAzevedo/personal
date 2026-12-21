// Everything you would normally want to change: who you are, what is on the cartridges, and how things move.

export interface Cartridge {
  kind: 'page' | 'game';
  style: 'pocket' | 'blackbox' | 'textlabel' | 'picture' | 'silver' | 'designer';
  color: string;
  icon: 'person' | 'flag' | 'sword' | 'chest' | 'heart' | 'star' | 'joystick' | 'note';
  title: string; //  up to 18 letters
  tag: string; //    up to 24 letters
  /**
   * One entry per line:
   *   "- Title | description"  a list item
   *   "KEY: value"             a labelled value (emails and web addresses become links in the text version)
   *   anything else            a paragraph
   */
  body: string;
}

export const site = {
  name: 'Yago Azevedo',
  role: '[Your role] · [Your city]',

  mood: 'midnight', //     midnight, ember or noir
  lampWax: '#ffd21f',
  lampLiquid: 'clear', //  clear, blue, purple, red, teal or amber
  crt: 0.85, //            strength of the picture tube effect, 0 to 1

  // up to six
  cartridges: [
    {
      kind: 'page', style: 'pocket', color: '#e8634f', icon: 'person',
      title: 'About me', tag: 'Player profile',
      body: [
        "NAME: Yago Azevedo",
        "CLASS: [YOUR ROLE]",
        "BASE: [YOUR CITY]",
        "SPECIAL: [WHAT YOU DO BEST]",
        "[A few lines about who you are, what you make and what you want to do next.]",
      ].join('\n'),
    },
    {
      kind: 'page', style: 'blackbox', color: '#5b97ee', icon: 'flag',
      title: 'Projects', tag: 'Build series',
      body: [
        "- [PROJECT NAME] | [What it is + your part in it]",
        "- [PROJECT NAME] | [What it is + your part in it]",
        "- [PROJECT NAME] | [What it is + your part in it]",
      ].join('\n'),
    },
    {
      kind: 'page', style: 'silver', color: '#e8b04a', icon: 'sword',
      title: 'Quest log', tag: 'Work history',
      body: [
        "- [ROLE] @ [COMPANY] | [YEAR]-NOW. [What you shipped there]",
        "- [ROLE] @ [COMPANY] | [YEAR]-[YEAR]. [What you shipped there]",
        "- [ROLE] @ [COMPANY] | [YEAR]-[YEAR]. [What you shipped there]",
      ].join('\n'),
    },
    {
      kind: 'page', style: 'designer', color: '#3d8f7a', icon: 'chest',
      title: 'Inventory', tag: 'Skills & tools',
      body: [
        "SKILLS: [Skill], [Skill], [Skill], [Skill]",
        "TOOLS: [Tool], [Tool], [Tool]",
        "[A line on how you like to work.]",
      ].join('\n'),
    },
    {
      kind: 'page', style: 'picture', color: '#e27aa0', icon: 'heart',
      title: 'Contact', tag: 'Get in touch',
      body: [
        "EMAIL: [YOU@EMAIL.COM]",
        "WEB: [YOURSITE.COM]",
        "SOCIAL: [@YOURHANDLE]",
        "[One line on what you would love to hear about.]",
      ].join('\n'),
    },
    {
      kind: 'game', style: 'textlabel', color: '#ff8a3d', icon: 'joystick',
      title: 'Deuce', tag: 'Paddle duel',
      body: [
        "- One player vs the CPU",
        "- First to 7 points wins",
        "- Smash through the center wall",
      ].join('\n'),
    },
  ] satisfies Cartridge[],
};

export const animation: {
  insert: { defaults: Insert; overrides: Record<number, Partial<Insert>> };
  browse: { floatIn: number; stagger: number; returnTime: number; radius: number; height: number; cameraMove: number };
} = {
  insert: {
    // Used for every cartridge insert. Times are in milliseconds.
    //   off:   TV switching off       eject: old cartridge going back to the box
    //   fly:   cartridge flying in    boot:  loading screen (0 = skip it)
    //   on:    TV switching on        camera: 'wide' pulls back to watch the flight, 'stay' keeps the current view
    defaults: { off: 160, eject: 420, fly: 520, boot: 0, on: 240, camera: 'stay' },
    // Per insert, counted from 0 (0 = first cartridge played, 1 = second, ...).
    // Only list what changes; everything else comes from defaults.
    overrides: {
      0: { off: 380, eject: 700, fly: 1150, boot: 1700, on: 450, camera: 'wide' }
    }
  },
  browse: {
    floatIn: 950,    // how long each cartridge takes to travel out of the box
    stagger: 120,    // gap between cartridges as they follow each other out
    returnTime: 650, // how long they take to file back into the box
    radius: 0.2,     // size of the floating ring, in metres
    height: 0.2,     // how high above the desk the ring floats, in metres
    cameraMove: 0.5  // 0 = camera stays put, 1 = camera moves right up to the ring (phones add 0.35)
  }
};

interface Insert { off: number; eject: number; fly: number; boot: number; on: number; camera: 'wide' | 'stay' }
