import { statSync } from 'node:fs';
import { isAbsolute, join, relative, resolve, sep } from 'node:path';
import Markdoc from '@markdoc/markdoc';
import { createReader } from '@keystatic/core/reader';
import config from '../keystatic.config.mjs';
import { encodeEmail } from './email.mjs';
import { markdocConfig } from './markdoc-config.mjs';
import { validateDesk, validateSoftware } from './uses.mjs';

const reader = createReader(process.cwd(), config);

// The reader returns Markdoc bodies as class instances, which Next refuses as props, so round-trip through JSON.
// Transform the children: transforming the document itself adds an <article> wrapper.
function toTree(body) {
  if (!body?.node) return null;
  return JSON.parse(
    JSON.stringify(Markdoc.transform(body.node.children, markdocConfig)),
  );
}

const publicDir = join(process.cwd(), 'public');

// A path such as /../package.json exists on disk but is never served from the export.
export function publicFile(path) {
  if (!path.startsWith('/')) {
    throw new Error(`${path} must start with /`);
  }
  if (path.startsWith('//')) {
    throw new Error(`${path} loads from another host, not from public/`);
  }
  const resolved = resolve(publicDir, `.${path}`);
  const inside = relative(publicDir, resolved);
  if (inside === '') {
    throw new Error(`${path} does not name a file in public/`);
  }
  if (inside === '..' || inside.startsWith(`..${sep}`) || isAbsolute(inside)) {
    throw new Error(`${path} resolves outside public/`);
  }
  return resolved;
}

// A folder exists on disk too, but a logo must name a file the mask can load.
export function isPublicFile(path) {
  return (
    statSync(publicFile(path), { throwIfNoEntry: false })?.isFile() ?? false
  );
}

function transformBlocks(blocks, slug) {
  return blocks.map((block) => {
    if (block.discriminant === 'content') {
      return {
        ...block,
        value: { ...block.value, body: toTree(block.value.body) },
      };
    }
    if (block.discriminant === 'desk') {
      validateDesk(block.value, `pages/${slug}`);
    }
    if (block.discriminant === 'software') {
      validateSoftware(block.value, `pages/${slug}`, isPublicFile);
    }
    return block;
  });
}

export async function getHome() {
  return reader.singletons.home.readOrThrow();
}

// The address is encoded here so the plain form never reaches page props or the exported bundle.
export async function getGlobal() {
  const global = await reader.singletons.global.readOrThrow();
  return {
    ...global,
    footer: { ...global.footer, email: encodeEmail(global.footer.email) },
  };
}

// The measure script runs while the boxes may be stale or invalid, so this skips page validation.
export async function getDeskImagePath(slug) {
  const page = await reader.collections.pages.read(slug);
  const desk = page?.blocks.find((block) => block.discriminant === 'desk');
  if (!desk?.value.image?.src) {
    throw new Error(`pages/${slug} has no desk image`);
  }
  return publicFile(desk.value.image.src);
}

export async function getPage(slug) {
  const page = await reader.collections.pages.read(slug);
  if (!page || page.draft) return null;
  return { ...page, blocks: transformBlocks(page.blocks, slug) };
}

export async function listPageSlugs() {
  const pages = await reader.collections.pages.all();
  return pages.filter(({ entry }) => !entry.draft).map(({ slug }) => slug);
}

export async function listProjects({ featuredOnly = false } = {}) {
  const projects = await reader.collections.projects.all();
  return projects
    .map(({ slug, entry }) => ({ slug, ...entry }))
    .filter((p) => !p.draft && (!featuredOnly || p.featured))
    .sort((a, b) => (b.publish_date ?? '').localeCompare(a.publish_date ?? ''));
}
