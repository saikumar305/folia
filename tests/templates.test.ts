import { categories, templateSlides } from '../src/core/template-parts.ts';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { blank, formats, photo, type Ratio } from '../src/core/model.ts';
import { sampleKeys } from '../src/services/images.ts';
import { example } from '../src/core/model.ts';
import { templates, compose, fillTemplate, sampleTemplate } from '../src/core/templates.ts';
import { parseProject } from '../src/services/project-file.ts';

for (const template of templates) {
  test(template.name + ' uses editable, importable layers in every ratio', () => {
    for (const ratio of Object.keys(formats) as Ratio[]) {
      const p = blank();
      p.ratio = ratio;
      const project = compose(p, template, ['a', 'b'], new Set());
      assert.equal(project.count, templateSlides(template));
      assert.equal(project.ratio, ratio);
      assert.ok(project.layers.some((l) => l.kind === 'text'));
      assert.deepEqual(p.layers, []);
      if (template.slideColors) assert.equal(project.slideColors?.length, project.count);
      if (template.gradientEnds) assert.equal(project.gradientEnds?.length, project.count);
      const assets = ['a', 'b'].map((id) => ({ id, file: id + '.jpg' }));
      parseProject(JSON.stringify({ format: 'Folia/1', project, assets }));
    }
  });
}
test('repeated clips retain trims without doubling audio or mutating the source', () => {
  const p = blank();
  p.layers = [{ ...photo('clip', 0, 0, 100, 100), start: 1, end: 4, muted: false }];
  p.music = { id: 'm', name: 'track', file: new Blob(), volume: 0.5 };
  const clips = new Set(['clip']);
  const first = compose(p, templates[0], ['clip'], clips);
  const next = compose(first, templates[1], ['clip'], clips);
  assert.equal(next.music, p.music);
  const frames = next.layers.filter((l) => l.kind === 'photo');
  assert.ok(frames.every((f) => f.start === 1 && f.end === 4));
  assert.equal(frames.filter((f) => !f.muted).length, 1);
  frames[0].start = 3;
  assert.ok(p.layers[0].kind === 'photo');
  assert.equal(p.layers[0].start, 1);
});
test('gallery offers distinct designs in every category with consecutive tray slots', () => {
  assert.equal(new Set(templates.map((t) => t.name)).size, templates.length);
  for (const category of categories)
    assert.ok(templates.filter((t) => t.category === category).length >= 4);
  for (const t of templates) {
    const frames = t.layers.filter((l) => l.kind === 'photo');
    assert.deepEqual(
      frames.map((f) => f.source),
      frames.map((_, i) => String(i)),
    );
    assert.ok(frames.length <= 8);
  }
});

test('sample templates keep edits when filled, including legacy drafts without metadata', () => {
  for (const design of templates) {
    const p = compose(example(), design, sampleKeys, new Set());
    assert.equal(p.title, design.name);
    delete p.templateName;
    p.title = 'Holiday';
    p.slideColors = Array.from({ length: p.count }, (_, i) => (i % 2 ? '#aaaaaa' : '#123456'));
    const caption = p.layers.find((l) => l.kind === 'text')!;
    caption.value = 'My story';
    const first = p.layers.find((l) => l.kind === 'photo')!;
    first.x += 12;
    first.zoom = 1.7;
    const original = structuredClone(p);
    assert.equal(sampleTemplate(p, sampleKeys), design);
    fillTemplate(p, design, sampleKeys, ['new'], new Set());
    for (const l of original.layers) if (l.kind === 'photo') l.source = 'new';
    assert.deepEqual(p, { ...original, templateName: design.name });
    assert.equal(sampleTemplate(p, sampleKeys), undefined);
  }
  assert.equal(sampleTemplate(example(), sampleKeys), undefined);
});

test('manual replacements and added layers survive filling remaining slots', () => {
  const design = templates[0];
  const p = compose(blank(), design, sampleKeys, new Set());
  const first = p.layers.find((l) => l.kind === 'photo')!;
  first.source = 'mine';
  p.layers.unshift(photo('overlay', 200, 200, 100, 100));
  assert.equal(sampleTemplate(p, sampleKeys), design);
  fillTemplate(p, design, sampleKeys, ['video'], new Set(['video']));
  assert.equal(first.source, 'mine');
  const frames = p.layers.filter((l) => l.kind === 'photo');
  assert.equal(frames[0].source, 'overlay');
  assert.equal(frames.filter((l) => l.source === 'video' && !l.muted).length, 1);
  p.title = 'Custom';
  assert.equal(compose(p, templates[1], sampleKeys, new Set()).title, 'Custom');
});

test('showcase designs include a media slot on every slide and editable copy', () => {
  for (const category of ['Shop', 'Portfolio', 'Events']) {
    const designs = templates.filter((t) => t.category === category);
    assert.ok(designs.length >= 4);
    for (const t of designs) {
      const project = compose(blank(), t, sampleKeys, new Set());
      const slides = new Set(
        project.layers.filter((l) => l.kind === 'photo').map((l) => Math.floor(l.x / 1080)),
      );
      assert.deepEqual([...slides].sort(), [0, 1, 2]);
      assert.ok(project.layers.filter((l) => l.kind === 'text').length >= 2);
    }
  }
});

