export function installTimer({ get, ready, play }) {
  const input = get("minutes"),
    start = get("start"),
    time = get("time"),
    presets = document.querySelector(".presets");
  let duration = Number(input.value) * 60000,
    left = duration,
    end = 0,
    task;
  function render() {
    const seconds = Math.ceil(left / 1000);
    const parts = [Math.floor(seconds / 60), seconds % 60].map((v) =>
      String(v).padStart(2, "0"),
    );
    time.textContent = parts.join(":");
    get("remaining").textContent =
      left === duration && !end ? "" : time.textContent;
    time.classList.toggle("urgent", seconds <= 10);
    start.textContent = end
      ? "Pause"
      : !left
        ? "Restart"
        : left === duration
          ? "Start"
          : "Resume";
    input.disabled = !!end;
    for (const b of presets.children) b.disabled = !!end;
  }
  function reset() {
    clearInterval(task);
    end = 0;
    input.value = Math.max(
      +input.min,
      Math.min(+input.max, Math.round(+input.value || 5)),
    );
    left = duration = +input.value * 60000;
    render();
  }
  function tick() {
    left = Math.max(0, end - Date.now());
    if (!left) {
      clearInterval(task);
      end = 0;
      if (get("alarm").checked) play("clock");
    }
    render();
  }
  for (const n of [1, 3, 5, 10, 15]) {
    const b = document.createElement("button");
    b.textContent = n + " min";
    b.onclick = () => {
      input.value = n;
      input.dispatchEvent(new Event("change"));
    };
    presets.append(b);
  }
  input.onchange = reset;
  get("reset").onclick = reset;
  start.onclick = () => {
    if (end) {
      tick();
      clearInterval(task);
      end = 0;
    } else {
      ready();
      if (!left) left = duration;
      end = Date.now() + left;
      task = setInterval(tick, 200);
    }
    render();
  };
  render();
}
