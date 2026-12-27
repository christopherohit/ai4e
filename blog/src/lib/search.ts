import MiniSearch, { type Query, type SearchResult } from 'minisearch';
import { foldTone, normalizeVi } from './normalize';
import { expandQuery } from './synonyms';
import type { CategorySlug } from './site';

/** One entry of /search-index.json. */
export interface SearchDoc {
  id: string;
  url: string;
  title: string;
  description: string;
  category: CategorySlug;
  tags: string[];
  headings: string[];
  /** Names defined in the article (first column of <Terms> and <Vocab>), e.g. "copy-on-write". */
  glossary?: string[];
  body: string;
}

export interface SearchHit {
  doc: SearchDoc;
  score: number;
  /** Normalized terms that matched (index terms + query terms), for highlighting. */
  terms: string[];
}

export interface SearchEngine {
  index: MiniSearch<SearchDoc>;
  docs: Map<string, SearchDoc>;
}

const FIELDS = ['title', 'tags', 'headings', 'glossary', 'description', 'body'] as const;
export const SEARCH_BOOST = { title: 4, tags: 3, headings: 2, glossary: 2.5, description: 2, body: 1 };

/** Word tokenizer shared by indexing and querying (letters/digits, Unicode aware). */
export function tokenize(text: string): string[] {
  return text.split(/[^\p{L}\p{N}]+/u).filter(Boolean);
}

export function processTerm(term: string): string | null {
  const normalized = normalizeVi(term);
  return normalized ? normalized : null;
}

export function createSearchEngine(docs: readonly SearchDoc[]): SearchEngine {
  const index = new MiniSearch<SearchDoc>({
    fields: [...FIELDS],
    storeFields: ['category'],
    tokenize,
    processTerm,
    extractField: (doc, field) => {
      const value = (doc as unknown as Record<string, unknown>)[field];
      return Array.isArray(value) ? value.join(' · ') : String(value ?? '');
    },
    // Âm tiết tiếng Việt rất ngắn: “no” mà khớp đầu từ hay khớp gần đúng thì trúng cả “nói”, “nối”, “nò”.
    // Chỉ khớp đầu từ với chữ đang gõ dở (chữ cuối) hoặc chữ dài, và chỉ dung lỗi chính tả với chữ dài.
    searchOptions: { boost: SEARCH_BOOST, prefix: (term, index, terms) => term.length > 3 || (index === terms.length - 1 && term.length > 1), fuzzy: (term) => (term.length > 5 ? 0.2 : false) },
  });
  index.addAll(docs as SearchDoc[]);
  return { index, docs: new Map(docs.map((doc) => [doc.id, doc])) };
}

export interface SearchOptions {
  category?: CategorySlug | '';
  limit?: number;
}

function buildQuery(phrases: string[], combineWith: 'AND' | 'OR'): Query {
  return {
    combineWith: 'OR',
    queries: phrases.map((phrase, index) => ({
      queries: [phrase],
      combineWith,
      boost: index === 0 ? SEARCH_BOOST : { title: 3, tags: 2, headings: 1.5, glossary: 1.5, description: 1.5, body: 0.75 },
    })),
  };
}

type Folded = Record<'title' | 'tags' | 'glossary' | 'headings' | 'description' | 'body', string>;
const FIELD_BONUS: Record<keyof Folded, number> = { title: 0.8, tags: 0.6, glossary: 0.6, headings: 0.4, description: 0.3, body: 0.2 };
const foldedCache = new WeakMap<SearchDoc, { plain?: Folded; accented?: Folded }>();
const fold = (text: string, accented: boolean) => ` ${tokenize(accented ? foldTone(text) : normalizeVi(text)).join(' ')} `;

