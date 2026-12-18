export const siteName: string;
export const homeCover: string;
export function homeMetadata(
  count: number,
  index: number,
): {
  title: string;
  description: string;
};
export function gameTitle(
  name: string,
  index: number,
  headline?: string[],
): string;
export function collectionTitle(
  collection: { names: string[]; searchNames?: string[] },
  index: number,
): string;
export function arcadePath(id: string, code: string): string;
export function browsingPath(id: string, pathname?: string): string;
export function pageData(
  origin: string,
  path: string,
  home: string,
  language: string,
  type: string,
  name: string,
  description: string,
  cover: string,
): string;
