import { count, type Strings } from "./language";
import { fruit } from "./art";
import { orchard as O } from "./sim";
import type { Session } from "./session";

function power(button: HTMLButtonElement, title: string) {
  button.classList.add("power");
  button.innerHTML =
    '<span class="symbols" aria-hidden="true"><canvas class="art" width="256" height="172"></canvas><span class="tag"></span></span><strong></strong><small></small>';
  button.querySelector("strong")!.textContent = title;
  const c = button.querySelector("canvas")!.getContext("2d")!;
  c.scale(4, 4);
  const tag = button.querySelector<HTMLElement>(".tag")!;
  const sub = button.querySelector("small")!;
  function update(
    badge: string,
    detail: string,
    disabled: boolean,
    description = detail,
  ) {
    if (tag.textContent !== badge) tag.textContent = badge;
    if (sub.textContent !== detail) sub.textContent = detail;
    const label = [title, description, badge].join(" · ");
    if (button.ariaLabel !== label) button.ariaLabel = label;
    if (button.disabled !== disabled) button.disabled = disabled;
  }
  return { c, update };
}

function drawRemoval(a: CanvasRenderingContext2D, example: number) {
  fruit(a, example, 14, 24, 11, -0.3);
  fruit(a, example, 42, 24, 11, 0.25);
  fruit(a, example, 28, 24, 13);
  a.fillStyle = "#d73d46";
  a.beginPath();
  a.arc(49, 11, 9, 0, Math.PI * 2);
  a.fill();
  a.strokeStyle = "#fff9e8";
  a.lineWidth = 2;
  a.stroke();
  a.lineCap = "round";
  a.lineWidth = 3;
  a.beginPath();
  a.moveTo(45, 11);
  a.lineTo(53, 11);
  a.stroke();
}

function drawUpgrade(r: CanvasRenderingContext2D, tier: number) {
  r.clearRect(0, 0, 64, 43);
  if (tier >= O.ripenLimit) return fruit(r, tier, 32, 22, 16);
  fruit(r, tier, 11, 23, 10, -0.16);
  fruit(r, tier + 1, 48, 22, 14, 0.15);
  r.strokeStyle = "#64352f";
  r.lineWidth = 2.8;
  r.lineJoin = "round";
  r.lineCap = "round";
  r.beginPath();
  r.moveTo(23, 22);
  r.lineTo(32, 22);
  r.moveTo(28, 18);
  r.lineTo(32, 22);
  r.lineTo(28, 26);
  r.stroke();
}

export function createPowers(
  harvest: HTMLButtonElement,
  ripen: HTMLButtonElement,
  l: Strings,
  rtl: boolean,
) {
  const name = (tier: number) => l.fruits[tier];
  const remove = power(harvest, l.removeTitle);
  const upgrade = power(ripen, l.upgradeTitle);
  if (rtl) {
    upgrade.c.translate(64, 0);
    upgrade.c.scale(-1, 1);
  }
  drawRemoval(remove.c, 1);
  let lastTier = -1;
  return (
    session: Session,
    premium: boolean,
    playing: boolean,
    direct = false,
  ) => {
    const b = session.board;
    const wait = premium ? 0 : session.wait;
    const left = session.left;
    harvest.hidden = b.daily;
    const video = !direct && !premium && !wait && left > 0;
    harvest.classList.toggle("video", video);
    const uses = count(left === 1 ? l.use : l.uses, left);
    remove.update(
      !left
        ? l.noUses
        : wait
          ? count(l.wait, wait)
          : (video ? l.video + " · " : "") + uses,
      l.allType,
      !playing || !b.drops || !left || wait > 0 || b.daily,
    );
    if (lastTier !== b.active) {
      lastTier = b.active;
      drawUpgrade(upgrade.c, b.active);
    }
    const max = b.active >= O.ripenLimit;
    const change = max
      ? name(b.active)
      : name(b.active) + (rtl ? " ← " : " → ") + name(b.active + 1);
    const need = O.sunCost - b.sunlight;
    const missing = count(need === 1 ? l.missingOne : l.missing, need);
    const detail = max ? l.drop : need ? missing : change;
    const badge = max ? l.max : need ? b.sunlight + "/" + O.sunCost : l.free;
    upgrade.update(
      badge,
      detail,
      !playing || !b.canRipen,
      detail === change ? change : change + " · " + detail,
    );
  };
}
