import { clamp, Round, W, H, type Touch } from "../quick/model";
import { type Pen } from "../quick/art";
import {
  tuning as tune,
  formation,
  isBoss,
  sectorIndex,
  sectors,
  type Enemy,
} from "./fleet";
import { draw } from "./view";

export type Shot = { x: number; y: number; vx: number; vy: number };
export const powers = ["shield", "split", "pulse"] as const;
export type Drop = { x: number; y: number; kind: (typeof powers)[number] };
export class Play extends Round {
  x = 180;
  target = 180;
  wave = 1;
  life = tune.life;
  safe = 0;
  shield = false;
  rush = false;
  reduced = false;
  locked = false;
  elapsed = 0;
  cool = 0;
  charge = 0;
  split = 0;
  tilt = 0;
  shift = 0;
  dir = 1;
  drop = 0;
  next = 1.5;
  warning = 0;
  turn = 0;
  cleared = 0;
  chain = 0;
  combo = 0;
  kills = 0;
  breaches = 0;
  feedback = "";
  feedbackTime = 0;
  private announce(text: string) {
    this.feedback = text;
    this.feedbackTime = 1.2;
  }
  foes = formation(this.seed, this.wave, this.rush);
  total = this.foes.length;
  bossHP = 0;
  shots: Shot[] = [];
  incoming: Shot[] = [];
  drops: Drop[] = [];
  controls: [string, string][] = [
    ["left", "←"],
    ["boost", this.t("Launch", "Despegar")],
    ["right", "→"],
  ];
  get record() {
    return this.rush ? "bossBest" : "best";
  }
  get zone() {
    return sectorIndex(this.wave, this.rush);
  }
  get sector() {
    return sectors[this.zone];
  }
  get boss() {
    return isBoss(this.wave, this.rush);
  }
  get difficulty() {
    return Math.min(18, this.rush ? this.wave * 3 : this.wave);
  }
  get firing() {
    return this.charge > tune.charge - tune.burst;
  }
  get started() {
    return this.active;
  }
  begin(wave: number, rush: boolean) {
    this.feedbackTime = 0;
    this.rush = rush;
    this.wave = wave;
    this.foes = formation(this.seed, wave, rush);
    this.total = this.foes.length;
    this.bossHP = this.boss ? this.foes[0].hp : 0;
    this.shots = [];
    this.incoming = [];
    this.drops = [];
    this.turn =
      this.elapsed =
      this.shift =
      this.drop =
      this.warning =
      this.cleared =
        0;
    this.combo = this.chain = this.cool = this.charge = 0;
    this.dir = (this.seed + wave) % 2 ? 1 : -1;
    this.next = this.boss ? 1.1 : 1.5;
  }
  key(action: string) {
    if (
      this.locked ||
      this.over ||
      !["ok", "left", "right", "boost"].includes(action)
    )
      return;
    const first = !this.active;
    this.active = true;
    if (action === "left" || action === "right")
      this.target = clamp(this.x + (action === "left" ? -1 : 1) * 16, 16, 344);
    if (action === "boost" && !this.charge && !this.cleared) {
      this.charge = tune.charge;
      this.cool = 0;
      this.sound(790);
    } else if (first) this.sound(510);
  }
  pointer(type: Touch, x: number) {
    if (this.locked || this.over) return;
    if (type === "cancel") this.target = this.x;
    if (type === "start" || type === "move") {
      this.key("ok");
      this.target = clamp(x, 16, 344);
    }
  }
  pos(f: Enemy) {
    if (f.kind === 5)
      return {
        x: 180 + 104 * Math.sin(this.elapsed * (0.76 + this.zone * 0.08)),
        y: f.y + 12 * Math.sin(this.elapsed * 1.7),
      };
    const drift = f.kind === 3 ? Math.sin(this.elapsed * 3 + f.y) * 13 : 0;
    return { x: f.x + this.shift + drift, y: f.y + this.drop };
  }
  private telegraph() {
    const speed = 102 + this.difficulty * 5;
    const add = (x: number, y: number, vx = 0) =>
      this.incoming.push({ x, y, vx, vy: speed });
    if (this.boss) {
      const { x, y } = this.pos(this.foes[0]);
      const aim = clamp(((this.x - x) * speed) / (tune.playerY - y), -125, 125);
      const enraged = this.foes[0].hp <= this.bossHP / 2;
      const count = enraged ? 2 : 1;
      if (this.turn % 3 === 0 || this.zone === 0) {
        for (let i = -count; i <= count; i++) add(x, y + 20, aim + i * 36);
      } else if (this.zone === 1) {
        const gap = (this.turn * 3 + (this.seed >>> 0)) % 7;
        for (let i = 0; i < 7; i++) if (i !== gap) add(36 + i * 48, y);
      } else if (this.zone === 2) {
        for (const side of [-1, 1])
          for (let i = -1; i <= 1; i++)
            add(x + side * 39, y + 15, -side * 55 + i * 32);
      } else {
        for (let i = -3; i <= 3; i++)
          add(x, y + 15, Math.sin(this.turn + i * 0.36) * 110);
      }
      this.warning = 0.6;
      this.next = enraged ? 1.12 : 1.42;
    } else {
      const index =
        (Math.imul(this.seed ^ Math.imul(this.wave, 73), 31) +
          Math.imul(this.turn, 7919)) >>>
        0;
      const enemy = this.foes[index % this.foes.length];
      const { x, y } = this.pos(enemy);
      const aim =
        this.turn % 3 === 2
          ? clamp(
              ((this.x - x) * speed) / Math.max(70, tune.playerY - y),
              -82,
              82,
            )
          : 0;
      if (enemy.kind === 4) {
        add(x, y + 8, aim - 28);
        add(x, y + 8, aim + 28);
      } else add(x, y + 9, aim);
      this.warning = 0.34;
      this.next = Math.max(0.68, 1.54 - this.difficulty * 0.055);
    }
    this.turn++;
  }
  private hurt(breach = false) {
    if (this.safe > 0) return;
    this.safe = tune.invulnerable;
    this.chain = this.combo = 0;
    this.announce(
      this.shield
        ? this.t("Shield blocked hit", "Escudo consumido")
        : breach
          ? this.t("Line breached · −1 life", "Invasión · −1 vida")
          : this.t("Hit · −1 life", "Impacto · −1 vida"),
    );
    if (this.shield) this.shield = false;
    else this.life--;
    this.hit(0, this.x, tune.playerY, "#ff566f");
    if (!this.life) this.end();
  }
  private strike(i: number, x: number, y: number) {
    const f = this.foes[i];
    f.flash = 0.09;
    if (--f.hp > 0) {
      this.sound(270);
      return;
    }
    this.foes.splice(i, 1);
    this.kills++;
    this.chain = Math.min(tune.maxChain, this.combo > 0 ? this.chain + 1 : 1);
    this.combo = tune.combo;
    this.hit(
      this.boss
        ? 500 +
            100 * this.zone +
            Math.max(0, 240 - Math.floor(this.elapsed * 10))
        : 25 + 5 * (this.chain - 1),
      x,
      y,
      this.boss ? "#ffd363" : "#80ffed",
    );
    if (!this.boss && this.kills % 6 === 3) {
      const kind =
        powers[
          (Math.floor(this.kills / 6) + (this.seed >>> 0)) % powers.length
        ];
      this.drops.push({ x, y, kind });
    }
    if (this.foes.length === 0) {
      this.cleared = tune.intermission;
      this.shots = [];
      this.incoming = [];
      this.warning = 0;
      this.drops = [];
      if (this.boss && this.life < tune.life) {
        this.life++;
        this.announce(
          this.t("Guardian down · +1 life", "Jefe vencido · +1 vida"),
        );
      }
      this.sound(930);
    }
  }
  private collect(d: Drop) {
    this.announce(
      d.kind === "shield"
        ? this.t("Shield online", "Escudo activo")
        : d.kind === "pulse"
          ? this.t("Sparks cleared · Burst ready", "Zona limpia · Ráfaga lista")
          : this.t("Triple fire · 6 s", "Disparo triple · 6 s"),
    );
    if (d.kind === "shield") this.shield = true;
    else if (d.kind === "split") this.split = 6;
    else {
      this.shots = this.shots.filter((s) => s.vy < 0);
      this.charge = 0;
      this.incoming = [];
      this.warning = 0;
      this.next = 1.2;
    }
    this.hit(40, this.x, tune.playerY, "#ffdc73");
    this.sound(680);
  }
  step(dt: number, h: number) {
    if (this.over || !this.active || this.locked) return;
    this.feedbackTime = Math.max(0, this.feedbackTime - dt);
    if (h) this.target = this.x + h * dt * tune.travel;
    const dx = clamp(this.target - this.x, -dt * 440, dt * 440);
    this.x = clamp(this.x + dx, 16, 344);
    this.tilt += (clamp(dx / 5, -1, 1) - this.tilt) * 0.25;
    this.safe = Math.max(0, this.safe - dt);
    if (this.cleared > 0) {
      this.cleared -= dt;
      if (this.cleared <= 0) {
        if (this.rush && this.wave === sectors.length) this.end(true);
        else this.begin(this.wave + 1, this.rush);
      }
      return;
    }
    this.elapsed += dt;
    this.combo = Math.max(0, this.combo - dt);
    if (!this.combo) this.chain = 0;
    this.charge = Math.max(0, this.charge - dt);
    this.split = Math.max(0, this.split - dt);
    for (const f of this.foes)
      if (f.flash > 0) f.flash = Math.max(0, f.flash - dt);
    if (!this.boss) {
      this.shift +=
        dt *
        this.dir *
        (20 + this.difficulty * 1.9 + (this.total - this.foes.length) * 0.68);
      if (Math.abs(this.shift) >= 24) {
        this.shift = 24 * this.dir;
        this.dir *= -1;
        this.drop += 6;
        if (this.foes.some((f) => f.y + this.drop >= tune.breach)) {
          this.breaches++;
          this.hurt(true);
          this.drop = Math.max(0, this.drop - 90);
          if (this.over) return;
        }
      }
    }
    this.cool -= dt;
    if (this.cool <= 0) {
      this.cool = this.firing ? tune.rapid : tune.fire;
      this.shots.push({ x: this.x, y: tune.playerY - 16, vx: 0, vy: -406 });
      if (this.split)
        for (const side of [-1, 1])
          this.shots.push({
            x: this.x + side * 10,
            y: tune.playerY - 8,
            vx: side * 54,
            vy: -406,
          });
    }
    this.next -= dt;
    if (this.next <= 0) this.telegraph();
    if (
      this.warning > 0 &&
      (this.warning = Math.max(0, this.warning - dt)) === 0
    ) {
      this.shots.push(...this.incoming);
      this.incoming = [];
      this.sound(165);
    }
    for (let i = this.drops.length - 1; i >= 0; i--) {
      const d = this.drops[i];
      d.y += dt * 96;
      const caught =
        Math.abs(d.y - tune.playerY) < 18 && Math.abs(d.x - this.x) < 24;
      if (caught) this.collect(d);
      if (caught || d.y > H) this.drops.splice(i, 1);
    }
    for (let i = this.shots.length - 1; i >= 0; i--) {
      const b = this.shots[i];
      b.x += dt * b.vx;
      b.y += dt * b.vy;
      if (b.y < 0 || b.y > H || b.x < 0 || b.x > W) {
        this.shots.splice(i, 1);
        continue;
      }
      if (b.vy > 0) {
        if (Math.abs(b.y - tune.playerY) < 12 && Math.abs(b.x - this.x) < 12) {
          this.shots.splice(i, 1);
          this.hurt();
          if (this.over) return;
        }
        continue;
      }
      for (let j = this.foes.length - 1; j >= 0; j--) {
        const f = this.foes[j],
          { x, y } = this.pos(f);
        if (
          Math.abs(x - b.x) < (this.boss ? 46 : 16) &&
          Math.abs(y - b.y) < (this.boss ? 24 : 11)
        ) {
          this.shots.splice(i, 1);
          this.strike(j, x, y);
          if (this.cleared) return;
          break;
        }
      }
    }
  }
  paint(c: Pen) {
    draw(c, this);
  }
  snapshot() {
    return {
      x: this.x,
      life: this.life,
      wave: this.wave,
      foes: this.foes.length,
      charge: this.charge,
      chain: this.chain,
      rush: this.rush,
      shield: this.shield,
      split: this.split,
      menu: this.locked,
      boss: this.boss,
      cleared: this.cleared,
      shots: this.shots.length,
    };
  }
}
