/* The picture Arena is recognised by: one component, the contracts that decide what it is, five
 * appearances a consuming project can give it and an empty slot for the reader's own. The button
 * carries the classes ArenaButton renders, painted by the stylesheet the packages ship. The five are
 * the catalogue entries that differ most in hue, radius, weight and face, each wearing its own
 * default palette from its arena.config.json, because a palette is the half Arena never ships. A
 * slice is written the way arena build writes a palette class, with the entry as its root plugin:
 * a role resolves var(--color-*) where it is declared, so a colour set on the slice alone leaves
 * every :root role on Arena's crimson. The entry's plugin.css is scoped to its slice, because the
 * press travel and label case it paints are part of what the bench shows. Chrome refuses an
 * external use over file://, so the robot is drawn inline. */

import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { repoRoot } from './repo-root.ts';
import {
  paletteDeclarations, pluginBlocks, polarityDeclarations, readPlugin, rolesFor, rootWithDefaults,
} from '../../generate/core/arena-cli/theme-css.ts';
import { aliasesIn, roleReferencesIn } from '../../generate/core/arena-cli/sheets.ts';
import { tokenCatalogue } from './package-assembly.ts';
import { arenaClassesFor, arenaSlotDataFor } from '../tailwind/component-css.ts';
import { SPRITE_FILE } from './playground-page.ts';
import { symbolId } from '../../generate/core/arena-cli/sprite.ts';
import { layerManifests } from '../tailwind/tailwind-compile.ts';

const ROBOT = 'ph-duotone ph-robot';

export const HERO_SHEET = 'hero.css';
export const HERO_SOURCE = 'hero.html';
export const HERO_FILE = 'hero.png';
export const HERO_WIDTH = 1400;
export const HERO_HEIGHT = 860;

export const HERO_ENTRIES = ['project-tracker', 'language-course', 'storefront', 'photo-feed', 'observability-console'];

const entryDir = (base: string, name: string) => join(base, 'plugin-style-store', 'catalogue', name);

export function heroSkins(base = repoRoot) {
  return HERO_ENTRIES.map((name) => {
    const file = join(entryDir(base, name), 'arena.config.json');
    if (!existsSync(file)) throw new Error(`hero-page: ${file} is missing, so the hero cannot wear ${name}'s palette`);
    const config = JSON.parse(readFileSync(file, 'utf8')) as {
      palettes?: { name?: string; default?: boolean; polarity?: string; colors?: Record<string, string> }[];
    };
    const palette = config.palettes?.find((one) => one.default === true);
    const colors = palette?.colors;
    const primary = colors?.primary;
    const content = colors?.['primary-content'];
    if (!palette || !colors || primary === undefined || content === undefined) {
      throw new Error(`hero-page: ${file} declares no default palette with primary and primary-content`);
    }
    const polarity = palette.polarity ?? 'dark';
    return { name, primary, content, polarity, palette: palette.name ?? polarity, colors };
  });
}

export const skinClass = (name: string) => `arena-${name}`;

const rule = (selector: string, declarations: string[]) =>
  `${selector}{\n${declarations.map((one) => `  ${one}`).join('\n')}\n}`;

export function heroStyles(base = repoRoot) {
  const catalogue = tokenCatalogue(base);
  const context = { aliases: aliasesIn(catalogue), roleReferences: roleReferencesIn(catalogue), catalogue };
  const blocks = [];
  for (const { name, polarity, palette, colors } of heroSkins(base)) {
    const dir = entryDir(base, name);
    const read = readPlugin(name, JSON.parse(readFileSync(join(dir, 'plugin.tokens.json'), 'utf8')));
    const plugin = rootWithDefaults([read], catalogue).plugins?.[0] ?? read;
    const selector = `.skin.${skinClass(name)}`;
    blocks.push(rule(selector, [
      `--arena-plugin:${name};`,
      ...pluginBlocks(plugin, catalogue, polarity),
      ...paletteDeclarations({ polarity, colors }, rolesFor(plugin, catalogue, polarity), []),
      `--arena-palette:${palette};`,
      ...polarityDeclarations(polarity, { ...context, root: plugin }),
    ]));
    const sheet = join(dir, 'plugin.css');
    if (existsSync(sheet)) {
      blocks.push(`@layer arena-plugin {\n@scope (${selector}) {\n${readFileSync(sheet, 'utf8').trim()}\n}\n}`);
    }
  }
  return `${blocks.join('\n')}\n`;
}

