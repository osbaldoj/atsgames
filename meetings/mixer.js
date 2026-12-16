// Send only the selected mic and the effects bus to a known virtual output.
// Never monitor the microphone. No microphone requests on load or on ordinary playback.
const virtual =
  /BlackHole|VB-Audio|CABLE (Input|Output)|Virtual|Teams Audio|Loopback|Stereo Mix|What U Hear/i;
const routes = [
  { match: /BlackHole\s*2ch\b/i, receive: "BlackHole 2ch" },
  { match: /\bCABLE Input\b/i, receive: "CABLE Output" },
];
const routeFor = (device) => routes.find((r) => r.match.test(device.label));
function release(stream) {
  stream?.getTracks().forEach((t) => t.stop());
}
function available(devices) {
  const explicit = devices.filter(
    (d) =>
      d.deviceId &&
      !["default", "communications"].includes(d.deviceId) &&
      d.label,
  );
  return {
    inputs: explicit.filter(
      (d) => d.kind === "audioinput" && !virtual.test(d.label),
    ),
    outputs: explicit.filter((d) => d.kind === "audiooutput" && routeFor(d)),
    unsafe: devices.some(
      (d) =>
        d.kind === "audiooutput" &&
        d.deviceId === "default" &&
        virtual.test(d.label),
    ),
  };
}
export function installMixer({ get, ready }) {
  const media = navigator.mediaDevices,
    detect = get("detect"),
    start = get("connect");
  const input = get("input"),
    output = get("output"),
    level = get("level"),
    panel = get("audio");
  const say = (text) => {
    get("audioNote").textContent = text;
  };
  let current = null;
  function disconnect(reason) {
    const mix = current;
    if (!mix) return;
    current = null;
    clearInterval(mix.timer);
    if (mix.bridge) mix.bus.disconnect(mix.bridge);
    release(mix.mic);
    release(mix.bridge?.stream);
    if (mix.ctx) mix.ctx.close().catch(() => {});
    get("live").hidden = true;
    input.disabled = output.disabled = detect.disabled = false;
    start.disabled = true;
    say(reason);
    if (!panel.open && reason.startsWith("Device")) panel.showModal();
  }
  function watch(mix, source) {
    const node = mix.ctx.createAnalyser();
    node.fftSize = 1024;
    const buffer = new Float32Array(node.fftSize);
    source.connect(node);
    mix.timer = setInterval(() => {
      node.getFloatTimeDomainData(buffer);
      let peak = 0;
      for (const sample of buffer) peak = Math.max(peak, Math.abs(sample));
      level.value = Math.max(0, 1 + Math.log10(peak) / 3);
    }, 90);
  }
  const fail =
    "Device changed. Switch Teams back to your normal microphone and detect devices again.";
  const explain = (e) =>
    e.name === "NotAllowedError"
      ? "Allow microphone access in your browser and system settings, then try again."
      : e.message;
  function fill(select, list) {
    select.replaceChildren(...list.map((d) => new Option(d.label, d.deviceId)));
    if (!list.length) select.add(new Option("None found", ""));
  }
  detect.onclick = async () => {
    if (!media?.getUserMedia || !window.AudioContext?.prototype.setSinkId) {
      say(
        "Use desktop Edge or Chrome for Pro mix. Sound sharing still works without it.",
      );
      return;
    }
    start.disabled = detect.disabled = true;
    say("Checking devices…");
    let stream;
    try {
      stream = await media.getUserMedia({ audio: true });
      const { inputs, outputs, unsafe } = available(
        await media.enumerateDevices(),
      );
      fill(input, inputs);
      fill(output, outputs);
      const track = stream.getAudioTracks()[0];
      const mic = inputs.find((d) => d.groupId === track.getSettings().groupId);
      if (mic) input.value = mic.deviceId;
      get("devices").hidden = false;
      if (unsafe)
        throw Error("Set your system audio output to headphones first.");
      if (!inputs.length)
        throw Error("Connect a physical microphone and try again.");
      if (!outputs.length)
        throw Error(
          "No supported virtual cable found. Install the driver, restart your browser and try again.",
        );
      say(
        "Check both devices and start the mix. Your microphone stays live until you end the mix or close this tab.",
      );
      start.disabled = false;
    } catch (e) {
      say(explain(e));
    } finally {
      release(stream);
      detect.disabled = false;
    }
  };
  start.onclick = async () => {
    if (current || !panel.open) return;
    const mix = (current = { input: input.value, output: output.value });
    start.disabled = detect.disabled = input.disabled = output.disabled = true;
    say("Connecting…");
    try {
      const { context, bus } = ready();
      mix.bus = bus;
      const mic = await media.getUserMedia({
        audio: {
          deviceId: { exact: mix.input },
          echoCancellation: false,
          noiseSuppression: false,
          autoGainControl: false,
        },
      });
      if (current !== mix) {
        release(mic);
        return;
      }
      mix.mic = mic;
      const track = mic.getAudioTracks()[0];
      const { outputs, unsafe } = available(await media.enumerateDevices());
      const cable = outputs.find((d) => d.deviceId === mix.output);
      if (current !== mix) return;
      if (
        unsafe ||
        !cable ||
        track.readyState !== "live" ||
        virtual.test(track.label)
      )
        throw Error(fail);
      mix.ctx = new AudioContext({ latencyHint: "interactive" });
      await mix.ctx.setSinkId(mix.output);
      await mix.ctx.resume();
      if (current !== mix) return;
      if (mix.ctx.sinkId !== mix.output) throw Error(fail);
      const stop = () => {
        if (current === mix) disconnect(fail);
      };
      track.onended = stop;
      mix.ctx.onsinkchange = () => {
        if (mix.ctx.sinkId !== mix.output) stop();
      };
      mix.bridge = context.createMediaStreamDestination();
      bus.connect(mix.bridge);
      const limiter = mix.ctx.createDynamicsCompressor();
      limiter.threshold.value = -5;
      limiter.knee.value = 4;
      limiter.ratio.value = 15;
      limiter.attack.value = 0.002;
      limiter.release.value = 0.12;
      mix.sources = [mic, mix.bridge.stream].map((s) =>
        mix.ctx.createMediaStreamSource(s),
      );
      for (const source of mix.sources) source.connect(limiter);
      limiter.connect(mix.ctx.destination);
      watch(mix, limiter);
      const title =
        "Mic + effects live · Teams microphone → " + routeFor(cable).receive;
      get("live").hidden = false;
      get("route").textContent = title;
      say(title);
      panel.close();
    } catch (e) {
      if (current === mix) disconnect(explain(e));
    }
  };
  panel.addEventListener("close", () => {
    if (current && !current.bridge) disconnect("Connection cancelled.");
  });
  get("disconnect").onclick = () => {
    disconnect("Mix off. Detect devices to start again.");
    panel.showModal();
    say("Mix off. Switch your meeting microphone back to your headset.");
  };
  media?.addEventListener("devicechange", async () => {
    const mix = current;
    if (!mix?.bridge) return;
    const { inputs, outputs, unsafe } = available(
      await media.enumerateDevices().catch(() => []),
    );
    if (
      mix === current &&
      (unsafe ||
        !inputs.some((d) => d.deviceId === mix.input) ||
        !outputs.some((d) => d.deviceId === mix.output))
    )
      disconnect(fail);
  });
  window.addEventListener("pagehide", () => disconnect("Mix off."));
}
