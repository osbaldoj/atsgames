// Local preference only. Never include this value in reports or referral URLs.
const key = "ats.arcade.internal.v1";
export function testing() {
  try {
    return localStorage.getItem(key) === "1";
  } catch {
    return false;
  }
}
export function testingControl(
  root: HTMLElement,
  t: (en: string, es: string) => string,
) {
  const details = document.createElement("details");
  const summary = document.createElement("summary");
  const label = document.createElement("label");
  const input = document.createElement("input");
  input.type = "checkbox";
  input.id = "internal-testing";
  input.checked = testing();
  summary.textContent = t("Developer mode", "Modo desarrollador");
  label.append(
    input,
    t(
      "Exclude this browser from game reports and public votes",
      "Excluir este navegador de estadísticas de juego y votos públicos",
    ),
  );
  input.onchange = () => {
    try {
      if (input.checked) localStorage.setItem(key, "1");
      else localStorage.removeItem(key);
    } catch {
      input.checked = testing();
      return;
    }
    location.reload();
  };
  details.append(summary, label);
  root.append(details);
}
