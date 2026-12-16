const examples = Array.from({ length: 6 }, (_, i) => "Player " + (i + 1));
function parse(text) {
  const names = text
    .split(/\r?\n/)
    .map((s) => s.trim().replace(/\s+/g, " "))
    .filter(Boolean);
  if (!names.length || names.length > 48)
    throw Error("Enter between 1 and 48 names.");
  if (names.some((s) => s.length > 36 || s.includes("\0")))
    throw Error("Use plain text and keep names under 37 characters.");
  const unique = new Set(names.map((s) => s.toLowerCase().normalize()));
  if (unique.size !== names.length)
    throw Error("Two names match. Add initials or remove the duplicate.");
  return names;
}
export function installWheel({ get, storage, play }) {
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
  const saved = storage.read("names");
  if (saved)
    try {
      active = parse(saved);
      keep = true;
    } catch {}
  function update(next, save = keep) {
    keep = save;
    active = next;
    const ok = storage.save("names", keep ? active.join("\n") : null);
    draw();
    return ok;
  }
  get("edit").onclick = () => {
    names.value = active.join("\n");
    remember.checked = keep;
    issue.textContent = "";
    editor.showModal();
    names.select();
  };
  get("apply").onclick = () => {
    try {
      const next = parse(names.value);
      if (!update(next, remember.checked)) {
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
      names.value = parse(await file.text()).join("\n");
      issue.textContent = "";
    } catch (e) {
      issue.textContent = e.message;
    }
  };
  get("export").onclick = () => {
    try {
      const list = parse(names.value);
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
  get("clear").onclick = () => {
    remember.checked = false;
    get("saved").textContent = update(examples, false)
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
    const n = active.length,
      slice = 360 / n;
    disc.replaceChildren();
    get("wheel").setAttribute("aria-label", active.join(", "));
    setAngle(0);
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
  spin.onclick = async () => {
    if (spin.disabled) return;
    const sounds = get("fx").checked;
    if (sounds) play("drum");
    get("fx").disabled = get("clear").disabled = true;
    spin.disabled = get("edit").disabled = true;
    const index = uniformIndex(active.length);
    const target = (360 - (index * 360) / active.length) % 360;
    const originalLabel = spin.textContent;
    spin.style.minWidth = spin.offsetWidth + "px";
    spin.textContent = "Spinning…";
    await rotateTo(target);
    spin.textContent = originalLabel;
    spin.style.minWidth = "";
    // Leave the selected slice visible under the fixed pointer before the dialog opens.
    if (!reduced()) await new Promise((resolve) => setTimeout(resolve, 350));
    winner = active[index];
    if (sounds) play("cup");
    get("winner").textContent = winner;
    get("remove").disabled = active.length < 2;
    get("copy").textContent = "Copy name";
    result.showModal();
    celebrate();
  };
  get("copy").onclick = async () => {
    try {
      await navigator.clipboard.writeText(winner);
      get("copy").textContent = "Copied!";
    } catch {
      getSelection().selectAllChildren(get("winner"));
      get("copy").textContent = "Copy selection";
    }
  };
  get("remove").onclick = () => {
    if (active.length > 1) update(active.filter((name) => name !== winner));
    result.close();
  };
  result.onclose = () => {
    spin.disabled =
      get("edit").disabled =
      get("fx").disabled =
      get("clear").disabled =
        false;
    get("spark").replaceChildren();
  };
  return {
    refresh: () => {
      if (!spin.disabled) draw();
    },
  };
}
