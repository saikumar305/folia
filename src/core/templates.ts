import { showcase } from './showcase.ts';
import { scrlTemplates } from './scrl-templates.ts';
import { art, templateSlides, type Template } from './template-parts.ts';
import { collection } from './collection.ts';
import { refreshTemplates } from './refresh-templates.ts';
import {
  defaultTitle,
  sampleTitle,
  blank,
  caption,
  changeRatio,
  photo,
  type Project,
} from './model.ts';

const ink = '#18181b',
  cream = '#fff4da',
  cherry = '#c73428',
  lime = '#ddff44',
  plum = '#61114b';
export const templates: Template[] = [
  ...showcase,
  ...scrlTemplates,
  ...refreshTemplates,
  ...collection,
  {
    name: 'Slow Sundays',
    category: 'Everyday',
    background: cream,
    layers: [
      { ...photo('0', 540, 830, 870, 900), shape: 'Arch' },
      photo('1', 1620, 675, 1080, 1350),
      photo('2', 2700, 500, 924, 858),
      photo('3', 1110, 990, 490, 537, -9, 23),
      { ...photo('4', 2170, 365, 460, 460, 8, 18), shape: 'Oval' },
      { ...caption('THE WEEKEND EDIT', 540, 93, 735, 43, 'Space Mono', cherry), spacing: 45 },
      caption('Slow Sundays', 540, 235, 964, 163, 'italic Georgia', cherry),
      art('Sparkle', cherry, 162, 486, 133),
      art('Sparkle', cherry, 244, 419, 60),
      caption('Little luxuries', 2700, 1082, 890, 162, 'italic Georgia', cherry),
      caption('01    /    OFF THE CLOCK', 2700, 1240, 742, 49, 'Space Mono', cherry),
    ],
  },
  {
    name: 'After Hours',
    category: 'Celebrations',
    background: ink,
    layers: [
      photo('0', 755, 744, 1380, 840),
      photo('1', 1783, 375, 594, 630),
      photo('2', 1783, 947, 594, 434),
      photo('3', 2700, 675, 1080, 1350),
      caption('AFTER HOURS', 526, 178, 930, 280, 'Bebas Neue', lime),
      caption('35 MM   /   VOL. 01', 323, 1250, 527, 63, 'Space Mono', lime),
      art('Swipe right', lime, 957, 1250, 119, 75),
      caption('02   +   ROLL  A', 1620, 1250, 859, 58, 'Space Mono', lime),
      {
        ...caption('NO FLASH', 2670, 1090, 853, 258, 'Bebas Neue', lime),
        angle: -8,
        effect: 'Shadow',
        accent: ink,
      },
      art('North east', lime, 2150, 244, 232),
    ],
  },
  {
    name: 'Pocket Diary',
    category: 'Everyday',
    background: '#f4e9cc',
    layers: [
      { ...photo('0', 540, 426, 1080, 852), tear: { edge: 'Bottom', depth: 63 } },
      photo('1', 1570, 482, 842, 745, 6, 27),
      photo('2', 2600, 791, 1280, 1118),
      photo('3', 1190, 951, 650, 557, -12, 28),
      photo('4', 2110, 534, 477, 539, -8, 20),
      art('Tape', '#edb644', 1480, 118, 325, 89, -5),
      art('Tape', '#e88c79', 2110, 266, 270, 79, 6),
      { ...caption('dear diary,', 453, 1010, 778, 229, 'Caveat', ink), angle: -6 },
      art('Underline', cherry, 433, 1143, 619, 72, -5),
      art('Loop de loop', cherry, 1732, 1078, 322, 258),
      caption('a day to remember', 2700, 111, 945, 135, 'Caveat', ink),
    ],
  },
  {
    name: 'Sugar Rush',
    category: 'Food',
    background: '#ffbbd6',
    layers: [
      { ...photo('0', 541, 833, 962, 937), shape: 'Flower' },
      { ...photo('1', 1610, 676, 895, 1212), shape: 'Rounded' },
      { ...photo('2', 2710, 515, 935, 935), shape: 'Heart' },
      { ...photo('3', 2148, 1060, 561, 550, 11, 20), shape: 'Oval' },
      {
        ...caption('sweet life', 537, 200, 960, 309, 'Fredoka', plum),
        wave: 15,
        cycles: 1,
        effect: 'Retro',
        accent: '#fff398',
      },
      art('Sparkle', plum, 988, 480, 176),
      art('Sparkle', plum, 1052, 644, 89),
      art('Heart', '#fff398', 1110, 1050, 268, 254, -17),
      caption('xoxo', 2756, 1120, 643, 252, 'Pacifico', plum),
      art('Sparkle', plum, 3070, 959, 135),
    ],
  },
];

// Store ordinary layers so templates work in existing drafts and exports.
export function compose(p: Project, template: Template, ids: string[], clips: ReadonlySet<string>) {
  if (!ids.length) return p;
  const result: Project = {
    ...blank(),
    title: designTitle(p, template.name),
    templateName: template.name,
    count: templateSlides(template),
    music: p.music,
    background: template.background,
    ...(template.slideColors && { slideColors: [...template.slideColors] }),
    ...(template.gradientEnds && { gradientEnds: [...template.gradientEnds] }),
    layers: structuredClone(template.layers),
  };
  const previous = new Map(
    p.layers
      .filter((l) => l.kind === 'photo')
      .reverse()
      .map((l) => [l.source, l]),
  );
  const used = new Set<string>();
  for (const frame of result.layers) {
    if (frame.kind !== 'photo') continue;
    const source = ids[Number(frame.source) % ids.length];
    frame.source = source;
    const prior = previous.get(source);
    if (prior) {
      frame.start = prior.start;
      frame.end = prior.end;
      frame.muted = prior.muted;
    }
    if (clips.has(source) && used.has(source)) frame.muted = true;
    used.add(source);
  }
  changeRatio(result, p.ratio);
  return result;
}

function designTitle(p: Project, name: string) {
  return p.title === defaultTitle || p.title === sampleTitle || p.title === p.templateName
    ? name
    : p.title;
}

// New projects carry a design name. For v1.7–1.9 drafts identify the original
// slot sequence and decorations without comparing any user-edited captions.
export function sampleTemplate(p: Project, samples: string[]) {
  if (!p.layers.some((l) => l.kind === 'photo' && samples.includes(l.source))) return;
  if (p.templateName) return templates.find((t) => t.name === p.templateName);
  return templates.find(
    (t) =>
      t.layers.length === p.layers.length &&
      t.layers.every((slot, i) => {
        const l = p.layers[i];
        if (l.kind === 'photo')
          return (
            slot.kind === 'photo' && samples[Number(slot.source) % samples.length] === l.source
          );
        if (l.kind === 'sticker') return slot.kind === 'sticker' && slot.design === l.design;
        return slot.kind === 'text';
      }),
  );
}

export function fillTemplate(
  p: Project,
  design: Template,
  samples: string[],
  ids: string[],
  clips: ReadonlySet<string>,
) {
  if (!ids.length) return;
  p.title = designTitle(p, design.name);
  p.templateName = design.name;
  const used = new Set<string>();
  for (const layer of p.layers) {
    if (layer.kind !== 'photo' || !samples.includes(layer.source)) continue;
    const source = ids[samples.indexOf(layer.source) % ids.length];
    layer.source = source;
    if (clips.has(source) && used.has(source)) layer.muted = true;
    used.add(source);
  }
}
