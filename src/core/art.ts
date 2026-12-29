import { botanical, dieCut, getaway, studio, threeD } from './sticker-packs.ts';
// All paths share a 100 × 100 viewBox in the picker and the canvas.
export const shapes = {
  Rounded: 'M18 0H82Q100 0 100 18V82Q100 100 82 100H18Q0 100 0 82V18Q0 0 18 0Z',
  Oval: 'M0 50A50 50 0 1 1 100 50A50 50 0 1 1 0 50Z',
  Arch: 'M0 100V50A50 50 0 0 1 100 50V100Z',
  Heart: 'M50 100C42 89 0 64 0 30C0 -1 33 -11 50 16C67 -11 100 -1 100 30C100 64 58 89 50 100Z',
  Star: 'M50 0L64 34L100 38L73 63L81 100L50 81L19 100L27 63L0 38L36 34Z',
  Diamond: 'M50 0L100 50L50 100L0 50Z',
  Hexagon: 'M25 0H75L100 50L75 100H25L0 50Z',
  Flower:
    'M32 14Q50 -14 68 14Q94 6 90 33Q110 50 90 67Q94 94 68 86Q50 114 32 86Q6 94 10 67Q-10 50 10 33Q6 6 32 14Z',
  Blob: 'M4 34C14 3 42 -10 69 8S110 51 90 80S37 103 17 85Q-7 67 4 34Z',
  Ticket: 'M0 0H100V36A14 14 0 0 0 100 64V100H0V64A14 14 0 0 0 0 36Z',
  Peak: 'M50 0L100 100H0Z',
};
export type Shape = keyof typeof shapes;

// Open paths use a rounded pen instead of a filled silhouette.
export const trails = {
  'Falling leaf':
    'M24 4C88 9 95 38 56 38C20 38 45 12 57 35C72 63 3 47 14 70C21 85 68 71 81 96M65 90Q77 92 81 96L81 80',
  'Loop de loop': 'M4 79C23 78 62 60 58 29C54 2 22 22 39 48C57 76 80 59 96 20M80 28L96 20L96 39',
  'Wind drift': 'M11 4C89 7 114 32 51 37S-12 63 50 67Q92 70 81 96M70 84L81 96L94 83',
  'Double curl':
    'M4 74C37 77 51 16 30 24C11 31 46 85 68 49C85 21 54 22 61 49Q71 82 96 20M81 28L96 20L97 38',
  Wiggle: 'M4 65Q15 10 26 52T48 52T70 52Q80 15 95 46M81 44L95 46L94 28',
  Spiral:
    'M48 49C43 36 65 37 62 54C58 75 22 66 23 42C24 11 74 6 84 41C93 74 62 96 14 88M26 77L14 88L26 97',
};
const arrows = {
  Right: 'M0 40H65V12L100 50L65 88V60H0Z',
  Left: 'M100 40H35V12L0 50L35 88V60H100Z',
  'Swipe right': 'M0 14L37 50L0 86H23L60 50L23 14ZM40 14L77 50L40 86H63L100 50L63 14Z',
  'Bend up': 'M0 98Q7 25 69 22L67 2L100 31L68 59L69 39Q23 39 0 98Z',
  'Bend down': 'M0 2Q7 75 69 78L67 98L100 69L68 41L69 61Q23 61 0 2Z',
  'Double arrow': 'M0 50L25 16V42H75V16L100 50L75 84V58H25V84Z',
  'Hand drawn': 'M2 76Q42 37 84 25L58 20L60 14Q82 15 99 22L82 57L77 54L87 32Q47 44 6 83Z',
  'North east': 'M0 88L72 16H34V0H100V66H84V28L12 100Z',
  'Turn back': 'M0 35L35 3V25Q100 22 100 96Q85 46 35 46V68Z',
};
const scrapbook = {
  Sparkle: 'M50 0Q54 46 100 50Q54 54 50 100Q46 54 0 50Q46 46 50 0Z',
  Tape: 'M0 8L100 0L96 17L100 32L95 51L100 70L96 91L0 100L5 81L0 61L5 45L0 28L5 18Z',
  Underline: 'M0 50Q50 0 100 28Q43 31 3 74ZM20 81Q56 42 93 56L21 94Z',
  Bubble: 'M16 0H84Q100 0 100 16V63Q100 79 84 79H42L10 100L17 79Q0 79 0 63V16Q0 0 16 0Z',
  Pin: 'M50 100Q12 60 12 38A38 38 0 0 1 88 38Q88 60 50 100ZM34 38A16 16 0 1 0 66 38A16 16 0 1 0 34 38Z',
  Lightning: 'M48 0H88L57 38H88L20 100L39 55H10Z',
  Crown: 'M0 18L30 48L50 2L70 48L100 18L87 80H13ZM13 86H87V98H13Z',
  Check: 'M0 53L14 39L37 64L87 6L100 19L38 94Z',
  Cross: 'M0 17L17 0L50 33L83 0L100 17L67 50L100 83L83 100L50 67L17 100L0 83L33 50Z',
};
export const stickers = {
  ...threeD,
  ...dieCut,
  ...trails,
  ...arrows,
  ...scrapbook,
  ...botanical,
  ...getaway,
  ...studio,
  ...shapes,
};
export type StickerId = keyof typeof stickers;
export const collections = {
  '3D Figures': threeD,
  'Die-Cut & Badges': dieCut,
  Botanical: botanical,
  Getaway: getaway,
  Studio: studio,
  'Doodle arrows': trails,
  Arrows: arrows,
  Scrapbook: scrapbook,
  Shapes: shapes,
};
export function isShape(id: unknown): id is Shape {
  return typeof id === 'string' && Object.hasOwn(shapes, id);
}
export function isSticker(id: unknown): id is StickerId {
  return typeof id === 'string' && Object.hasOwn(stickers, id);
}
