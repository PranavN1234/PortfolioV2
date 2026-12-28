import { importSnapshot, type Version } from './github.ts';
import type { KnowledgeItem } from './types.ts';

export function words(text: string) {
  return text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
}

const filler = new Set(words(
  'a an the is are was did does what which tell me about his he at in on of for do pranav iyer your you my',
));


function terms(text: string) {
  return words(text).filter(word => !filler.has(word)).map(word => word === 'uses' ? 'use' : word);
}

export function createKnowledge() {
  const versions = new Map<string, Version>();
  let items: KnowledgeItem[] = [];
  return {
    refresh(files: unknown[]) {
      items = [];
      items = importSnapshot(files, versions);
    },
    getById(id: string) {
      return structuredClone(items.find(item => item.id === id) ?? null);
    },
    getByType(kind: string) {
      return structuredClone(items.filter(item => item.kind === kind));
    },
    getLatest(limit: number) {
      if (!Number.isSafeInteger(limit) || limit < 1) return [];
      return structuredClone(items.filter(item => item.publishedAt)
        .sort((a, b) => b.publishedAt!.localeCompare(a.publishedAt!) || a.id.localeCompare(b.id))
        .slice(0, limit));
    },
    search(question: string) {
      const query = terms(question);
      if (!query.some(term => term !== 'experience')) return [];
      return structuredClone(items.filter(item => {
        const tokens = new Set(terms([item.title, item.text, ...item.tags].join(' ')));
        if (item.kind === 'work') tokens.add('experience');
        return query.every(term => tokens.has(term));
      }));
    },
  };
}
