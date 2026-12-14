export type Alias = { key: string; language: string; name: string };
export function readAlias(key: unknown): Alias | null;
export function suggestions(language: string): Alias[];
export function picker(
  language: string,
  previous?: string,
  random?: () => number,
): () => Alias;
