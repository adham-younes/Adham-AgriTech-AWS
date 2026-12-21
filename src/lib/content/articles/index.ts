import fs from 'fs';
import path from 'path';
import matter from 'gray-matter';
import { compileMDX } from 'next-mdx-remote/rsc';
import remarkGfm from 'remark-gfm';

export type ArticleMetadata = {
  slug: string;
  category: string;
  level: string;
  coverImage: string;
  tags: string[];
  publishDate: string;
  title: string;
  summary: string;
  title_ar?: string;
  summary_ar?: string;
};

const ARTICLES_DIR = path.join(
  process.cwd(),
  'src',
  'lib',
  'content',
  'articles',
  'mdx'
);

function loadAllFiles() {
  return fs
    .readdirSync(ARTICLES_DIR)
    .filter(file => file.endsWith('.mdx'))
    .map(file => path.join(ARTICLES_DIR, file));
}

export function getAllArticlesMetadata(): ArticleMetadata[] {
  return loadAllFiles()
    .map(filePath => {
      const raw = fs.readFileSync(filePath, 'utf8');
      const { data } = matter(raw);
      return data as ArticleMetadata;
    })
    .sort((a, b) => (a.publishDate > b.publishDate ? -1 : 1));
}

export function getArticleSource(slug: string) {
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) return null;
  const filePath = path.join(ARTICLES_DIR, slug + '.mdx');
  if (!fs.existsSync(filePath)) return null;
  const { data, content } = matter(fs.readFileSync(filePath, 'utf8'));
  const english = fs.readFileSync(path.join(ARTICLES_DIR, 'en', slug + '.mdx'), 'utf8');
  return {
    metadata: data as ArticleMetadata,
    bodies: { ar: content, en: english },
  };
}

export async function getArticleBySlug(slug: string) {
  const article = getArticleSource(slug);
  if (!article) return null;
  const compile = (source: string) => compileMDX({
    source,
    options: { mdxOptions: { remarkPlugins: [remarkGfm] } },
  });
  const [ar, en] = await Promise.all([compile(article.bodies.ar), compile(article.bodies.en)]);
  return { frontmatter: article.metadata, bodies: { ar: ar.content, en: en.content } };
}

export function searchArticles(
  query: string,
  category?: string
): ArticleMetadata[] {
  const normalized = query.trim().toLowerCase();
  return getAllArticlesMetadata().filter(article => {
    const matchesCategory = category ? article.category === category : true;
    if (!normalized) return matchesCategory;
    const haystack =
      `${article.title} ${article.title_ar ?? ''} ${article.summary} ${article.summary_ar ?? ''} ${article.tags?.join(' ')}`.toLowerCase();
    return matchesCategory && haystack.includes(normalized);
  });
}
