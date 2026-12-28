/** Names a reader may type to find an article: the first column of its <Terms> and <Vocab> lists. */

const LIST = /<(?:Terms|Vocab)\s[\s\S]*?\]\}\s*\/>/g;
const PAIR = /\[\s*'((?:[^'\\]|\\.)*)'\s*,/g;

/** Plain text of every name, in reading order, without duplicates. */
export function glossaryNames(body: string): string[] {
  const names: string[] = [];
  for (const list of body.match(LIST) ?? []) {
    for (const pair of list.matchAll(PAIR)) names.push(pair[1]!.replace(/<[^>]*>/g, '').replace(/\\'/g, "'").trim());
  }
  return [...new Set(names)];
}
