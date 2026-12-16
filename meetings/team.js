import { sharedList } from "./shared.js";
import { teamSlug } from "./team-path.mjs";

// Team codes are random credentials issued out of band. A path alone has no
// associated roster. Keep the derivation stable across hosts and releases.
export async function teamSecret(pathname, code) {
  const slug = teamSlug(pathname);
  if (!slug || !code.trim()) throw Error("Missing team path or code.");
  const bytes = new TextEncoder();
  const material = await crypto.subtle.importKey(
    "raw",
    bytes.encode(code.trim()),
    "PBKDF2",
    false,
    ["deriveBits"],
  );
  const key = await crypto.subtle.deriveBits(
    {
      name: "PBKDF2",
      iterations: 600000,
      salt: bytes.encode("ats-meetings-v1:" + slug),
      hash: "SHA-256",
    },
    material,
    256,
  );
  return Array.from(new Uint8Array(key), (b) =>
    b.toString(16).padStart(2, "0"),
  ).join("");
}

export function unlockTeam(get) {
  const gate = get("teamGate"),
    field = get("teamCode"),
    status = get("teamStatus"),
    button = get("unlockTeam");
  gate.oncancel = (event) => event.preventDefault();
  gate.showModal();
  return new Promise((resolve) => {
    get("teamForm").onsubmit = async (event) => {
      event.preventDefault();
      if (button.disabled || !field.value.trim()) return;
      button.disabled = field.readOnly = true;
      status.textContent = "Opening your team wheel…";
      try {
        const secret = await teamSecret(location.pathname, field.value);
        const session = await sharedList(secret);
        const snapshot = await session.load();
        field.value = "";
        gate.close();
        resolve({
          session,
          snapshot,
          link: location.origin + location.pathname.replace(/\/$/, ""),
        });
      } catch (error) {
        button.disabled = field.readOnly = false;
        status.textContent =
          error.status === 404
            ? "Check the team link and code, then try again."
            : "Couldn’t open this wheel. Check your connection and try again.";
        field.select();
      }
    };
  });
}
