import type { Variant } from "./variants";
import type { GameContext } from "../kit/core";
import {
  chapterSize,
  lessons,
  total,
  utcDay,
  type Drill,
  type result,
} from "./drills";
import { levels, modes } from "./match";
import { rackFor } from "./session";
export const badgeKey = (index: number) => "poolShot" + index;
export function club(ctx: GameContext, names: string[]) {
  const { t, saved } = ctx;
  const label = (d: Drill) =>
    (d.day === undefined
      ? String(d.index + 1).padStart(2, "0")
      : t("Daily", "Diario")) +
    " · " +
    t(lessons[d.chapter][0], lessons[d.chapter][1]);
  const daily = () =>
    t("Daily shot", "Tiro diario") + (saved.poolDay === utcDay() ? " ✓" : "");
  const intro = [
    t("Pot the ball in the gold pocket.", "Emboca en la tronera dorada."),
    t("Cut the ball toward the gold pocket.", "Corta hacia la tronera dorada."),
    t(
      "Bank the ball off the marked rail.",
      "Usa la banda marcada para embocar.",
    ),
    t(
      "Pot it and draw white into the circle.",
      "Emboca y deja la blanca en el círculo.",
    ),
  ];
  const failures: Record<ReturnType<typeof result>, string> = {
    scratch: t("Scratch · use less power", "Entró la blanca · baja la fuerza"),
    contact: t("Aim at the ball first", "Apunta a la bola de color"),
    bank: t("Hit the rail before potting", "La bola debe tocar banda"),
    pocket: t("Use the gold pocket", "Busca la tronera dorada"),
    zone: t(
      "Strike low to draw white back",
      "Golpea abajo para que vuelva la blanca",
    ),
    miss: t("Watch the gold line", "Fíjate en la línea dorada"),
    win: t("Shot made!", "¡Tiro logrado!"),
  };
  const help = (d: Drill) =>
    [
      intro[d.chapter],
      t("Power", "Fuerza") + " " + Math.round(d.power * 100) + "%",
      d.top ? t("Full draw ↓", "Efecto abajo ↓") : "",
    ]
      .filter(Boolean)
      .join(" · ");
  function grid() {
    const medals = Array.from(
      { length: total },
      (_, i) => saved[badgeKey(i)] || 0,
    );
    return (
      '<div class="pb-score">' +
      t("Medals", "Medallas") +
      " · " +
      medals.filter(Boolean).length +
      " / " +
      total +
      " <span>★ " +
      medals.filter((x) => x === 2).length +
      " " +
      t("without hints", "sin pista") +
      "</span></div>" +
      lessons
        .map(
          ([en, es], i) =>
            '<section class="pb-group"><h3>' +
            t(en, es) +
            "</h3><div>" +
            Array.from({ length: chapterSize }, (_, j) => {
              const k = i * chapterSize + j,
                icon = ["", "✓", "★"][medals[k]] ?? "";
              return (
                '<button data-lesson="' +
                k +
                '" data-medal="' +
                medals[k] +
                '">' +
                (k + 1) +
                "<small>" +
                icon +
                "</small></button>"
              );
            }).join("") +
            "</div></section>",
        )
        .join("")
    );
  }
  function caption(mode: number, skill: number, variant: Variant) {
    const s = rackFor(modes[mode], skill, variant);
    return [
      names[mode],
      mode === 0 ? t(levels[skill].en, levels[skill].es) : "",
      s?.shots ? t("Shot ", "Tiro ") + (s.shots + 1) : "",
    ]
      .filter(Boolean)
      .join(" · ");
  }
  return { label, intro, failures, help, grid, daily, caption };
}
