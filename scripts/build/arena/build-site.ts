/* Assembles the published site out of the built tree. It copies, and rewrites only the Markdown
 * links the site does not carry to the repository at this release's tag: a page names its assets by
 * a relative href counting directories, so the output holds the same shape under the same names.
 * The icon sprite travels with assets/, so no font does. copyAll, not package-assembly's copyTree,
 * whose exclusions differ. An adopter build declaring this Arena is copied whole but for the tool
 * directories, after the rewrite. A page's JavaScript is copied by following it: the React pages
 * load unbundled ES modules, so the entry alone put up pages answering 200 at every href with an
 * empty root. It authors what serve.ts answers at request time and a static host cannot: an index
 * per directory a visitor lands on, the landing page with the bundler table environments.md holds
 * (a page that lost it fails the build), the sitemap, robots.txt, a 404 and the preview card. */

import { appendFileSync, existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { isMainModule } from '../../utils/main-module.ts';
import { repoRoot } from '../../lib/arena/repo-root.ts';
import { reset, write, copy, repositoryBase, version, TOKEN_CATALOGUE_READS } from '../../lib/arena/package-assembly.ts';
import { walkFiles } from '../../utils/walk-files.ts';
import { relPosix } from '../../utils/posix-path.ts';
import {
  DOMAIN, SITE_DIR, LAYERS, COPIED, COPIED_FILES, SINK_PAGE,
  SPRITE_FILE, entryPoints, sinkNames, variantSinkNames, components, pages, indexedDirectories,
  playgroundsOnDisk, playgroundSections, modules, titleOf, url, directoryUrl, REPOSITORY,
  publishedAdopter, adopterVerdict, type AdopterVerdict,
} from '../../lib/arena/site-pages.ts';
import { arenaEnv } from '../../lib/arena/arena-scripts-vars.ts';
import { renderPageImage } from '../../lib/arena/page-image.ts';
import {
  HERO_SHEET, HERO_SOURCE, HERO_FILE, HERO_WIDTH, HERO_HEIGHT, heroPage, heroRobot, heroStyles,
} from '../../lib/arena/hero-page.ts';
import { LLMS_INDEX, layerFile, index, corpus, servedDocs } from '../../lib/arena/llms-index.ts';
import { retarget } from '../../lib/arena/agent-payload.ts';
import { withForeignTrees } from '../../lib/arena/foreign-trees.ts';

export const node = {
  name: 'build:site',
  reads: [
    'skills/design/SKILL.md', 'skills/design/references/**/*.md', 'frameworks/**/INDEX.md', 'frameworks/VOCABULARY.md', 'frameworks/**/*.prompt.md',
    '!frameworks/*/build/package/**', '!frameworks/*/dist/**',
    'intro/**', 'arena-from-scratch/identity*.html', 'contracts/behaviour/**', 'contracts/design/**', 'contracts/design-generated/**', 'assets/**',
    'plugin-style-store/**/plugin.css', 'plugin-style-store/catalogue/*/plugin.tokens.json', 'plugin-style-store/catalogue/*/arena.config.json',
    'frameworks/tailwind/consume/**', 'frameworks/react/vendor/**',
    'frameworks/kitchen-sink/*.sink.json', 'frameworks/*/kitchen-sink/**', 'frameworks/*/components/**',
    'frameworks/*/playground/**', 'frameworks/react/*.generated.js', 'frameworks/react/*.ts',
    'frameworks/angular/build/demo/**',
    '.claude-plugin/plugin.json', 'frameworks/tailwind/Hues.json', 'frameworks/tailwind/vocabulary/**',
    'AGENTS.md', 'contracts/AGENTS.md', 'CONTRIBUTING.md', 'DOUBTS.md', 'contracts/api/MemberForms.md', 'frameworks/AGENTS.md',
    'frameworks/CHARTS.md', 'frameworks/tailwind/AGENTS.md', 'plugin-style-store/AGENTS.md',
    'plugin-style-store/catalogue/AGENTS.md', ...TOKEN_CATALOGUE_READS,
  ],
  writes: [`${SITE_DIR}/**`],
  feeds: ['check:community', 'check:site'],
};

export const OG_FILE = 'og.png';
export const OG_SOURCE = 'og.html';
export const OG_WIDTH = 1200;
export const OG_HEIGHT = 630;

export const NEVER_COPIED = withForeignTrees();

export function retargetPages(out: string, written: string[], base = repoRoot) {
  const repository = repositoryBase(base);
  for (const file of written.filter((one) => one.endsWith('.md'))) {
    const rel = relPosix(out, file);
    const text = readFileSync(file, 'utf8');
    const kept = retarget(
      text, rel, repository,
      (path) => existsSync(join(out, ...path.split('/'))),
      (path) => existsSync(join(base, ...path.split('/'))),
    );
    if (kept !== text) writeFileSync(file, kept);
  }
}

export function copyAll(from: string, out: string, rel: string) {
  const written = [];
  for (const file of walkFiles(from, { skip: (name) => NEVER_COPIED.has(name) })) {
    written.push(copy(file, out, `${rel}/${relPosix(from, file)}`));
  }
  return written;
}

export function adopterBuild(env = arenaEnv(), base = repoRoot): { dir: string; verdict: AdopterVerdict } | null {
  const dir = env.ARENA_ADOPTER_BUILD;
  if (dir === undefined || dir === '') return null;
  if (!existsSync(dir)) return { dir, verdict: { publish: false, line: `${dir}: not published, the directory is not there` } };
  return { dir, verdict: adopterVerdict(dir, version(base)) };
}

export function adopterDeclares(dir: string | undefined, outputFile?: string, base = repoRoot): AdopterVerdict {
  const verdict: AdopterVerdict = dir === undefined || dir === '' || dir.startsWith('-')
    ? { publish: false, line: `--adopter-declares needs a directory, and got ${JSON.stringify(dir ?? '')}` }
    : adopterVerdict(dir, version(base));
  if (outputFile) appendFileSync(outputFile, `publish=${verdict.publish}\n`);
  return verdict;
}

export function adopterClash(out: string, dir: string, name: string) {
  if (existsSync(join(out, name))) {
    return `${dir}: not published, /${name}/ is already a path this site holds`;
  }
  if (existsSync(join(dir, 'index.html'))) {
    return `${dir}: not published, it carries an index.html, which the page this site writes at /${name}/ would replace`;
  }
  return null;
}

export function placeAdopter(out: string, env = arenaEnv(), base = repoRoot) {
  const adopter = adopterBuild(env, base);
  if (adopter === null) return [];
  const { dir, verdict } = adopter;
  const clash = verdict.publish ? adopterClash(out, dir, verdict.manifest.name) : null;
  console.log(`build-site: ${clash ?? verdict.line}`);
  let written: string[] = [];
  let placed = false;
  if (verdict.publish && clash === null) {
    const name = verdict.manifest.name;
    try {
      written = copyAll(dir, out, name);
      placed = true;
    } catch (error) {
      rmSync(join(out, name), { recursive: true, force: true });
      console.log(`build-site: ${dir}: not published, copying it failed: ${error instanceof Error ? error.message : String(error)}`);
    }
  }
  if (env.GITHUB_OUTPUT) appendFileSync(env.GITHUB_OUTPUT, `adopter=${placed ? 'published' : 'refused'}\n`);
  return written;
}

export const BODY = 'body{margin:0;background:var(--bg);color:var(--text-strong);'
  + 'font-family:var(--font-body);line-height:1.55}'
  + 'a{color:var(--crimson)}code,pre{font-family:var(--font-mono)}';

const escape = (text: string) =>
  text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const head = (title: string, description: string, canonical: string | null, depth: number) => {
  const up = '../'.repeat(depth);
  const addressed = canonical === null
    ? '<meta name="robots" content="noindex">'
    : `<link rel="canonical" href="${canonical}">\n<meta property="og:url" content="${canonical}">`;
  return `<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${escape(title)}</title>
<meta name="description" content="${escape(description)}">
${addressed}
<meta property="og:type" content="website">
<meta property="og:title" content="${escape(title)}">
<meta property="og:description" content="${escape(description)}">
<meta property="og:image" content="https://${DOMAIN}/${OG_FILE}">
<meta property="og:image:width" content="${OG_WIDTH}">
<meta property="og:image:height" content="${OG_HEIGHT}">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="${up}assets/app-icon.svg">
<link rel="stylesheet" href="${up}intro/styles.css">
<link rel="stylesheet" href="${up}intro/toggle.css">
<style>${BODY}</style>
</head><body>`;
};

export type Section = { heading?: string; links: { href: string; label: string }[] };

export function indexPage(
  title: string, description: string, canonical: string, sections: Section[], depth: number,
) {
  const blocks = sections.map(({ heading, links }) => {
    const items = links
      .map(({ href, label }) => `  <li><a href="${href}">${escape(label)}</a></li>`)
      .join('\n');
    const headed = heading === undefined
      ? ''
      : `<h2 style="font-family:var(--font-display)">${escape(heading)}</h2>\n`;
    return `${headed}<ul style="line-height:2">\n${items}\n</ul>`;
  }).join('\n');
  return `${head(title, description, canonical, depth)}
<main style="max-width:60rem;margin:0 auto;padding:var(--sp-6)">
<h1 style="font-family:var(--font-display)">${escape(title)}</h1>
${blocks}
</main>
</body></html>
`;
}

export const TAGLINE = 'One design system, in React and in Angular, from one contract.';

export function structuredData() {
  return JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'SoftwareSourceCode',
    name: 'Arena by Dravensoft',
    alternateName: 'Arena',
    description: TAGLINE,
    url: `https://${DOMAIN}/`,
    codeRepository: REPOSITORY,
    license: 'https://opensource.org/license/mit',
    programmingLanguage: ['TypeScript', 'CSS'],
    runtimePlatform: ['React', 'Angular'],
    applicationCategory: 'DeveloperApplication',
    image: `https://${DOMAIN}/${OG_FILE}`,
    author: { '@type': 'Organization', name: 'Dravensoft' },
  });
}

