// Keep fragment and team secrets in the browser. Send a separate, derived
// capability to the Worker, never the decryption key or the plaintext list.
const prefix = "#wheel=";
const utf8 = new TextEncoder();
const hex = (bytes) =>
  Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
const base64 = (bytes) =>
  btoa(String.fromCharCode(...bytes))
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replace(/=+$/, "");
const decode = (text) =>
  Uint8Array.from(atob(text.replaceAll("-", "+").replaceAll("_", "/")), (c) =>
    c.charCodeAt(0),
  );
export function wheelLink() {
  return location.hash.startsWith(prefix)
    ? location.hash.slice(prefix.length)
    : null;
}
export async function sharedList(
  secret = hex(crypto.getRandomValues(new Uint8Array(32))),
  initialPolicy = null,
) {
  if (!/^[a-f0-9]{64}$/.test(secret))
    throw Error("This link is incomplete. Ask the host for the full link.");
  const raw = Uint8Array.from(secret.match(/../g), (s) => parseInt(s, 16));
  const aes = await crypto.subtle.importKey("raw", raw, "AES-GCM", false, [
    "encrypt",
    "decrypt",
  ]);
  const key = hex(
    new Uint8Array(
      await crypto.subtle.digest("SHA-256", utf8.encode("edit:" + secret)),
    ),
  );
  const link = location.origin + "/meetings" + prefix + secret;
  const parameters = (iv, v) => ({
    name: "AES-GCM",
    iv,
    additionalData: utf8.encode("wheel-v1:" + v),
  });
  let version = 0;
  // This policy travels inside the encrypted snapshot. Ordinary wheels have no fixed entry.
  let policy = initialPolicy;
  async function request(action, body = {}) {
    let response;
    try {
      response = await fetch("/meetings/wheels", {
        method: "POST",
        cache: "no-store",
        credentials: "omit",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, key, version, ...body }),
        signal: AbortSignal.timeout(12000),
      });
    } catch {
      throw Error("Connection lost. Reopen the link to check the latest list.");
    }
    if (response.status === 404)
      throw Object.assign(
        Error(
          "Wheel not found. Check your link or ask the host for a new one.",
        ),
        { status: response.status },
      );
    if (response.status === 409)
      throw Error(
        "Another host changed the list. Your change was not saved. Refresh the wheel.",
      );
    if (!response.ok) throw Error("Could not sync. Please try again shortly.");
    return response.json();
  }
  return {
    link,
    async load() {
      const data = await request("read");
      const bytes = decode(data.sealed);
      const plain = await crypto.subtle.decrypt(
        parameters(bytes.slice(0, 12), data.version),
        aes,
        bytes.slice(12),
      );
      const changed = data.version !== version;
      const { names, fixed } = JSON.parse(new TextDecoder().decode(plain));
      if (typeof names !== "string")
        throw Error("Invalid list. Check the link.");
      policy =
        fixed &&
        typeof fixed.name === "string" &&
        /^[^\r\n\0]{1,36}$/.test(fixed.name) &&
        fixed.name.trim() === fixed.name
          ? {
              name: fixed.name,
              shortcut:
                typeof fixed.shortcut === "string" &&
                /^[a-z]$/.test(fixed.shortcut)
                  ? fixed.shortcut
                  : null,
            }
          : null;
      version = data.version;
      return { text: names, changed, policy };
    },
    async save(text) {
      const iv = crypto.getRandomValues(new Uint8Array(12));
      const encrypted = await crypto.subtle.encrypt(
        parameters(iv, version + 1),
        aes,
        utf8.encode(JSON.stringify({ names: text, fixed: policy })),
      );
      const { version: next } = await request("save", {
        sealed: base64([...iv, ...new Uint8Array(encrypted)]),
      });
      version = next;
    },
    delete: () => request("delete"),
  };
}
