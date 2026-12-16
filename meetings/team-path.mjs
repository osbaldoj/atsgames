// This path is a label, not a credential. It never grants access to a wheel.
export function teamSlug(pathname) {
  return (
    /^\/meetings-([a-z0-9][a-z0-9-]{0,39})\/?$/i
      .exec(pathname)?.[1]
      .toLowerCase() ?? null
  );
}
