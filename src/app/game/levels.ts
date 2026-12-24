import { SQ, X } from '../maths/text';

/** Questions needed out of 6 to pass a level. */
export const PASS = 4;

export const STATIONS = [
  {
    name: 'Deep Dive',
    topic: 'Negative numbers',
    levels: ['Add and subtract', 'Multiply and divide', 'Order and squares'],
  },
  {
    name: 'The Balance',
    topic: 'Algebra: solving equations',
    levels: ['One and two steps', 'Negatives, x on both sides', 'Brackets and fractions'],
  },
  {
    name: 'The Fields',
    topic: 'Expanding brackets',
    levels: ['Single brackets', 'Double brackets', 'Special products'],
  },
  {
    name: 'The Vault',
    topic: 'Factorising',
    levels: ['Common factors', 'Quadratics', 'Squares and harder quadratics'],
  },
  {
    name: 'Ring Flight',
    topic: 'Parabolas',
    levels: ['Shifting the curve', 'Shape and turning point', 'Intercepts and turning points'],
  },
] as const;

export const RANKS = [
  { xp: 0, name: 'Deckhand' },
  { xp: 1500, name: 'Navigator' },
  { xp: 3500, name: 'Engineer' },
  { xp: 6000, name: 'Captain' },
  { xp: 9000, name: 'Keeper of the Light' },
] as const;

/** Each rank unlocks the paint in the same place. */
export const PAINTS = [
  { color: '#f0541e', name: 'Orange' },
  { color: '#e9ede8', name: 'White' },
  { color: '#0f8f8a', name: 'Teal' },
  { color: '#f2b01e', name: 'Gold' },
  { color: '#1b1f22', name: 'Black' },
] as const;

export interface Example {
  maths: string;
  note: string;
}
const brief = (text: string, maths: string, note: string) => ({ text, example: { maths, note } });

/** How to use each station, shown with the first question of a level. */
export const TIPS = [
  'Drag Pip’s marker up or down the scale, or use the arrows. You can also type a number.',
  `Look at what is with ${X}. Tap it on the scale to undo it, or use the buttons.`,
  'Pick the answer for the glowing plot. Tap another plot to do that one first.',
  'Drag around a dial to turn it, or use the arrows.',
  'Change the numbers in the equation, then send Pip along the curve.',
] as const;

/** What the player reads before each level, by station then level. */
export const BRIEFS: { text: string; example: Example }[][] = [
  [
    brief(
      'Sea level is 0. Above is positive, below is negative. The sum tells you where Pip starts and which way to move. Put the marker where Pip ends up.',
      '3 − (−5) = 3 + 5 = 8',
      'Taking away a negative moves you up.',
    ),
    brief(
      'When you multiply or divide: same signs give a positive, different signs give a negative.',
      '−4 × 3 = −12<br>−4 × (−3) = 12',
      'Work out the size first, then the sign.',
    ),
    brief(
      'Powers first, then multiply and divide, then add and subtract. Watch the brackets around negatives.',
      `(−3)${SQ} = 9<br>−3${SQ} = −9`,
      'Without brackets, only the 3 is squared.',
    ),
  ],
  [
    brief(
      `Every crate hides the same number, ${X}. The = sign means both sides weigh the same. Change only one side and the scale tips, so every move has to happen to both. To get ${X} alone, undo what was done to it.`,
      `2${X} + 3 = 11<br>2${X} = 8<br>${X} = 4`,
      `Adding 3 is undone by subtracting 3. Multiplying by 2 is undone by dividing by 2.`,
    ),
    brief(
      `Balloons pull up, so they stand for negatives. Add weights to cancel a balloon. If ${X} is on both sides, clear it from one side first.`,
      `5${X} − 2 = 2${X} + 7<br>3${X} − 2 = 7`,
      `Subtract 2${X} from both sides.`,
    ),
    brief(
      'A bracket is a few equal lots. Divide to keep just one lot, or expand to unpack them all. A cut crate is a fraction, so multiply to make it whole.',
      `3(${X} + 2) = 15<br>${X} + 2 = 5`,
      'Divide both sides by 3.',
    ),
  ],
  [
    brief(
      'An expanded bracket is the area of a field. The number outside is one side, the bracket is the other. Fill each plot, then add them up.',
      `4(${X} − 3) = 4${X} − 12`,
      'Negative plots sink into the ground.',
    ),
    brief(
      'Two brackets make a field with four plots. Every term meets every term.',
      `(${X} + 2)(${X} + 5)<br>= ${X}${SQ} + 5${X} + 2${X} + 10<br>= ${X}${SQ} + 7${X} + 10`,
      `Collect the two ${X} plots at the end.`,
    ),
    brief(
      `Look for patterns in the two ${X} plots. In squares they match. In a difference of squares they cancel.`,
      `(${X} + 4)${SQ} = ${X}${SQ} + 8${X} + 16<br>(${X} + 4)(${X} − 4) = ${X}${SQ} − 16`,
      '',
    ),
  ],
  [
    brief(
      'Factorising is expanding in reverse. Turn the dials until your brackets multiply out to the sign above the door. Take out the biggest common factor.',
      `6${X} + 9 = 3(2${X} + 3)`,
      '3 is the biggest number that divides both 6 and 9.',
    ),
    brief(
      'Find two numbers that multiply to the last number and add to the middle number.',
      `${X}${SQ} + 2${X} − 15<br>5 × (−3) = −15, 5 + (−3) = 2<br>= (${X} + 5)(${X} − 3)`,
      '',
    ),
    brief(
      'Spot the squares first. When there is a number in front, test pairs and check the middle term.',
      `${X}${SQ} − 49 = (${X} + 7)(${X} − 7)<br>2${X}${SQ} + 7${X} + 3 = (2${X} + 1)(${X} + 3)`,
      '',
    ),
  ],
  [
    brief(
      'Pip flies along whatever equation you set. Change the numbers and watch the curve move, until it passes through every ring. The gold ring is the turning point.',
      `<i>y</i> = (${X} − 3)${SQ} + 2`,
      `Turns at (3, 2). The sign in the bracket is the opposite of where it goes.`,
    ),
    brief(
      'Now work it out first: the curve only appears when Pip flies. The number in front controls the shape. Negative turns it upside down, bigger is steeper.',
      `<i>y</i> = −2(${X} − 1)${SQ} + 5`,
      'Upside down, steep, turning at (1, 5). One step sideways drops it 2.',
    ),
    brief(
      `In factor form you can read off where the curve crosses the ${X}-axis. The turning point is halfway between.`,
      `<i>y</i> = (${X} − 1)(${X} − 5)`,
      `Crosses at 1 and 5, turns at ${X} = 3, where <i>y</i> = 2 × (−2) = −4.`,
    ),
  ],
];
