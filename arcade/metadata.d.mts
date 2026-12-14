export const siteName: string;
export const homeCover: string;
export function homeMetadata(count: number, index: number): {
  title: string;
  description: string;
};
export function gameTitle(name: string, index: number): string;
export function collectionTitle(
  collection: { names: string[]; searchNames?: string[] },
  index: number,
): string;
