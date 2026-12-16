import { wheelLink, sharedList } from "./shared.js";
const examples = Array.from({ length: 6 }, (_, i) => "Player " + (i + 1));
function parse(text, fixed) {
  const names = text
    .split(/\r?\n/)
    .map((s) => s.trim().replace(/\s+/g, " "))
    .filter(Boolean);
  if (fixed) {
    const index = names.findIndex(
      (name) =>
        name.normalize().toLowerCase() === fixed.toLowerCase().normalize(),
    );
    if (index < 0) names.push(fixed);
    else names[index] = fixed;
  }
  if (!names.length || names.length > 48)
    throw Error("Enter between 1 and 48 names.");
  if (names.some((s) => s.length > 36 || s.includes("\0")))
    throw Error("Use plain text and keep names under 37 characters.");
  const unique = new Set(names.map((s) => s.toLowerCase().normalize()));
  if (unique.size !== names.length)
    throw Error("Two names match. Add initials or remove the duplicate.");
  return names;
}
export function installWheel({ get, storage, play, team }) {
  const editor = get("editor"),
    names = get("names"),
    remember = get("remember"),
    issue = get("nameIssue");
  const disc = get("disc"),
    spin = get("spin"),
    result = get("result");
  const reduced = () =>
    get("motion").checked ||
    matchMedia("(prefers-reduced-motion: reduce)").matches;
  let active = examples,
    rotation = 0,
    winner,
    keep = false;
  const initialSecret = team ? null : wheelLink();
  const note = get("syncNote"),
    share = get("share"),
    reload = get("reloadWheel"),
    sharing = get("sharing");
  let fixed,
    shortcut,
    session = team?.session,
    firstSnapshot = team?.snapshot,
    loading = false,
    synced = false,
    removing = false;
  const shared = () => initialSecret !== null || !!session;
  function sharedControls() {
    const linked = shared();
    get("drawKind").textContent = linked ? "Shared wheel" : "Random draw";
    remember.closest("label").hidden = linked;
    get("editReminder").hidden = !linked;
    get("apply").textContent = linked ? "Save for everyone" : "Apply names";
    get("clear").hidden = linked;
    get("manageShared").hidden = !linked || !!team;
    if (team) {
      get("drawKind").textContent = "Team wheel";
      get("shareAccess").textContent =
        "Hosts also need the team code to view or edit the names. Share the code separately.";
    }
    reload.hidden = !linked;
    get("makeLink").hidden = linked;
    get("copyLink").hidden = !linked;
    get("shareIntro").textContent = linked
      ? "Use the same link every week. It opens the latest saved names."
      : "Create a shared copy of the current names. Future edits and winner removals will update the same link.";
    get("shareDetail").hidden = linked;
  }
  function busy(value) {
    loading = value;
    const blocked = value || (shared() && !synced);
    spin.disabled = blocked || !active.length;
    get("edit").disabled =
      share.disabled =
      get("deleteWheel").disabled =
        blocked;
    reload.disabled = get("clear").disabled = get("fx").disabled = value;
    get("apply").disabled =
      get("makeLink").disabled =
      get("remove").disabled =
        value;
  }
  const summary = () =>
    !active.length
      ? "Round complete. Edit names to begin again."
      : "Shared list saved.";
  async function refreshShared() {
    if (loading) return false;
    busy(true);
    note.textContent = "Checking shared list…";
    try {
      session ??= await sharedList(initialSecret);
      const { text, changed, policy } = firstSnapshot ?? (await session.load());
      firstSnapshot = null;
      fixed = policy?.name;
      shortcut = policy?.shortcut;
      active = text || fixed ? parse(text, fixed) : [];
      get("editReminder").textContent = fixed
        ? fixed +
          " always has one entry. Saving updates this wheel for everyone."
        : "Saving updates the list for everyone with the link.";
      synced = true;
      draw();
      note.textContent = active.length ? "Shared list up to date." : summary();
      return !changed;
    } catch (e) {
      synced = false;
      note.textContent = e.message;
      return false;
    } finally {
      busy(false);
    }
  }
  async function update(next, save = keep) {
    if (shared()) {
      busy(true);
      note.textContent = "Saving…";
      try {
        await session.save(next.join("\n"));
        active = next;
        draw();
        note.textContent = summary();
        return true;
      } catch (e) {
        note.textContent = e.message;
        throw e;
      } finally {
        busy(false);
      }
    }
    keep = save;
    active = next;
    const ok = storage.save("names", keep ? active.join("\n") : null);
    draw();
    return ok;
  }
  reload.onclick = refreshShared;
  share.onclick = () => {
    get("linkNote").textContent = "";
    get("linkValue").hidden = true;
    sharing.showModal();
  };
  get("makeLink").onclick = async () => {
    busy(true);
    get("linkNote").textContent = "Creating link…";
    try {
      const created = await sharedList();
      await created.save(active.join("\n"));
      session = created;
      synced = true;
      history.replaceState(null, "", session.link);
      sharedControls();
      note.textContent = summary();
      get("linkNote").textContent = "Ready. Copy this link for the next host.";
    } catch (e) {
      get("linkNote").textContent = e.message;
    } finally {
      busy(false);
    }
  };
  get("copyLink").onclick = async () => {
    const link = team?.link ?? session.link;
    try {
      await navigator.clipboard.writeText(link);
      get("linkNote").textContent = "Link copied!";
    } catch {
      const field = get("linkValue");
      field.value = link;
      field.hidden = false;
      field.select();
      get("linkNote").textContent = "Copy the selected link.";
    }
  };
  get("deleteWheel").onclick = async () => {
    if (team) return;
    if (
      !confirm(
        "Permanently delete this wheel for everyone? The shared link will stop working.",
      )
    )
      return;
    busy(true);
    try {
      await session.delete();
      location.replace("/meetings");
    } catch (e) {
      get("saved").textContent = e.message;
      busy(false);
    }
  };
  sharedControls();
  if (shared()) {
    active = [];
    busy(false);
  } else {
    const saved = storage.read("names");
    if (saved)
      try {
        active = parse(saved);
        keep = true;
      } catch {}
  }
  get("edit").onclick = () => {
    names.value = active.join("\n");
    remember.checked = keep;
    issue.textContent = "";
    editor.showModal();
    names.select();
  };
  get("apply").onclick = async () => {
    try {
      const next = parse(names.value, fixed);
      if (!(await update(next, remember.checked))) {
        issue.textContent = "Updated in this tab. Browser storage unavailable.";
        return;
      }
      editor.close();
    } catch (e) {
      issue.textContent = e.message;
    }
  };
  get("import").onclick = () => get("file").click();
  get("file").onchange = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    e.target.value = "";
    try {
      if (file.size > 16384)
        throw Error("Choose a .txt file smaller than 16 KB.");
      names.value = parse(await file.text(), fixed).join("\n");
      issue.textContent = "";
    } catch (e) {
      issue.textContent = e.message;
    }
  };
  get("export").onclick = () => {
    try {
      const list = parse(names.value, fixed);
      const link = document.createElement("a");
      link.href = URL.createObjectURL(
        new Blob([list.join("\n") + "\n"], {
          type: "text/plain;charset=utf-8",
        }),
      );
      link.download = "wheel-names.txt";
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 5000);
      issue.textContent = "";
    } catch (e) {
      issue.textContent = e.message;
    }
  };
  get("clear").onclick = async () => {
    if (shared()) return;
    remember.checked = false;
    get("saved").textContent = (await update(examples, false))
      ? "Names cleared. Sample wheel restored."
      : "Browser storage unavailable.";
  };
  const colors = [
    "#65e4c2",
    "#9cb6ff",
    "#ff947e",
    "#ffcf52",
    "#c5a6fc",
    "#8adeff",
    "#ffadd5",
    "#c3e970",
  ];
  const ink = "#142338";
  function shape(type, attrs, content) {
    const node = document.createElementNS(disc.namespaceURI, type);
    for (const [key, value] of Object.entries(attrs))
      node.setAttribute(key, value);
    if (content) node.textContent = content;
    disc.append(node);
    return node;
  }
  function draw() {
    const n = active.length;
    disc.replaceChildren();
    get("wheel").setAttribute("aria-label", active.join(", "));
    setAngle(0);
    if (!n) return;
    const slice = 360 / n;
    const half = Math.PI / n,
      x = 280 * Math.sin(half),
      y = -280 * Math.cos(half);
    active.forEach((name, i) => {
      const transform = "rotate(" + i * slice + ")";
      if (n === 1) shape("circle", { r: 280, fill: colors[0] });
      else
        shape("path", {
          d: "M0 0 L" + -x + " " + y + " A280 280 0 0 1 " + x + " " + y + " Z",
          fill: colors[i % colors.length],
          stroke: ink,
          "stroke-width": 3,
          transform,
        });
      const radial = n > 6;
      const short = name.length > 15 ? name.slice(0, 14) + "…" : name;
      const label = shape(
        "text",
        {
          transform: transform + (radial ? " rotate(-90)" : ""),
          x: radial ? 161 : 0,
          y: radial ? 0 : -177,
          fill: ink,
          "text-anchor": "middle",
          "dominant-baseline": "central",
          "font-family": "Arial, sans-serif",
          "font-weight": 800,
          "font-size": Math.min(39, 470 / n),
        },
        short,
      );
      const max = radial
        ? 165
        : Math.min(300, 250 * Math.tan(Math.min(half, 1)));
      if (label.getComputedTextLength() > max)
        label.setAttribute(
          "font-size",
          Math.floor(
            (+label.getAttribute("font-size") * max) /
              label.getComputedTextLength(),
          ),
        );
    });
  }
  function uniformIndex(n) {
    const pool = 2 ** 32,
      limit = pool - (pool % n),
      word = new Uint32Array(1);
    do {
      crypto.getRandomValues(word);
    } while (word[0] >= limit);
    return word[0] % n;
  }
  function celebrate() {
    if (reduced()) return;
    for (let i = 0; i < 50; i++) {
      const piece = document.createElement("i");
      piece.style.cssText =
        "left:" +
        Math.random() * 100 +
        "%;background:" +
        colors[i % colors.length];
      get("spark").append(piece);
      piece.animate(
        [
          { transform: "translateY(0)" },
          { transform: "translateY(44vh) rotate(620deg)" },
        ],
        { duration: 1300 + Math.random() * 1300, delay: Math.random() * 500 },
      ).onfinish = () => piece.remove();
    }
  }
  // Rotate in SVG units about the axle. The viewport and all chrome stay stationary.
  function setAngle(degrees) {
    rotation = degrees;
    disc.setAttribute("transform", "rotate(" + degrees + ")");
  }
  function rotateTo(target, { turns = 4, duration = 3520 } = {}) {
    if (reduced()) {
      setAngle(target);
      return;
    }
    const start = performance.now(),
      from = rotation;
    const distance = turns * 360 + ((target - from + 360) % 360);
    return new Promise((resolve) => {
      function step(now) {
        const t = Math.max(0, (now - start) / duration);
        if (t >= 1) {
          setAngle(target);
          resolve();
          return;
        }
        setAngle(from + distance * (1 - (1 - t) ** 3));
        requestAnimationFrame(step);
      }
      requestAnimationFrame(step);
    });
  }
  spin.onclick = () => runSpin(false);
  window.addEventListener("keydown", (event) => {
    if (
      !shortcut ||
      get("draw").hidden ||
      spin.disabled ||
      event.defaultPrevented ||
      event.repeat ||
      event.isComposing ||
      event.ctrlKey ||
      event.altKey ||
      event.metaKey ||
      event.target.isContentEditable ||
      event.target.closest?.(
        "textarea,select,input:not([type=checkbox]):not([type=range])",
      ) ||
      document.querySelector("dialog[open]") ||
      event.key.toLowerCase() !== shortcut
    )
      return;
    event.preventDefault();
    runSpin(true);
  });
  async function runSpin(spotlight) {
    if (spin.disabled) return;
    if (
      shared() &&
      !(await refreshShared()) &&
      !(spotlight && synced && fixed && shortcut)
    ) {
      if (synced && active.length)
        note.textContent = "List changed. Review the names and spin again.";
      return;
    }
    busy(true);
    const sounds = get("fx").checked;
    if (sounds) play("drum");

    const index = spotlight
      ? active.indexOf(fixed)
      : uniformIndex(active.length);
    if (index < 0) {
      busy(false);
      return;
    }
    get("fx").classList.toggle("spotlight", spotlight);
    const target = (360 - (index * 360) / active.length) % 360;
    const originalLabel = spin.textContent;
    spin.style.minWidth = spin.offsetWidth + "px";
    spin.textContent = "Spinning…";
    await rotateTo(target);
    spin.textContent = originalLabel;
    spin.style.minWidth = "";
    // Leave the selected slice visible under the fixed pointer before the dialog opens.
    if (!reduced()) await new Promise((resolve) => setTimeout(resolve, 350));
    get("fx").classList.remove("spotlight");
    winner = active[index];
    if (sounds) play("cup");
    get("winner").textContent = winner;
    get("remove").disabled =
      winner === fixed || (!shared() && active.length < 2);
    get("removeNote").textContent =
      winner === fixed ? winner + " stays on this wheel." : "";
    get("copy").textContent = "Copy name";
    result.showModal();
    celebrate();
  }
  get("copy").onclick = async () => {
    try {
      await navigator.clipboard.writeText(winner);
      get("copy").textContent = "Copied!";
    } catch {
      getSelection().selectAllChildren(get("winner"));
      get("copy").textContent = "Copy selection";
    }
  };
  get("remove").onclick = async () => {
    if (winner === fixed || removing || (!shared() && active.length <= 1))
      return;
    const message = get("removeNote");
    removing = true;
    if (shared()) message.textContent = "Saving…";
    try {
      await update(active.filter((name) => name !== winner));
      result.close();
    } catch (e) {
      message.textContent = e.message;
    } finally {
      removing = false;
    }
  };
  result.onclose = () => {
    if (!removing) busy(false);
    get("spark").replaceChildren();
  };
  return {
    shared: shared(),
    refresh: () => {
      if (loading || editor.open || result.open || sharing.open) return;
      if (shared()) return refreshShared();
      draw();
    },
  };
}