test('template search combines words across category, title, caption and artwork', async () => {
  const { matchesTemplate, templateTerms } = await import('../src/core/template-search.ts');
  const cafe = templateTerms(templates.find((t) => t.name === 'Cafe Special')!);
  assert.equal(matchesTemplate(cafe, ' SHOP   café  tart cherries '), true);
  assert.equal(matchesTemplate(cafe, 'wedding café'), false);
  assert.equal(matchesTemplate(cafe, '  '), true);
  assert.equal(matchesTemplate(cafe, 'art'), false);

  const sunday = templateTerms(templates.find((t) => t.name === 'Slow Sundays')!);
  assert.equal(matchesTemplate(sunday, 'weekend edit'), true);
  assert.equal(matchesTemplate(sunday, 'arch'), true);

  const issue = templateTerms(templates.find((t) => t.name === 'Issue 04')!);
  assert.equal(matchesTemplate(issue, 'hollow archivo'), true);

  const encore = templateTerms(templates.find((t) => t.name === 'Encore')!);
  assert.equal(matchesTemplate(encore, 'glow split ticket'), true);

  const spots = templateTerms(templates.find((t) => t.name === '5 Spots')!);
  assert.equal(matchesTemplate(spots, 'outline label oswald'), true);

  const chat = templateTerms(templates.find((t) => t.name === 'Group Chat')!);
  assert.equal(matchesTemplate(chat, 'chat speech thought 2 photos'), true);

  const horizon = templateTerms(templates.find((t) => t.name === 'Open Horizon')!);
  assert.equal(matchesTemplate(horizon, '2 photos arch satisfy'), true);

  const receipt = templateTerms(templates.find((t) => t.name === 'Field Receipt')!);
  assert.equal(matchesTemplate(receipt, 'top all torn monospace'), true);

  const wedding = templateTerms(templates.find((t) => t.name === 'Garden Wedding')!);
  assert.equal(matchesTemplate(wedding, 'wed'), true);

  const saveDate = templateTerms(templates.find((t) => t.name === 'Save the Date')!);
  assert.equal(matchesTemplate(saveDate, '2 photos'), false);
});

test('templates showcase effects, text boxes, tear edges, monospace and 2-photo layouts', () => {
  const texts = templates.flatMap((t) => t.layers.filter((l) => l.kind === 'text'));
  const photos = templates.flatMap((t) => t.layers.filter((l) => l.kind === 'photo'));
  for (const effect of ['Hollow', 'Glow', 'Split', 'Outline'])
    assert.ok(
      texts.some((t) => t.effect === effect),
      `missing ${effect} effect`,
    );
  for (const style of ['Chat', 'Speech', 'Thought', 'Label'])
    assert.ok(
      texts.some((t) => t.box?.style === style),
      `missing ${style} text box`,
    );
  for (const edge of ['Top', 'All'])
    assert.ok(
      photos.some((p) => p.tear?.edge === edge),
      `missing ${edge} tear edge`,
    );
  assert.ok(texts.some((t) => t.font === 'monospace'));
  assert.ok(
    templates.filter((t) => t.layers.filter((l) => l.kind === 'photo').length === 2).length >= 2,
  );
});

test('SCRL-inspired seamless templates cover 3–5 slides, gradients, and do not mutate arrays', async () => {
  const { matchesTemplate, templateTerms } = await import('../src/core/template-search.ts');
  assert.ok(templates.length >= 50);
  const seamless = templates.filter((t) => t.category === 'Seamless');
  assert.ok(seamless.length >= 6);
  assert.ok(templates.some((t) => templateSlides(t) === 4));
  assert.ok(templates.some((t) => templateSlides(t) === 5));

  const golden = templates.find((t) => t.name === 'Golden Hour')!;
  const origColors = [...golden.slideColors!];
  const origEnds = [...golden.gradientEnds!];
  const composed = compose(blank(), golden, ['a', 'b'], new Set());
  assert.equal(composed.count, 4);
  assert.deepEqual(composed.slideColors, origColors);
  assert.deepEqual(composed.gradientEnds, origEnds);
  composed.slideColors![0] = '#000000';
  composed.gradientEnds![0] = '#ffffff';
  assert.deepEqual(golden.slideColors, origColors);
  assert.deepEqual(golden.gradientEnds, origEnds);

  const checks: [string, string][] = [
    ['Filmstrip Reel', 'scrl seamless filmstrip 4 slides'],
    ['Thread Timeline', 'timeline 5 slides thread'],
    ['2026 Split Recap', 'recap 2026 gradient'],
    ['This or That', 'this or that vs poll'],
    ['Before / After', 'before after slider'],
    ['Peek Reveal', 'peek reveal gradient'],
    ['Golden Hour', 'golden hour sunset gradient'],
    ['Scrapbook Dump', 'scrapbook photo dump 5 slides torn'],
  ];
  for (const [name, query] of checks) {
    const t = templates.find((d) => d.name === name);
    assert.ok(t, `missing template ${name}`);
    assert.equal(matchesTemplate(templateTerms(t), query), true, `${name} should match "${query}"`);
  }
});
