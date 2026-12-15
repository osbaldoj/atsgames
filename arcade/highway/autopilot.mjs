export async function autopilot(page) {
  await page.evaluate(() => {
    const drive = () => {
      const snap = window.atsSnapshot?.();
      if (!snap || !snap.armor) return;
      if (document.querySelector("#shop")?.hidden === false) {
        setTimeout(drive, 192);
        return;
      }
      const { actors, distance, alert, speed, lane, copLane } = snap;
      const dangerous = actors.filter(
        (a) =>
          !a.hit &&
          a.kind !== "coin" &&
          a.gap >= -4 &&
          a.gap < (speed - a.speed) * 1.07,
      );
      const police = actors.some(
        (a) => a.kind === "cop" && !a.hit && !a.passed,
      );
      const safe = [0, -1, 1].filter(
        (l) =>
          !((alert || police) && l === copLane) &&
          !dangerous.some((a) => a.lane === l),
      );
      if (!safe.includes(lane) && safe.length) {
        const code = safe[0] > lane ? "ArrowRight" : "ArrowLeft";
        window.dispatchEvent(new KeyboardEvent("keydown", { code }));
        window.dispatchEvent(new KeyboardEvent("keyup", { code }));
      }
      setTimeout(drive, 192);
    };
    drive();
  });
}
