import { caption, photo, type Layer } from './model.ts';
import { art, type Template } from './template-parts.ts';

function design(
  category: Template['category'],
  name: string,
  background: string,
  ...layers: Layer[]
): Template {
  return { category, name, background, layers };
}

export const refreshTemplates: Template[] = [
  design(
    'Portfolio',
    'Issue 04',
    '#f4f1ea',
    photo('0', 540, 790, 880, 860),
    photo('1', 1620, 580, 820, 960),
    photo('2', 2700, 560, 880, 860),
    {
      ...caption('THE VISUAL ARCHIVE', 540, 105, 860, 42, 'Plus Jakarta Sans', '#b82912'),
      spacing: 32,
    },
    { ...caption('ISSUE 04', 540, 235, 940, 190, 'Archivo Black', '#18181b'), effect: 'Hollow' },
    art('Cross', '#18181b', 100, 360, 40),
    art('Cross', '#18181b', 980, 360, 40),
    { ...caption('AUTUMN / WINTER', 540, 1280, 620, 40, 'Space Mono', '#18181b'), spacing: 18 },
    art('Cross', '#b82912', 2080, 110, 42),
    caption('Visual essays & quiet form', 1620, 1175, 840, 110, 'DM Serif Display', '#18181b'),
    { ...caption('02  /  FEATURE', 1620, 1275, 680, 38, 'Space Mono', '#b82912'), spacing: 16 },
    { ...caption('INDEX', 2700, 1100, 900, 155, 'Archivo Black', '#18181b'), effect: 'Hollow' },
    art('Check', '#b82912', 2380, 1255, 50),
    {
      ...caption('READY TO PRINT', 2730, 1255, 620, 44, 'Plus Jakarta Sans', '#18181b'),
      spacing: 22,
    },
  ),
  design(
    'Events',
    'Encore',
    '#0f0e1b',
    { ...photo('0', 540, 760, 900, 780), shape: 'Ticket' },
    { ...photo('1', 1620, 360, 900, 490), shape: 'Rounded' },
    { ...photo('2', 1620, 990, 900, 490), shape: 'Rounded' },
    { ...photo('3', 2700, 560, 880, 860), shape: 'Ticket' },
    {
      ...caption('ENCORE', 540, 195, 940, 205, 'Syne', '#f8f7ff'),
      effect: 'Split',
      accent: '#45f3ff',
    },
    art('Headphones', '#45f3ff', 955, 380, 170, 170, 14),
    {
      ...caption('LIVE AT MIDNIGHT • OCT 18', 540, 1250, 860, 42, 'Space Mono', '#b48eff'),
      spacing: 12,
    },
    {
      ...caption('SETLIST', 1620, 675, 680, 96, 'Syne', '#f8f7ff'),
      effect: 'Glow',
      accent: '#9b5cff',
    },
    art('Lightning', '#45f3ff', 2020, 675, 95, 110, -10),
    art('Lightning', '#45f3ff', 2290, 145, 110, 128, -14),
    {
      ...caption('DOORS 9PM', 2700, 1115, 880, 140, 'Syne', '#f8f7ff'),
      effect: 'Glow',
      accent: '#45f3ff',
    },
    {
      ...caption('ADMIT ONE • ALL AGES', 2700, 1255, 760, 42, 'Space Mono', '#b48eff'),
      spacing: 14,
    },
  ),
  design(
    'Creators',
    '5 Spots',
    '#f9f7f2',
    { ...photo('0', 540, 795, 900, 820), shape: 'Rounded' },
    { ...photo('1', 1620, 375, 890, 530), shape: 'Rounded' },
    { ...photo('2', 1620, 995, 890, 530), shape: 'Rounded' },
    { ...photo('3', 2700, 365, 890, 490), shape: 'Rounded' },
    { ...photo('4', 2700, 945, 890, 490), shape: 'Rounded' },
    {
      ...caption('5 SPOTS', 540, 165, 920, 195, 'Oswald', '#1b3fd6'),
      effect: 'Outline',
      accent: '#17171d',
    },
    {
      ...caption('THE CITY WEEKEND GUIDE', 540, 300, 800, 44, 'Plus Jakarta Sans', '#17171d'),
      spacing: 22,
    },
    {
      ...caption('01', 160, 425, 150, 110, 'Oswald', '#17171d'),
      box: { style: 'Label', fill: '#f4b92e' },
    },
    art('Hand drawn', '#1b3fd6', 965, 1265, 150, 100, -12),
    caption('Start here', 540, 1275, 600, 48, 'Plus Jakarta Sans', '#17171d'),
    {
      ...caption('02', 1230, 165, 140, 100, 'Oswald', '#f9f7f2'),
      box: { style: 'Label', fill: '#1b3fd6' },
    },
    {
      ...caption('03', 2010, 785, 140, 100, 'Oswald', '#17171d'),
      box: { style: 'Label', fill: '#f4b92e' },
    },
    {
      ...caption('04', 2310, 170, 140, 100, 'Oswald', '#17171d'),
      box: { style: 'Label', fill: '#f4b92e' },
    },
    {
      ...caption('05', 3090, 750, 140, 100, 'Oswald', '#f9f7f2'),
      box: { style: 'Label', fill: '#1b3fd6' },
    },
    {
      ...caption('SAVE FOR LATER', 2700, 1268, 700, 46, 'Plus Jakarta Sans', '#1b3fd6'),
      spacing: 24,
    },
  ),
  design(
    'Everyday',
    'Group Chat',
    '#e9e7f8',
    { ...photo('0', 1620, 580, 900, 860), shape: 'Rounded', border: 18, shadow: 20 },
    { ...photo('1', 2700, 520, 880, 760), shape: 'Rounded', border: 18, shadow: 20 },
    { ...caption('GROUP CHAT', 540, 120, 860, 92, 'Plus Jakarta Sans', '#1e1b2e'), spacing: 12 },
    art('Envelope', '#4d47b8', 965, 120, 88, 88, 10),
    {
      ...caption('wait—how was the weekend?', 480, 380, 780, 240, 'Plus Jakarta Sans', '#1e1b2e'),
      box: { style: 'Speech', fill: '#ffffff' },
    },
    {
      ...caption(
        'honestly the best chaos ever',
        600,
        675,
        780,
        240,
        'Plus Jakarta Sans',
        '#1e1b2e',
      ),
      box: { style: 'Chat', fill: '#d6e9ff' },
    },
    {
      ...caption('still thinking about it...', 485, 1000, 790, 280, 'Plus Jakarta Sans', '#1e1b2e'),
      box: { style: 'Thought', fill: '#ffe4ec' },
    },
    art('Bubble', '#4d47b8', 925, 1205, 110, 110),
    {
      ...caption('pics or it didn’t happen', 1710, 1130, 740, 215, 'Plus Jakarta Sans', '#1e1b2e'),
      box: { style: 'Chat', fill: '#ffffff' },
    },
    {
      ...caption('same time next month?', 2640, 1060, 740, 215, 'Plus Jakarta Sans', '#1e1b2e'),
      box: { style: 'Speech', fill: '#d6e9ff' },
    },
    art('Envelope', '#4d47b8', 3090, 1235, 92, 92, -8),
  ),
  design(
    'Travel',
    'Open Horizon',
    '#f5f0e6',
    photo('0', 760, 675, 1320, 760),
    { ...photo('1', 2700, 585, 820, 930), shape: 'Arch' },
    caption('Open Horizon', 540, 170, 900, 140, 'DM Serif Display', '#153238'),
    art('Plane', '#a64022', 1080, 170, 145, 145),
    art('Horizon', '#a64022', 540, 1215, 140, 110),
    { ...caption('chase the light', 1790, 530, 560, 140, 'Satisfy', '#153238'), angle: -4 },
    art('Mountain', '#153238', 1790, 820, 250, 200),
    { ...caption('34° N • 118° W', 1790, 1215, 520, 42, 'Space Mono', '#a64022'), spacing: 14 },
    caption('until next time', 2700, 1185, 820, 125, 'Satisfy', '#153238'),
    { ...caption('JOURNEY LOG', 2700, 1280, 620, 36, 'Space Mono', '#a64022'), spacing: 26 },
  ),
  design(
    'Food',
    'Field Receipt',
    '#e6d5b8',
    { ...photo('0', 540, 835, 1080, 1030), tear: { edge: 'Top', depth: 62 } },
    { ...photo('1', 1620, 545, 880, 800, -2), tear: { edge: 'All', depth: 48 } },
    { ...photo('2', 2700, 615, 860, 860, 2), tear: { edge: 'All', depth: 46 } },
    art('Pin', '#8f2d1b', 540, 58, 52, 62),
    { ...caption('FIELD RECEIPT', 540, 146, 880, 88, 'monospace', '#231a14'), spacing: 14 },
    { ...caption('NO. 042 • FARM TABLE', 540, 226, 820, 40, 'monospace', '#8f2d1b'), spacing: 10 },
    art('Mushroom', '#8f2d1b', 1210, 1110, 140, 152, -8),
    {
      ...caption(
        '01  WILD MUSHROOMS\n02  SOURDOUGH + BUTTER\nTOTAL  ..............  $$$',
        1700,
        1115,
        740,
        200,
        'monospace',
        '#231a14',
      ),
      align: 'left',
    },
    art('Pin', '#8f2d1b', 2700, 170, 86, 102),
    {
      ...caption('THANK YOU FOR COMING', 2700, 1175, 860, 52, 'monospace', '#231a14'),
      spacing: 12,
    },
    { ...caption('KEEP THIS COPY', 2700, 1255, 700, 38, 'monospace', '#8f2d1b'), spacing: 16 },
  ),
];