function buttonOpening() {
  const manifest = [...layerManifests().values()].find((one) => one.component === 'ArenaButton');
  if (!manifest) throw new Error('hero-page: no ArenaButton manifest to draw the button from');
  const root = `${arenaClassesFor(manifest).root} arena-size-lg`;
  const data = Object.entries(arenaSlotDataFor(manifest).root ?? {})
    .map(([name, value]) => ` ${name}="${value}"`).join('');
  return `<button class="${root}"${data} type="button">`;
}

const button = (label: string) => `${buttonOpening()}${label}</button>`;

const LABEL = 'Publish';

const YOURS = 'your-style';

function slices() {
  return heroSkins()
    .map(({ name }) =>
      `<div class="slice"><div class="skin ${skinClass(name)}">${button(LABEL)}</div>`
      + `<span>${name}</span></div>`)
    .concat(`<div class="slice"><div class="yours" aria-hidden="true">?</div><span>${YOURS}</span></div>`)
    .join('\n');
}

function robotId() {
  const [weight, glyph] = ROBOT.split(' ');
  return symbolId((weight ?? '').replace(/^ph-/, ''), (glyph ?? '').replace(/^ph-/, ''));
}

export function heroRobot(base: string): string {
  const sprite = readFileSync(join(base, SPRITE_FILE), 'utf8');
  const found = new RegExp(`<symbol id="${robotId()}"[\\s\\S]*?</symbol>`).exec(sprite);
  if (found === null) throw new Error(`hero-page: ${SPRITE_FILE} holds no symbol ${robotId()}, so the hero draws no robot`);
  return found[0];
}