export function adopterSection(out: string) {
  const adopter = publishedAdopter(out);
  if (adopter === null) return '';
  const blocks = adopter.sections.map(({ heading, links }) => `<h3 style="font-family:var(--font-display)">${escape(heading)}</h3>
<ul style="line-height:2">
${links.map(({ href, label }) => `  <li><a href="./${adopter.name}/${escape(href)}">${escape(label)}</a></li>`).join('\n')}
</ul>`).join('\n');
  return `
<h2 style="font-family:var(--font-display)">${escape(adopter.title)}</h2>
<p style="max-width:44rem">${escape(adopter.description)}</p>
${blocks}
<p style="max-width:44rem">Built against Arena ${escape(adopter.arena)}. <a href="${escape(adopter.repository)}">The repository</a>.</p>
`;
}

export const MEASURED_PAGE = 'skills/design/references/environments.md';
export const MEASURED_HEADING = '## What did each bundler measure?';
export const BUNDLERS_PAGE = 'skills/design/references/bundlers/index.md';

const inline = (cell: string) => escape(cell).replace(/`([^`]+)`/g, '<code>$1</code>');

export function measuredTable(text: string) {
  const lines = text.split('\n');
  const at = lines.indexOf(MEASURED_HEADING);
  if (at === -1) throw new Error(`${MEASURED_PAGE} carries no "${MEASURED_HEADING}"`);
  const next = lines.findIndex((line, index) => index > at && line.startsWith('## '));
  const section = lines.slice(at + 1, next === -1 ? undefined : next);
  const start = section.findIndex((line) => line.startsWith('|'));
  const end = section.findIndex((line, index) => index > start && !line.startsWith('|'));
  const table = start === -1 ? [] : section.slice(start, end === -1 ? undefined : end);
  if (table.length < 3) throw new Error(`${MEASURED_PAGE} carries no table under "${MEASURED_HEADING}"`);
  const cells = (line: string) => line.replace(/^\|/, '').replace(/\|$/, '').split('|').map((cell) => cell.trim());
  return { header: cells(table[0]!), rows: table.slice(2).map(cells) };
}

export function measuredSection(base = repoRoot) {
  const { header, rows } = measuredTable(readFileSync(join(base, MEASURED_PAGE), 'utf8'));
  const head = header.map((cell) => `<th style="text-align:left;padding:var(--sp-2)">${inline(cell)}</th>`).join('');
  const body = rows
    .map((row) => `  <tr>${row.map((cell) => `<td style="padding:var(--sp-2);border-top:1px solid var(--edge-separator)">${inline(cell)}</td>`).join('')}</tr>`)
    .join('\n');
  return `
