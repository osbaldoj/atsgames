// Read the visible board. The cards and puzzle layout change with the seed.
export async function sample(page, id, actions) {
  const seq = actions[id].slice();
  if (id === "backgammon") {
    const first = page.locator(".gammon .origin").first();
    const start = Number(await first.getAttribute("data-move"));
    await first.click();
    const next = Number(
      await page.locator(".gammon .target").first().getAttribute("data-move"),
    );
    await page.locator('[data-move="' + start + '"]').click();
    return [start, next];
  }
  if (id === "yukon") {
    const play = await page.evaluate(() => {
      const up = [
        ...document.querySelectorAll(".column .paper:not(.back)"),
      ].map((el) => ({
        i: Number(el.dataset.move),
        v:
          "A23456789TJQK".indexOf(
            el.querySelector("b").textContent.replace("10", "T")[0],
          ) + 1,
        red: el.classList.contains("red"),
        top: !el.nextElementSibling,
        suit: "♠♥♣♦".indexOf(el.querySelector("em").textContent),
      }));
      for (const a of up) {
        if (a.top && a.v === 1) return [a.i, 2100 + a.suit];
        for (const b of up)
          if (
            b.top &&
            a.red !== b.red &&
            a.v + 1 === b.v &&
            Math.floor(a.i / 100) !== Math.floor(b.i / 100)
          )
            return [a.i, b.i];
      }
      return [];
    });
    if (!play.length) {
      await page.click("#pause");
      await page.click("#restart");
      await page.waitForSelector(".tabletop");
      throw Error("No opening on this deal");
    }
    return play;
  }
  if (id === "number-grid") {
    return page.evaluate(() => {
      const b = Array.from(document.querySelectorAll(".digits button"), (el) =>
        Number(el.textContent),
      );
      const pos = b.indexOf(0);
      const n = Array.from({ length: 9 }, (_, i) => i + 1).find(
        (n) =>
          !b.some(
            (v, j) =>
              v === n &&
              (j % 9 === pos % 9 ||
                Math.floor(j / 9) === Math.floor(pos / 9) ||
                (Math.floor(j / 27) === Math.floor(pos / 27) &&
                  Math.floor((j % 9) / 3) === Math.floor((pos % 9) / 3))),
          ),
      );
      return [pos, n + 81];
    });
  }
  return seq;
}
