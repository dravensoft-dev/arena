/* The picture Arena is recognised by: one component, its contracts, five appearances a project can
 * give it, a slot for the reader's own, and one branch of the token tree. The button carries what
 * ArenaButton renders; the five are catalogue entries in their default palettes. A slice is written
 * as arena build writes a palette class with the entry as root plugin, because a role resolves
 * var(--color-*) where declared; the entry's plugin.css is scoped to its slice. The branch is read
 * from the emphasis sheet, the entry's answer and the button's hook, so a rename moves it or stops
 * the build. The thought is two ellipses joined at the height where they cross, as one outline.
 * Chrome refuses an external use over file://, so the robot is drawn inline. */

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
export const HERO_HEIGHT = 1080;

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

export const EMPHASIS_SHEET = 'frameworks/tailwind/consume/vocabulary/Emphasis.generated.css';

const PRIMARY_FILL = /@scope \(\.arena-emphasis-primary\)[\s\S]*?--arena-emphasis-fill:\s*var\(--([\w-]+),var\(--([\w-]+)\)\)/;

export function heroBranch(base = repoRoot) {
  const found = PRIMARY_FILL.exec(readFileSync(join(base, EMPHASIS_SHEET), 'utf8'));
  if (!found) throw new Error(`hero-page: ${EMPHASIS_SHEET} carries no primary --arena-emphasis-fill, so the hero draws no branch`);
  const [, part, role] = found as unknown as [string, string, string];
  const entry = HERO_ENTRIES[0] as string;
  const tokens = JSON.parse(readFileSync(join(entryDir(base, entry), 'plugin.tokens.json'), 'utf8')) as Record<string, { $value?: unknown }>;
  const colour = /^\{color\.([\w-]+)\}$/.exec(String(tokens[role]?.$value ?? ''))?.[1];
  if (colour === undefined) throw new Error(`hero-page: ${entry} answers ${role} with no palette colour, so the branch has no root`);
  const manifest = [...layerManifests().values()].find((one) => one.component === 'ArenaButton');
  const hook = manifest ? arenaSlotDataFor(manifest).root?.['data-arena-part'] : undefined;
  if (hook === undefined) throw new Error('hero-page: ArenaButton carries no data-arena-part on its root');
  return [
    { name: `--color-${colour}`, level: 'the palette', file: 'arena.config.json' },
    { name: `--${role}`, level: 'the role', file: 'plugin.tokens.json' },
    { name: `--${part}`, level: 'the part', file: 'plugin.tokens.json' },
    { name: `[data-arena-part="${hook}"]`, level: 'the hook', file: 'plugin.css' },
  ];
}

const THOUGHT = { cx: 870, top: { cy: 395, rx: 455, ry: 204 }, tree: { cy: 694, rx: 468, ry: 156 } };

const halfWidth = ({ cy, rx, ry }: { cy: number; rx: number; ry: number }, y: number) =>
  rx * Math.sqrt(Math.max(0, 1 - ((y - cy) / ry) ** 2));

export function thoughtPath() {
  const { cx, top, tree } = THOUGHT;
  let low = top.cy;
  let high = top.cy + top.ry;
  for (let step = 0; step < 40; step += 1) {
    const mid = (low + high) / 2;
    if (halfWidth(top, mid) > halfWidth(tree, mid)) low = mid; else high = mid;
  }
  const y = low.toFixed(1);
  const half = halfWidth(top, low);
  const left = (cx - half).toFixed(1);
  const right = (cx + half).toFixed(1);
  return `M${left} ${y} A${top.rx} ${top.ry} 0 1 1 ${right} ${y} A${tree.rx} ${tree.ry} 0 1 1 ${left} ${y} Z`;
}

const branch = () => heroBranch()
  .map(({ name, level, file }, i) => `<div class="node" style="margin-left:${i * 34}px">`
    + `${i === 0 ? '' : '<i>└─</i>'}<b>${name}</b><span>${level} · ${file}</span></div>`)
  .join('\n');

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
.contract.design{top:632px}
.contract b{display:block;font-family:var(--font-mono);font-size:26px;color:var(--crimson);
letter-spacing:0.01em}
.contract span{display:block;margin-top:12px;font-size:24px;color:var(--mute);line-height:1.35}
svg.wires{position:absolute;inset:0;width:${HERO_WIDTH}px;height:${HERO_HEIGHT}px}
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
.branch{position:absolute;left:490px;top:626px;display:flex;flex-direction:column;gap:12px}
.node{display:flex;align-items:baseline;gap:14px;white-space:nowrap}
.node i{font-style:normal;font-family:var(--font-mono);font-size:20px;color:var(--mute)}
.node b{font-family:var(--font-mono);font-size:20px;font-weight:500;color:var(--text-strong)}
.node span{font-size:18px;color:var(--mute)}
.robot{position:absolute;left:498px;top:900px;width:1em;height:1em;font-size:132px;color:var(--mute);fill:currentColor}
.reads{position:absolute;left:664px;top:918px;font-size:30px;color:var(--mute);max-width:648px;
line-height:1.4;margin:0}
.reads b{color:var(--text-strong);font-weight:600}
.layers{position:absolute;left:88px;top:968px;display:flex;align-items:center;gap:44px;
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
<div class="contract design"><b>contracts/design</b>
<span>the token tree a project answers, at any level</span></div>

<svg class="wires" viewBox="0 0 ${HERO_WIDTH} ${HERO_HEIGHT}" fill="none">
<defs><marker id="tip" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7"
orient="auto"><path d="M0 0 L10 5 L0 10 z" fill="var(--crimson)"></path></marker></defs>
<path d="M398 212 C 446 228, 436 292, 470 314" stroke="var(--crimson)" stroke-width="4"
marker-end="url(#tip)"></path>
<path d="M398 444 C 430 446, 448 446, 470 446" stroke="var(--crimson)" stroke-width="4"
marker-end="url(#tip)"></path>
<path d="M398 646 C 430 646, 448 642, 470 642" stroke="var(--crimson)" stroke-width="4"
marker-end="url(#tip)"></path>
<path d="${thoughtPath()}" stroke="var(--mute)" stroke-width="2"></path>
<circle cx="602" cy="852" r="13" stroke="var(--mute)" stroke-width="2"></circle>
<circle cx="578" cy="878" r="8" stroke="var(--mute)" stroke-width="2"></circle>
</svg>

<div class="component">ArenaButton</div>
<div class="split">
${slices()}
</div>

<div class="branch">
${branch()}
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
