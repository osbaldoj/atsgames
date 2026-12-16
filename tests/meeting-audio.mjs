// Exercise browser audio nodes with synthetic hardware, never a real microphone or a call.
import { chromium } from "playwright";
import assert from "node:assert/strict";
const origin = process.env.BASE || "http://127.0.0.1:8792";
const browser = await chromium.launch(
  process.env.CHANNEL ? { channel: process.env.CHANNEL } : {},
);
try {
  for (const [cable, expected] of [
    ["BlackHole 2ch (Virtual)", "BlackHole 2ch"],
    ["CABLE Input (VB-Audio Virtual Cable)", "CABLE Output"],
    ["Headphones", null],
  ]) {
    const page = await browser.newPage();
    page.setDefaultTimeout(4000);
    await page.addInitScript((label) => {
      const devices = navigator.mediaDevices;
      const microphone = {
        kind: "audioinput",
        label: "Test mic",
        deviceId: "mic",
        groupId: "usb",
      };
      const list = [
        microphone,
        { kind: "audioinput", label: "CABLE Output", deviceId: "feedback" },
        { kind: "audiooutput", label, deviceId: "test-sink" },
      ];
      window.streams = [];
      devices.enumerateDevices = async () => list;
      devices.getUserMedia = async () => {
        const ctx = new AudioContext(),
          mic = ctx.createMediaStreamDestination();
        const gain = ctx.createGain(),
          tone = ctx.createOscillator();
        gain.gain.value = 0.05;
        tone.connect(gain).connect(mic);
        tone.start();
        window.streams.push(mic.stream);
        return mic.stream;
      };
      AudioContext.prototype.setSinkId = async function (deviceId) {
        Object.defineProperty(this, "sinkId", { value: deviceId });
        window.sentTo = deviceId;
      };
    }, cable);
    await page.goto(origin + "/meetings", { waitUntil: "networkidle" });
    await page.click("#setup");
    assert.equal(await page.evaluate(() => window.streams.length), 0);
    await page.click("#detect");
    await page.waitForSelector("#devices");
    assert.equal(await page.locator("#input option").count(), 1);
    assert.equal(await page.evaluate(() => window.streams[0].active), false);
    if (!expected) {
      assert(await page.isDisabled("#connect"));
    } else {
      await page.click("#connect");
      await page.waitForSelector("#live");
      assert((await page.innerText("#route")).includes(expected));
      assert.equal(await page.evaluate(() => window.sentTo), "test-sink");
      await page.waitForFunction(
        () => document.getElementById("level").value > 0,
      );
      await page.click("#disconnect");
      assert(await page.evaluate(() => window.streams.every((s) => !s.active)));
    }
    console.log("PASS simulated", cable);
    await page.close();
  }
} finally {
  await browser.close();
}
