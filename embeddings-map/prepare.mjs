// Collects Doka articles from data/doka into results/articles.json.
// Takes the content sections and drops stubs (tags: placeholder).
// Run: node prepare.mjs
import { readFileSync, readdirSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { execSync } from 'node:child_process';

const ROOT = 'data/doka';
const SECTIONS = ['css', 'html', 'js', 'a11y', 'tools', 'recipes'];
// How many characters of article text go to the model. e5-small sees up to 512 tokens,
// so every model gets the same chunk and the comparison is fair.
const BODY_CHARS = 1500;

function parseFrontmatter(src) {
  const m = src.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
  if (!m) return { meta: {}, body: src };
  const meta = {};
  let key = null;
  for (const line of m[1].split('\n')) {
    const kv = line.match(/^([a-z_]+):\s*(.*)$/i);
    if (kv) {
      key = kv[1];
      meta[key] = kv[2] ? kv[2].replace(/^["']|["']$/g, '') : [];
      continue;
    }
    const item = line.match(/^\s+-\s+(.*)$/);
    if (item && key && Array.isArray(meta[key])) meta[key].push(item[1].replace(/^["']|["']$/g, ''));
  }
  return { meta, body: m[2] };
}

function cleanMarkdown(md) {
  // Keep inline code as is: tags like `<figure>` there are the article's subject, not markup.
  return md
    .replace(/```[\s\S]*?```/g, ' ') // code blocks
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ') // images
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1') // links → text
    .split(/(`[^`\n]+`)/)
    .map((part, i) =>
      i % 2
        ? part.slice(1, -1)
        : part
            .replace(/<iframe[\s\S]*?<\/iframe>/g, ' ')
            .replace(/<[^>]+>/g, ' ')
            .replace(/^#+\s*/gm, '')
            .replace(/[*_|]|^>/gm, ' '),
    )
    .join('')
    .replace(/\s+/g, ' ')
    .trim();
}

const articles = [];
for (const section of SECTIONS) {
  for (const slug of readdirSync(`${ROOT}/${section}`).sort()) {
    const file = `${ROOT}/${section}/${slug}/index.md`;
    if (!existsSync(file)) continue;
    const { meta, body } = parseFrontmatter(readFileSync(file, 'utf8'));
    const tags = Array.isArray(meta.tags) ? meta.tags : [];
    if (tags.includes('placeholder')) continue;
    const title = cleanMarkdown(meta.title || slug);
    const description = cleanMarkdown(meta.description || '');
    const text = cleanMarkdown(body).slice(0, BODY_CHARS);
    articles.push({
      id: `${section}/${slug}`,
      section,
      title,
      description,
      kind: tags.includes('article') ? 'article' : 'doka',
      related: Array.isArray(meta.related) ? meta.related : [],
      text,
    });
  }
}

const commit = execSync(`git -C ${ROOT} log -1 --format=%H`).toString().trim();
mkdirSync('results', { recursive: true });
writeFileSync('results/articles.json', JSON.stringify({ commit, count: articles.length, articles }, null, 1));
const bySection = Object.groupBy(articles, (a) => a.section);
console.log(`${articles.length} articles @ ${commit.slice(0, 7)}`);
console.log(Object.entries(bySection).map(([s, a]) => `${s}:${a.length}`).join(' '));