<h2 style="font-family:var(--font-display)">What each bundler measured</h2>
<p style="max-width:44rem">Arena does not depend on a bundler: any bundler that resolves a package's
<code>exports</code> builds an app with it that works. Each bundler below was measured, and on those the
config of its page keeps Arena's JavaScript and its package sheet in files of their own, so a release
of the app downloads Arena again only where that row says so. Figures are KB of 1024 bytes, brotli at
quality 11, written React / Angular; "x to y" is the build before and after the page's config.</p>
<div style="overflow-x:auto">
<table style="border-collapse:collapse;font-size:var(--fs-sm)">
<thead><tr>${head}</tr></thead>
<tbody>
${body}
</tbody>
</table>
</div>
<p style="max-width:44rem"><a href="./${MEASURED_PAGE}">How each row was measured</a>, and
<a href="./${BUNDLERS_PAGE}">the config each bundler's page gives</a>.</p>
`;
}

export function landingPage(base = repoRoot, out = join(base, SITE_DIR)) {
  const drawn = components('react', base).length;
  const links = entryPoints(base).filter((entry) => entry.public);
  const cards = links
    .map((entry) => `  <li><a href=".${entry.path}">${escape(entry.label)}</a></li>`)
    .join('\n');
  return `${head('Arena by Dravensoft', TAGLINE, `https://${DOMAIN}/`, 0)}
