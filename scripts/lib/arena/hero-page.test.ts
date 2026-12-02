import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { heroSkins, heroStyles, skinClass, HERO_ENTRIES } from './hero-page.ts';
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