/** Whole text of each field as " từ từ từ ", kept per article so typing stays instant. */
function foldedFields(doc: SearchDoc, accented: boolean): Folded {
  const cache = foldedCache.get(doc) ?? {};
  const key = accented ? 'accented' : 'plain';
  cache[key] ??= Object.fromEntries((Object.keys(FIELD_BONUS) as (keyof Folded)[]).map((field) => {
    const value = doc[field] ?? '';
    return [field, fold(Array.isArray(value) ? value.join(' · ') : value, accented)];
  })) as Folded;
  foldedCache.set(doc, cache);
  return cache[key];
}

/**
 * The index matches words one by one and ignores accents, so “hồi quy” also finds “hỏi … quy tắc”.
 * Returns 0 when the article never uses the typed phrase as it is (accents included when typed); otherwise a factor that
 * grows with the fields using it, doubled when the title opens with it.
 */
function phraseFactor(doc: SearchDoc, query: string): number {
  const accented = normalizeVi(query) !== foldTone(query);
  const phrase = fold(query, accented);
  if (!phrase.trim()) return 0;
  const fields = foldedFields(doc, accented);
  const found = (Object.keys(FIELD_BONUS) as (keyof Folded)[]).reduce((sum, field) => sum + (fields[field].includes(phrase) ? FIELD_BONUS[field] : 0), 0);
  return found === 0 ? 0 : (1 + found) * (fields.title.startsWith(phrase) ? 2 : 1);
}

/**
 * Search with Vietnamese normalization + EN↔VI synonym expansion.
 * Every phrase (original query + synonyms) must match all of its words; if that finds
 * nothing, falls back to matching any word.
 */
export function searchDocs(engine: SearchEngine, query: string, options: SearchOptions = {}): SearchHit[] {
  const phrases = expandQuery(query);
  if (phrases.length === 0) return [];
  const filter = options.category
    ? (result: SearchResult) => result.category === options.category
    : undefined;
  let results = engine.index.search(buildQuery(phrases, 'AND'), { filter });
  if (results.length === 0) results = engine.index.search(buildQuery(phrases, 'OR'), { filter });
  const unique = (terms: string[]) => [...new Set(terms.map(normalizeVi))];
  const own = unique(tokenize(query)), related = unique(phrases.flatMap((phrase) => tokenize(phrase)));
  const ranked = results
    .map((result) => ({ result, doc: engine.docs.get(String(result.id))! }))
    .map(({ result, doc }) => {
      const factor = phraseFactor(doc, query);
      return { result, doc, exact: factor > 0, score: result.score * (factor || 1) };
    })
    .sort((a, b) => Number(b.exact) - Number(a.exact) || b.score - a.score);
  return ranked.slice(0, options.limit ?? ranked.length).map(({ result, doc, score }) => {
    // Tô đúng chữ người đọc gõ. Chỉ khi bài không có chữ nào trong số đó mới tô từ đồng nghĩa đã giúp tìm ra bài.
    const near = unique(result.terms).filter((term) => own.some((typed) => typed.length > 3 && (term.startsWith(typed) || Math.abs(term.length - typed.length) < 2)));
    const mine = [...new Set([...own, ...near])];
    const seen = matchRanges([doc.title, doc.description, ...doc.tags].join(' '), mine).length > 0;
    return { doc, score, terms: seen ? mine : [...new Set([...mine, ...related])] };
  });
}