<script type="application/ld+json">${structuredData()}</script>
<main style="max-width:64rem;margin:0 auto;padding:var(--sp-8) var(--sp-6)">
<h1 style="font-family:var(--font-display);font-size:var(--fs-hero);margin:0">Arena by Dravensoft</h1>
<p style="font-size:var(--fs-lg);color:var(--mute);max-width:44rem">${escape(TAGLINE)}</p>

<img src="./${HERO_FILE}" width="${HERO_WIDTH}" height="${HERO_HEIGHT}" alt="One ArenaButton under
five style plugins, with the API, behaviour and design contracts pointing at it and one branch of
the token tree it is painted through" style="max-width:100%;
height:auto;margin:var(--sp-6) 0">

<p style="max-width:44rem">Every value traces to a design token, every component's API and every
accessibility pattern it binds is a contract file rather than a paragraph, and a gate holds the
code, the documentation and the published packages to those contracts. An agent handed this
system does not guess at it: it reads the contract that governs what it is about to write, and
the gate tells it when it got it wrong.</p>

<p style="max-width:44rem"><strong>Arena carries the language and not the skin.</strong> The same
${drawn} components ship under both framework names, rendering the same pixels, and your palettes
and fonts arrive in an <code>arena.config.json</code> your project writes.</p>

<pre style="background:var(--surface-card);padding:var(--sp-4);border-radius:var(--r-lg);overflow-x:auto"><code>bun add @dravensoft/arena-react     # or @dravensoft/arena-angular</code></pre>

<h2 style="font-family:var(--font-display)">See it</h2>
<ul style="line-height:2">
${cards}
</ul>
${adopterSection(out)}
${measuredSection(base)}
<h2 style="font-family:var(--font-display)">Take it</h2>
<ul style="line-height:2">
  <li><a href="https://www.npmjs.com/package/@dravensoft/arena-react">@dravensoft/arena-react</a></li>
  <li><a href="https://www.npmjs.com/package/@dravensoft/arena-angular">@dravensoft/arena-angular</a></li>
  <li><a href="${REPOSITORY}">The repository, MIT</a></li>
</ul>
</main>
</body></html>
`;
}

export function ogPage() {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8">
<link rel="stylesheet" href="intro/styles.css">
<style>
html,body{margin:0;padding:0}
body{width:${OG_WIDTH}px;height:${OG_HEIGHT}px;display:flex;flex-direction:column;justify-content:center;
padding:0 96px;box-sizing:border-box;background:var(--bg)}
h1{font-family:var(--font-display);font-size:96px;margin:0 0 24px;color:var(--text-strong);letter-spacing:-0.02em}
h1 span{font-size:44px;color:var(--mute);letter-spacing:0;margin-left:20px;font-weight:500}
p{font-family:var(--font-body);font-size:34px;margin:0;color:var(--mute);max-width:900px;line-height:1.35}
.rule{width:180px;height:10px;background:var(--crimson);border-radius:999px;margin-bottom:40px}
</style></head><body>
<div class="rule"></div>
<h1>Arena<span>by Dravensoft</span></h1>
<p>${escape(TAGLINE)}</p>
</body></html>
`;
}

