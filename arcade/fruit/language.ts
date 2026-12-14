import en from "./locales/en";
import es from "./locales/es";
import zh from "./locales/zh";
import hi from "./locales/hi";
import ar from "./locales/ar";
import fr from "./locales/fr";
import bn from "./locales/bn";
import pt from "./locales/pt";

export const catalog = { en, es, zh, hi, ar, fr, bn, pt } satisfies Record<
  string,
  typeof en
>;
type Code = keyof typeof catalog;
export type Preference = Code | "auto";
export const codes = Object.keys(catalog) as Code[];
export function preference(id: unknown): Preference {
  return codes.includes(id as Code) ? (id as Code) : "auto";
}
export function resolveLanguage(choice: Preference, device: string): Code {
  const requested =
    choice === "auto"
      ? preference(device.toLowerCase().split(/[-_]/)[0])
      : choice;
  return requested === "auto" ? "en" : requested;
}
export function format(text: string, values: Record<string, string | number>) {
  return text.replace(/\{(\w+)\}/g, (_, key) => String(values[key]));
}
export function count(text: string, n: number) {
  return text.replace("{n}", String(n));
}
export type Strings = typeof en;

export function languageControl(
  choice: Preference,
  strings: Strings,
  change: (value: Preference) => void,
) {
  const label = document.createElement("label");
  label.className = "language";
  label.textContent = "🌐 " + strings.language;
  const select = document.createElement("select");
  select.id = "language";
  select.ariaLabel = strings.language;
  select.add(new Option(strings.auto, "auto"));
  for (const code of codes) {
    const option = new Option(catalog[code].native, code);
    option.lang = code;
    option.dir = "auto";
    select.add(option);
  }
  select.value = choice;
  select.onchange = () => change(preference(select.value));
  label.append(select);
  return label;
}
