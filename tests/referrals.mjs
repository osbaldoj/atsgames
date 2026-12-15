import { measurement } from "../arcade/kit/measurement.ts";
import assert from "node:assert/strict";
import { referralChannel } from "../arcade/kit/referral.ts";
assert.equal(referralChannel("", "https://t.co/abc"), "x");
assert.equal(
  referralChannel("", "https://www.google.com/search?q=test"),
  "google",
);
assert.equal(referralChannel("", "https://x.com.example.org"), undefined);
assert.equal(referralChannel("?utm_source=__proto__", ""), undefined);
assert.equal(referralChannel("?utm_source=anonymous", ""), undefined);
for (const policy of ["optin", "optout", "dnt", "gpc", "unknown"]) {
  let allowed = policy !== "optout";
  const mock = {
    window: new EventTarget(),
    navigator: {
      onLine: true,
      globalPrivacyControl: policy === "gpc",
      doNotTrack: policy === "dnt" ? "1" : "0",
    },
    localStorage: {
      getItem: () =>
        JSON.stringify({
          actor: allowed ? "a".repeat(32) : "",
          until: Date.now() + 30000,
        }),
    },
    location: {
      origin: "https://atsgames.com",
      search: policy === "unknown" ? "" : "?utm_source=x&utm_content=private",
    },
    document: { referrer: "" },
    matchMedia: () => ({ matches: false }),
  };
  for (const [k, value] of Object.entries(mock))
    Object.defineProperty(globalThis, k, { value, configurable: true });
  const requests = [];
  globalThis.fetch = async (path, options) => {
    assert.equal(path, "/games/discovery");
    requests.push(JSON.parse(options.body));
  };
  const r = measurement(
    (a) => a,
    true,
    () => 0,
  );
  r.track("surprise", "snake");
  location.search = "";
  r.track("start", "snake");
  r.track("start", "snake");
  allowed = false;
  r.track("surprise", "snake");
  const steps = requests.filter((b) => b.name.startsWith("referral_"));
  assert.deepEqual(
    steps.map((s) => s.name),
    policy === "optin"
      ? ["referral_landing", "referral_surprise", "referral_start"]
      : [],
  );
  assert.equal(
    requests.length,
    policy === "optin" ? 6 : policy === "unknown" ? 3 : 0,
  );
  assert.ok(!JSON.stringify(requests).includes("private"));
  console.log(policy, requests.length, steps.length);
}
