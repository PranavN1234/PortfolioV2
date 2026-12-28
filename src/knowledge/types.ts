export const sourceId = /^(?:[a-zA-Z0-9_-]{1,64}|doi-10[.]\d{4,9}\/[a-z0-9._-]{1,48})$/;
export type KnowledgeItem = {
  id: string;
  revision: number;
  status: 'approved';
  kind: string;
  title: string;
  text: string;
  sources: { url: string; revision?: string }[];
  publishedAt?: string;
  relatedIds: string[];
  tags: string[];
  authors?: string[];
  year?: number;
  venue?: string;
  pages?: string;
  doi?: string;
};
