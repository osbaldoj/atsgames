import channels from "../referrals.json";

// Only pass an allowlisted channel to the aggregate counters. A missing
// referrer (common in apps) is unknown unless the link explicitly tags it.
export function referralChannel(search: string, referrer: string) {
  const tag = new URLSearchParams(search).get("utm_source")?.toLowerCase();
  if (tag) return Object.hasOwn(channels, tag) ? tag : undefined;
  if (!referrer) return;
  try {
    const host = new URL(referrer).hostname;
    return Object.entries(channels).find(([, hosts]) =>
      hosts.includes(host),
    )?.[0];
  } catch {
    return;
  }
}