function escapeHtml(text: string): string {
  return text.replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`);
}

/** Normalized copy of `text` whose indices map 1:1 to the original string's UTF-16 indices. */
function normalizedParallel(text: string): string {
  let out = '';
  for (let i = 0; i < text.length; i++) {
    const normalized = normalizeVi(text[i]!);
    out += normalized.length === 1 ? normalized : text[i]!.toLowerCase().slice(0, 1) || ' ';
  }
  return out;
}

/** Ranges [start, end) of words that equal a term, or start with a term long enough to mean something on its own. */
function matchRanges(text: string, terms: readonly string[]): Array<[number, number]> {
  const normalized = normalizedParallel(text);
  const wanted = [...new Set(terms.filter((term) => term.length > 0))].sort((a, b) => b.length - a.length);
  const ranges: Array<[number, number]> = [];
  const wordPattern = /[\p{L}\p{N}]+/gu;
  for (const match of normalized.matchAll(wordPattern)) {
    const word = match[0];
    const term = wanted.find((candidate) => word === candidate || (candidate.length > 3 && word.startsWith(candidate)));
    if (term) ranges.push([match.index!, match.index! + term.length]);
  }
  return ranges;
}

/** Glossary names of an article that contain every word of the query, so a result can say why it was found. */
export function matchedNames(doc: SearchDoc, query: string, limit = 2): string[] {
  const typed = tokenize(normalizeVi(query));
  if (typed.length === 0) return [];
  return (doc.glossary ?? []).filter((name) => {
    const words = tokenize(normalizeVi(name));
    return typed.every((term) => words.some((word) => word === term || (term.length > 3 && word.startsWith(term))));
  }).slice(0, limit);
}

/** HTML-escaped text with matched terms wrapped in <mark>. */
export function highlight(text: string, terms: readonly string[]): string {
  const ranges = matchRanges(text, terms);
  let html = '';
  let cursor = 0;
  for (const [start, end] of ranges) {
    html += escapeHtml(text.slice(cursor, start)) + '<mark>' + escapeHtml(text.slice(start, end)) + '</mark>';
    cursor = end;
  }
  return html + escapeHtml(text.slice(cursor));
}

/** Short excerpt of `text` around the first match (plain text, not escaped). */
export function snippet(text: string, terms: readonly string[], length = 180): string {
  if (text.length <= length) return text;
  const first = matchRanges(text, terms)[0];
  if (!first) return text.slice(0, length).trimEnd() + '…';
  let start = Math.max(0, first[0] - Math.floor(length / 3));
  const space = text.lastIndexOf(' ', start);
  if (start > 0 && space > start - 20) start = space + 1;
  const end = Math.min(text.length, start + length);
  return (start > 0 ? '…' : '') + text.slice(start, end).trim() + (end < text.length ? '…' : '');
}

/**
 * Drops tags but keeps the sentences inside component props, e.g. <StoryHook question="…" items={['…']} />.
 * A regular expression cannot do this: props may contain tags, braces and quotes of their own.
 */
function stripTags(source: string): string {
  let out = '', i = 0;
  while (i < source.length) {
    if (source[i] !== '<' || !/[A-Za-z/]/.test(source[i + 1] ?? '')) { out += source[i++]; continue; }
    const kept: string[] = [];
    let depth = 0, j = i + 1;
    for (; j < source.length; j++) {
      const c = source[j]!;
      if (c === '{') depth++;
      else if (c === '}') depth--;
      else if (c === '>' && depth === 0) break;
      else if (c === '"' || c === "'" || c === '`') {
        const end = source.indexOf(c, j + 1);
        if (end < 0) break;
        const text = source.slice(j + 1, end).replace(/<[^>]*>/g, '').trim();
        if (/\s/.test(text) && text.length > 12) kept.push(text);
        j = end;
      }
    }
    out += ` ${kept.join(' ')} `;
    i = j + 1;
  }
  return out;
}

/** Plain text from an MDX body: drops frontmatter, imports/exports, tags, code, math and markdown syntax. */
export function stripMdx(source: string): string {
  const prose = source
    .replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n?/, '')
    .replace(/^\s*(import|export)\s[^\n]*$/gm, '')
    .replace(/```[^\n]*\n([\s\S]*?)```/g, ' ')
    .replace(/\$\$[\s\S]*?\$\$/g, ' ')
    .replace(/\$[^$\n]+\$/g, ' ')
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/\{\/\*[\s\S]*?\*\/\}/g, ' ');
  return stripTags(prose)
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/^\s{0,3}#{1,6}\s+/gm, '')
    .replace(/^\s{0,3}>\s?/gm, '')
    .replace(/^\s*([-*+]|\d+\.)\s+/gm, '')
    .replace(/^\s*\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)*\|?\s*$/gm, ' ')
    .replace(/[|*_~`]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}
