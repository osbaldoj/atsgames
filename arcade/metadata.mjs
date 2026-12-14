// Shared by the static generator, the client router and the language worker.
export const siteName = "ATS Games";
export const homeCover = "ats-games.jpg";

export function homeMetadata(count, index) {
  const heading = index
    ? count + " juegos gratis en tu navegador"
    : count + " Free Browser Games";
  const description = index
    ? "Juega sin instalar nada ni crear una cuenta. Prueba los retos diarios, juega con alguien en el mismo dispositivo o deja que el dado elija por ti."
    : "Play instantly without a download or an account. Try a daily challenge, play with a friend on one device or roll the dice to pick a game.";
  return { title: siteName + " | " + heading, description };
}

export function gameTitle(name, index) {
  return (
    (index
      ? "Juega a " + name + " gratis"
      : "Play " + name + " Online for Free") +
    " | " +
    siteName
  );
}

export function collectionTitle(collection, index) {
  return (collection.searchNames ?? collection.names)[index] + " | " + siteName;
}
