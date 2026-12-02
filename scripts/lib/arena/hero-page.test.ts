import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { heroBranch, heroSkins, heroStyles, skinClass, thoughtPath, HERO_ENTRIES } from './hero-page.ts';
import { aliasesIn } from '../../generate/core/arena-cli/sheets.ts';
import { tokenCatalogue } from './package-assembly.ts';
import { repoRoot } from './repo-root.ts';

test("the hero wears each entry's default palette, read from its own config", () => {
  const skins = heroSkins();
  assert.deepEqual(skins.map((one) => one.name), HERO_ENTRIES);
  for (const { name, primary, content } of skins) {
    const file = join(repoRoot, 'plugin-style-store', 'catalogue', name, 'arena.config.json');
    const config = JSON.parse(readFileSync(file, 'utf8')) as {
      palettes: { default?: boolean; colors: Record<string, string> }[];
    };
    const own = config.palettes.find((palette) => palette.default === true);
    assert.ok(own, `${name} declares a default palette`);
    assert.equal(primary, own.colors.primary);
    assert.equal(content, own.colors['primary-content']);
  }
  assert.equal(skins.find((one) => one.name === 'photo-feed')?.content, '#000000');
});

test('a missing entry config throws naming the file', () => {
  assert.throws(() => heroSkins(join(repoRoot, 'no-such-root')), /arena\.config\.json/);
});

test('each slice restates the aliases that read its palette, so no button keeps Arena\'s crimson', () => {
  const css = heroStyles();
  const aliases = aliasesIn(tokenCatalogue());
  assert.ok(aliases.length > 0);
  for (const { name, colors } of heroSkins()) {
    const body = new RegExp(`\\.skin\\.${skinClass(name)}\\{([^}]*)\\}`).exec(css)?.[1] ?? '';
    const fill = (colors['primary-fill'] ?? colors.primary ?? '').toLowerCase();
    assert.match(body, new RegExp(`--color-primary-fill:${fill};`), `${name} fills its button with its own primary`);
    for (const alias of aliases) assert.ok(body.includes(alias), `${name} restates ${alias}`);
  }
});

test('the branch is the chain that fills the button, from the palette down to the hook', () => {
  const branch = heroBranch();
  assert.deepEqual(branch.map((one) => one.level), ['the palette', 'the role', 'the part', 'the hook']);
  const [palette, role, part, hook] = branch.map((one) => one.name);
  const emphasis = readFileSync(join(repoRoot, 'frameworks/tailwind/consume/vocabulary/Emphasis.generated.css'), 'utf8');
  assert.ok(emphasis.includes(`--arena-emphasis-fill: var(${part},var(${role}))`), `${part} falls back to ${role}`);
  const css = heroStyles();
  const body = new RegExp(`\\.skin\\.${skinClass(HERO_ENTRIES[0] as string)}\\{([^}]*)\\}`).exec(css)?.[1] ?? '';
  assert.ok(body.includes(`${role}:var(${palette});`), `the entry answers ${role} with ${palette}`);
  assert.equal(hook, '[data-arena-part="button"]');
});

test('a missing emphasis sheet throws naming it', () => {
  assert.throws(() => heroBranch(join(repoRoot, 'no-such-root')), /Emphasis\.generated\.css|ENOENT/);
});

test('the thought is one outline of two arcs joined at a waist', () => {
  const found = /^M([\d.]+) ([\d.]+) A[^A]+ ([\d.]+) ([\d.]+) A[^A]+ ([\d.]+) ([\d.]+) Z$/.exec(thoughtPath());
  assert.ok(found, thoughtPath());
  const [, x1, y1, x2, y2, x3, y3] = found.map(Number);
  assert.equal(y1, y2);
  assert.equal(y2, y3);
  assert.equal(x3, x1);
  assert.ok((x1 as number) < (x2 as number));
});