export function notFoundPage() {
  return `${head('Not found, Arena by Dravensoft', 'That page is not here.', null, 0)}
<main style="max-width:40rem;margin:0 auto;padding:var(--sp-8) var(--sp-6)">
<h1 style="font-family:var(--font-display)">That page is not here</h1>
<p><a href="/">Back to the start</a></p>
</main>
</body></html>
`;
}

export function robots() {
  return `User-agent: *\nAllow: /\n\nSitemap: https://${DOMAIN}/sitemap.xml\n`;
}

export function sitemap(base = repoRoot, out = join(base, SITE_DIR)) {
  const located = [...indexedDirectories(base, out).map(directoryUrl), ...pages(base, out).map(url)];
  const entries = located.map((loc) => `  <url><loc>${loc}</loc></url>`).join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${entries}\n</urlset>\n`;
}

function sectionsFor(directory: string, base: string, out: string): Section[] {
  if (directory === 'intro/guidelines') {
    return [{ links: guidelineLinks(base, out) }];
  }
  const adopter = publishedAdopter(out);
  if (adopter !== null && directory === adopter.name) {
    return adopter.sections.map(({ heading, links }) => ({ heading, links }));
  }
  const drawn = /^frameworks\/([a-z]+)\/components$/.exec(directory);
  if (drawn) return playgroundSections(drawn[1] ?? '', base);
  const sink = /^frameworks\/([a-z]+)\/kitchen-sink$/.exec(directory);
  if (sink) {
    return [{ links: sinkNames(base).map((name) => ({ href: `${name}/`, label: name })) }];
  }
  const one = /^frameworks\/([a-z]+)\/kitchen-sink\/([a-z]+)$/.exec(directory);
  if (one) return [{ links: [{ href: SINK_PAGE, label: titleOf(`${directory}/${SINK_PAGE}`, base) }] }];
  return [];
}

function guidelineLinks(base: string, out: string) {
  const dir = join(base, 'intro', 'guidelines');
  if (!existsSync(dir)) return [];
  return pages(base, out)
    .filter((rel) => rel.startsWith('intro/guidelines/'))
    .map((rel) => ({ href: rel.slice('intro/guidelines/'.length), label: titleOf(rel, base) }));
}

export async function buildSite(base = repoRoot, out = join(base, SITE_DIR)) {
  reset(out);
  const written: string[] = [];

  for (const tree of COPIED) {
    if (existsSync(join(base, tree))) written.push(...copyAll(join(base, tree), out, tree));
  }
  if (!existsSync(join(out, SPRITE_FILE))) {
    throw new Error(`build-site: the site carries no ${SPRITE_FILE}, so every page drawing an ArenaIcon paints nothing; `
      + 'bun run build:sprite writes it');
  }

  for (const rel of COPIED_FILES) written.push(copy(join(base, rel), out, rel));

  for (const layer of LAYERS) {
    const sinks = join(base, 'frameworks', layer, 'kitchen-sink');
    if (existsSync(sinks)) {
      written.push(...copyAll(sinks, out, `frameworks/${layer}/kitchen-sink`));
    }
    for (const rel of playgroundsOnDisk(layer, base).values()) {
      written.push(copy(join(base, rel), out, rel));
    }
  }

  const carried = new Set(written);
  for (const rel of modules(base)) {
    if (carried.has(join(out, rel))) continue;
    written.push(copy(join(base, rel), out, rel));
  }

  for (const rel of servedDocs(base)) written.push(copy(join(base, rel), out, rel));

  retargetPages(out, written, base);

  written.push(...placeAdopter(out, arenaEnv(), base));

  for (const directory of indexedDirectories(base, out)) {
    const depth = directory === '' ? 0 : directory.split('/').length;
    const rel = directory === '' ? 'index.html' : `${directory}/index.html`;
    const page = directory === ''
      ? landingPage(base, out)
      : indexPage(
        titleFor(directory, out), descriptionFor(directory, base, out), directoryUrl(directory),
        sectionsFor(directory, base, out), depth,
      );
    written.push(write(out, rel, page));
  }

  written.push(write(out, LLMS_INDEX, index(base)));
  for (const layer of LAYERS) written.push(write(out, layerFile(layer), corpus(layer, base)));

  written.push(write(out, OG_SOURCE, ogPage()));
  written.push(write(out, '404.html', notFoundPage()));
  written.push(write(out, 'robots.txt', robots()));
  written.push(write(out, 'sitemap.xml', sitemap(base, out)));
  written.push(write(out, 'CNAME', `${DOMAIN}\n`));

  written.push(write(out, HERO_SHEET, await heroStyles()));
  written.push(write(out, HERO_SOURCE, heroPage(components('react', base).length, heroRobot(base))));

  const png = await renderPageImage(join(out, OG_SOURCE), OG_WIDTH, OG_HEIGHT);
  writeFileSync(join(out, OG_FILE), png);
  written.push(join(out, OG_FILE));

  const hero = await renderPageImage(join(out, HERO_SOURCE), HERO_WIDTH, HERO_HEIGHT);
  writeFileSync(join(out, HERO_FILE), hero);
  written.push(join(out, HERO_FILE));

  return written;
}

function descriptionFor(directory: string, base: string, out: string) {
  const adopter = publishedAdopter(out);
  if (adopter !== null && directory === adopter.name) return adopter.description;
  if (directory === 'intro/guidelines') {
    return 'The specimens every Arena screen is drawn from: colour, type, spacing, effects and '
      + 'icons, each showing the token a component reads rather than describing it.';
  }
  const drawn = /^frameworks\/([a-z]+)\/components$/.exec(directory);
  if (drawn) {
    return `Every Arena component under ${drawn[1]}, each on a page that draws it and lets you `
      + 'change what it takes.';
  }
  const sink = /^frameworks\/([a-z]+)\/kitchen-sink$/.exec(directory);
  if (sink) {
    return `Every Arena component under ${sink[1]} on one page, under each style plugin this `
      + 'repository ships, the chart variants and the palette islands on a page of their own each.';
  }
  const one = /^frameworks\/([a-z]+)\/kitchen-sink\/([a-z]+)$/.exec(directory);
  if (one && one[2] === 'palettes') {
    return `A palette island under ${one[1]} drawn in each polarity, with its overlay open, on one page.`;
  }
  if (one && variantSinkNames(base).includes(one[2] ?? '')) {
    return `Every chart variant the demos declare under ${one[1]} on one page: absent data, `
      + 'values at and past the ends of the scale, and configurations a chart warns about.';
  }
  if (one) {
    return `The ${one[2]} style plugin drawing every Arena component under ${one[1]} on one page.`;
  }
  return TAGLINE;
}

function titleFor(directory: string, out: string) {
  const adopter = publishedAdopter(out);
  if (adopter !== null && directory === adopter.name) return `${adopter.title}, Arena by Dravensoft`;
  if (directory === 'intro/guidelines') return 'Guidelines, Arena by Dravensoft';
  const drawn = /^frameworks\/([a-z]+)\/components$/.exec(directory);
  if (drawn) return `Playgrounds, ${drawn[1]}`;
  const sink = /^frameworks\/([a-z]+)\/kitchen-sink$/.exec(directory);
  if (sink) return `Kitchen sinks, ${sink[1]}`;
  const one = /^frameworks\/([a-z]+)\/kitchen-sink\/([a-z]+)$/.exec(directory);
  if (one) return `${one[2]}, ${one[1]}`;
  return directory;
}

async function main() {
  const at = process.argv.indexOf('--adopter-declares');
  if (at !== -1) {
    console.log(adopterDeclares(process.argv[at + 1], process.env.GITHUB_OUTPUT).line);
    return;
  }
  const written = await buildSite();
  console.log(`build-site: ${written.length} file(s) into ${SITE_DIR}`);
}

if (isMainModule(import.meta.url)) await main();
