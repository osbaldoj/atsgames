import type { Rankings } from "./rankings";
import type { Strings } from "./language";

type Action = [string, () => void, string?];
export type PairStep =
  | "open"
  | "join"
  | "review"
  | "confirm"
  | "finish"
  | "cancel";
export type PairResponse = {
  linked?: boolean;
  code?: string;
  match?: string;
  name?: string;
  best?: number;
  wait?: boolean;
};
type Panel = (
  message: string,
  actions: Action[],
  waiting: boolean,
) => HTMLElement;

// No pairing credentials are stored in the game save, query string or card.
export function linkDevices(
  ranks: Rankings,
  web: boolean,
  l: Strings,
  panel: Panel,
  active: () => boolean,
  back: () => void,
  done: () => void,
) {
  let code = "",
    match = "";
  const cancel = () => {
    if (!web && code) void ranks.pair("cancel", code).catch(() => {});
    back();
  };
  const show = (message: string, label: string, action: () => void) => {
    return panel(
      message,
      [
        [label, action, "green pairContinue"],
        [l.back, cancel],
      ],
      false,
    );
  };
  const field = (area: HTMLElement, value: string) => {
    const el = document.createElement("bdi");
    el.className = "pairValue";
    el.dir = "ltr";
    el.textContent = value;
    area.prepend(el);
  };
  const displayCode = () => {
    const area = show(l.phoneCode, l.checkLink, () => void step("review"));
    field(area, code.match(/.{4}/g)!.join(" "));
  };
  const waiting = () => {
    const area = show(l.webCheck, l.finishLink, () => void step("finish"));
    field(area, match);
  };
  const step = async (op: PairStep) => {
    panel("…", [], true);
    try {
      const result = await ranks.pair(op, code, match);
      if (!active()) return;
      if (result.linked) return done();
      if (result.wait) {
        if (web) waiting();
        else displayCode();
        return;
      }
      if (op === "open" && result.code) {
        code = result.code;
        displayCode();
        return;
      }
      if (!result.match) throw Error("Unconfirmed");
      match = result.match;
      if (web) waiting();
      else {
        const area = show(
          result.name + " · " + result.best + "\n" + l.phoneCheck,
          l.mergeProfiles,
          () => void step("confirm"),
        );
        field(area, match);
      }
    } catch {
      if (active())
        show(l.linkFailed, l.retry, () => {
          if (op === "join") start();
          else void step(op);
        });
    }
  };
  const start = () => {
    if (!web) {
      show(l.linkInfo, l.getCode, () => void step("open"));
      return;
    }
    const input = document.createElement("input");
    const area = show(l.linkInfo + "\n" + l.webCode, l.checkLink, () => {
      code = input.value.toUpperCase().replace(/[\s-]/g, "");
      if (!/^[A-HJ-NP-Z2-9]{12}$/.test(code)) {
        input.focus();
        return;
      }
      void step("join");
    });
    input.type = "text";
    input.dir = "ltr";
    input.autocomplete = "off";
    input.spellcheck = false;
    input.autocapitalize = "characters";
    input.maxLength = 16;
    input.className = "pairValue";
    input.placeholder = "XXXX XXXX XXXX";
    input.setAttribute("aria-label", l.webCode);
    for (const key of ["keydown", "keyup"])
      input.addEventListener(key, (e) => e.stopPropagation());
    area.prepend(input);
    input.focus();
  };
  start();
}