export function heroPage(drawn: number, robot: string) {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8">
<link rel="stylesheet" href="intro/styles.css">
<link rel="stylesheet" href="frameworks/tailwind/consume/Components.generated.css">
<link rel="stylesheet" href="${HERO_SHEET}">
<style>
html,body{margin:0;padding:0}
body{width:${HERO_WIDTH}px;height:${HERO_HEIGHT}px;background:var(--bg);position:relative;
overflow:hidden;font-family:var(--font-body);color:var(--text-strong)}
.mark{position:absolute;left:88px;top:44px;display:flex;align-items:center;gap:24px}
.mark img{width:60px;height:60px}
.mark b{font-family:var(--font-display);font-size:82px;font-weight:700;letter-spacing:-0.02em}
.mark span{font-size:34px;color:var(--mute)}
.tally{position:absolute;left:474px;top:110px;width:792px;text-align:center;font-size:40px;
color:var(--mute)}
.tally b{font-family:var(--font-display);font-size:46px;color:var(--text-strong);font-weight:700}
.contract{position:absolute;left:88px;width:318px}
.contract.behaviour{top:198px}
.contract.api{top:426px}
.contract b{display:block;font-family:var(--font-mono);font-size:26px;color:var(--crimson);
letter-spacing:0.01em}
.contract span{display:block;margin-top:12px;font-size:24px;color:var(--mute);line-height:1.35}
svg.wires{position:absolute;inset:0;width:${HERO_WIDTH}px;height:${HERO_HEIGHT}px}
.bubble{position:absolute;left:414px;top:190px;width:912px;height:410px;
border:2px solid var(--mute);border-radius:50%}
.component{position:absolute;left:474px;top:232px;width:792px;text-align:center;
font-family:var(--font-mono);font-size:29px;color:var(--text-strong);letter-spacing:0.01em}
.split{position:absolute;left:474px;top:288px;width:792px;display:grid;
grid-template-columns:repeat(3,1fr);gap:26px 18px}
.slice{display:flex;flex-direction:column;align-items:center;gap:14px}
.skin{display:flex}
.slice .arena-button__root{height:70px;font-size:25px;white-space:nowrap}
.slice .yours{box-sizing:border-box;width:136px;height:70px;display:flex;align-items:center;
justify-content:center;border:3px dashed var(--mute);border-radius:14px;background:transparent;
font-family:var(--font-display);font-size:34px;font-weight:700;color:var(--mute)}
.slice span{font-family:var(--font-mono);font-size:13px;color:var(--mute);white-space:nowrap}
.robot{position:absolute;left:498px;top:644px;width:1em;height:1em;font-size:132px;color:var(--mute);fill:currentColor}
.reads{position:absolute;left:664px;top:662px;font-size:30px;color:var(--mute);max-width:648px;
line-height:1.4;margin:0}
.reads b{color:var(--text-strong);font-weight:600}
.layers{position:absolute;left:88px;top:712px;display:flex;align-items:center;gap:44px;
color:var(--mute)}
.layers div{display:flex;align-items:center;gap:16px;font-size:30px}
.layers svg{width:66px;height:66px;color:var(--mute)}
</style></head><body>

<div class="mark"><img src="assets/rotor-crimson.svg" alt=""><b>Arena</b><span>by Dravensoft</span></div>

<div class="tally"><b>+ ${drawn}</b> components</div>

<div class="contract behaviour"><b>contracts/behaviour</b>
<span>the roles it carries, the keys it answers, where focus lands</span></div>
<div class="contract api"><b>contracts/api</b>
<span>what a member is called, what it takes, what it means</span></div>

<svg class="wires" viewBox="0 0 ${HERO_WIDTH} ${HERO_HEIGHT}" fill="none">
<defs><marker id="tip" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7"
orient="auto"><path d="M0 0 L10 5 L0 10 z" fill="var(--crimson)"></path></marker></defs>
<path d="M398 212 C 446 228, 436 292, 470 314" stroke="var(--crimson)" stroke-width="4"
marker-end="url(#tip)"></path>
<path d="M398 444 C 430 446, 448 446, 470 446" stroke="var(--crimson)" stroke-width="4"
marker-end="url(#tip)"></path>
<circle cx="666" cy="600" r="16" stroke="var(--mute)" stroke-width="2"></circle>
<circle cx="628" cy="634" r="11" stroke="var(--mute)" stroke-width="2"></circle>
</svg>

<div class="bubble"></div>
<div class="component">ArenaButton</div>
<div class="split">
${slices()}
</div>

<div class="layers">
<div><svg viewBox="-11.5 -10.23 23 20.46" fill="none" aria-hidden="true">
<circle r="2.05" fill="currentColor"></circle>
<g stroke="currentColor" stroke-width="1" fill="none">
<ellipse rx="11" ry="4.2"></ellipse>
<ellipse rx="11" ry="4.2" transform="rotate(60)"></ellipse>
<ellipse rx="11" ry="4.2" transform="rotate(120)"></ellipse>
</g></svg><span>React</span></div>
<div><svg viewBox="0 0 250 250" aria-hidden="true">
<path d="M125 30 31.9 63.2l14.2 123.1L125 230l78.9-43.7 14.2-123.1z" fill="none"
stroke="currentColor" stroke-width="13" stroke-linejoin="round"></path>
<path fill="currentColor" fill-rule="evenodd"
d="M125 62 74 182.6h20.4l10.9-27.3h39.4l10.9 27.3H176zm15.6 76.4h-31.2L125 100z"></path>
</svg><span>Angular</span></div>
</div>

<svg class="robot" aria-hidden="true" focusable="false">${robot}<use href="#${robotId()}"></use></svg>
<p class="reads">The contracts say what it is. Your style plugin says what it looks like.
<b>Arena carries the language and never the skin.</b></p>

</body></html>
`;
}
