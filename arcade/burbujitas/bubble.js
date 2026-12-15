const faces = [
  '<path d="M90 114Q100 128 110 114" fill="none" stroke="#362757" stroke-width="4.7" stroke-linecap="round"/>',
  '<path d="M87 113Q100 117 113 113C111 136 89 136 87 113" fill="#492549"/><path d="M92 124Q100 117 108 124Q100 133 92 124" fill="#ff8190"/>',
  '<ellipse cx="100" cy="117" rx="6.5" ry="7.5" fill="#412953"/>',
];
function eye(x, y, closed) {
  return closed
    ? '<path d="M' +
        (x - 9) +
        " " +
        y +
        'q9 -16 18 0" stroke="#342847" fill="none" stroke-width="5.5" stroke-linecap="round"/>'
    : '<ellipse cx="' +
        x +
        '" cy="' +
        y +
        '" rx="8.5" ry="11" fill="#382650"/><circle cx="' +
        (x - 2.3) +
        '" cy="' +
        (y - 4) +
        '" r="3.2" fill="white"/><circle cx="' +
        (x + 3) +
        '" cy="' +
        (y + 4) +
        '" r="1.5" fill="#a6e7ff"/>';
}
export function bubble(id, p, mood) {
  const key = "pearl" + id,
    url = (name) => "url(#" + key + name + ")";
  const stop = (x, c, a = 1) =>
    '<stop offset="' +
    x +
    '" stop-color="' +
    c +
    '" stop-opacity="' +
    a +
    '"/>';
  return `<svg viewBox="0 0 200 200" aria-hidden="true">
 <defs>
 <radialGradient id="${key}sphere" cx="45%" cy="37%" r="62%">
 ${stop(0, p.light, 0.86) + stop(0.54, p.base, 0.91) + stop(0.78, p.rim, 0.95) + stop(0.91, p.base) + stop(1, p.shine)}
 </radialGradient>
 <linearGradient id="${key}surface" x2=".2" y2="1">${stop(0, "#fff", 0.88) + stop(0.65, p.light, 0.24) + stop(1, p.light, 0)}</linearGradient>
 <linearGradient id="${key}line" x1=".25" x2=".72" y2="1">${stop(0, "#fff") + stop(0.42, p.light) + stop(0.8, "#fff") + stop(1, "#a6fff9")}</linearGradient>
 <radialGradient id="${key}shine">${stop(0, "#ffffff", 0.92) + stop(0.45, p.shine, 0.72) + stop(1, p.shine, 0)}</radialGradient>
 <radialGradient id="${key}cheek">${stop(0, "#ff6475", 0.77) + stop(0.5, "#ff6e82", 0.6) + stop(1, "#ff6b88", 0)}</radialGradient>
 </defs>
 <circle cx="100" cy="106" r="97" fill="#064387" opacity=".13"/>
 <circle cx="100" cy="100" r="98" fill="${url("sphere")}" stroke="${url("line")}" stroke-width="3.5"/>
 <circle cx="100" cy="100" r="93" fill="none" stroke="#ffffff" opacity=".34" stroke-width="2"/>
 <ellipse cx="94" cy="58" rx="71" ry="49" transform="rotate(-11 94 58)" fill="${url("surface")}"/>
 <ellipse cx="116" cy="166" rx="65" ry="24" transform="rotate(-9 116 166)" fill="${url("shine")}"/>
 <g fill="none" stroke-linecap="round" stroke="white">
 <path d="M31 55A82 82 0 0 1 72 23" stroke-width="12" opacity=".94"/>
 <path d="M15 90A85 85 0 0 0 19 127" stroke-width="5" opacity=".65"/>
 <path d="M151 168A85 85 0 0 0 181 124" stroke-width="7" opacity=".68"/>
 <path d="M146 25Q176 43 184 72" stroke-width="3.8" opacity=".56"/>
 </g>
 <g fill="white"><ellipse cx="91" cy="17" rx="7.3" ry="4.6" transform="rotate(-9 91 17)"/><circle cx="24" cy="72" r="4.8"/><circle cx="137" cy="175" r="3.7"/><circle cx="159" cy="55" r="3.2"/></g>
 <g fill="${url("cheek")}"><ellipse cx="57" cy="118" rx="19" ry="11"/><ellipse cx="143" cy="118" rx="19" ry="11"/></g>
 <g class="eyes">${eye(71, 102, mood === 3) + eye(129, 102, mood === 3)}</g>
 ${faces[mood === 3 ? 1 : mood]}
 </svg>`;
}
// Effects live outside the hit targets. Each burst owns one short animation.
export function burst(layer, x, y, r, ink, still) {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", "-100 -100 200 200");
  svg.style.cssText =
    "left:" +
    (x - r) +
    "px;top:" +
    (y - r) +
    "px;width:" +
    2 * r +
    "px;height:" +
    2 * r +
    "px";
  const shimmer = ink ? ink.light : "#ffffff";
  let shapes =
    '<circle r="78" fill="none" stroke="' +
    shimmer +
    '" stroke-width="5"/><circle r="61" fill="none" stroke="white" opacity=".6" stroke-width="2"/>';
  if (ink)
    for (let j = 0; j < 12; j++) {
      const angle = j * 30 + 8,
        h = j % 2 ? 96 : 74;
      shapes +=
        '<g transform="rotate(' +
        angle +
        ") translate(0 -" +
        h +
        ')">' +
        (j % 3
          ? '<ellipse rx="6" ry="11" fill="' +
            ink.base +
            '" stroke="#fff" stroke-width="2.5"/><circle cy="-4" r="2.6" fill="#fff"/>'
          : '<path d="M0-17 Q2-2 14 0 Q2 2 0 17 Q-2 2-14 0 Q-2-2 0-17" fill="#fff7ac" stroke="white" stroke-width="2"/>') +
        "</g>";
    }
  svg.innerHTML = shapes;
  layer.append(svg);
  const anim = svg.animate(
    [
      { transform: "scale(" + (still ? 0.95 : 0.8) + ")", opacity: 1 },
      { transform: "scale(" + (still ? 1 : 1.48) + ")", opacity: 0 },
    ],
    {
      duration: still ? 200 : 490,
      easing: "cubic-bezier(.16,.6,.45,1)",
      fill: "forwards",
    },
  );
  anim.onfinish = () => svg.remove();
  if (layer.childElementCount > 14) layer.firstElementChild.remove();
}
