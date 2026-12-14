// Unity stores a versioned choice, never arbitrary text. Keep published lists
// append-only. For wording changes, preserve the old decoder and bump the version.
const pairs = (first, second, separator = " ") => ({
  first: first.split(" "),
  second: second.split(" "),
  separator,
});
const v1 = {
  en: pairs(
    "Sunny Velvet Cosmic Lucky Sparkling Merry Misty Golden Daring Dreamy Dancing Jolly Frosty Breezy Silky Twinkling",
    "Peach Plum Cherry Berry Pear Apple Mango Melon Kiwi Lemon Fig Apricot Coconut Papaya Lime Pineapple",
  ),
  // Feminine singular fruits keep agreement across the full product.
  es: pairs(
    "Fresa Sandía Ciruela Uva Cereza Pera Manzana Piña Lima Mandarina Granada Naranja Frambuesa Mora Guinda Papaya",
    "Lunar Dorada Valiente Risueña Veloz Traviesa Feliz Saltarina Radiante Mágica Estelar Curiosa Tropical Alegre Brillante Soñadora",
  ),
  zh: pairs(
    "星光 月光 彩虹 闪闪 甜心 糯糯 元气 阳光 晨露 蜜糖 跳跳 云朵 泡泡 幸运 软萌 微笑",
    "草莓 柠檬 西瓜 蜜桃 樱桃 葡萄 芒果 苹果 橘子 蓝莓 菠萝 荔枝 山竹 青梅 杨桃 甜瓜",
    "",
  ),
  // Indeclinable Hindi descriptors work with both grammatical genders.
  hi: pairs(
    "चंचल नटखट अनमोल चमकदार जादुई मस्त खुश शाही रंगीन दिलचस्प सुगंधित शानदार बहादुर बेमिसाल खुशमिज़ाज लाजवाब",
    "आम अनार अमरूद नारंगी अंगूर लीची सेब जामुन नींबू पपीता केला चीकू नाशपाती तरबूज़ अंजीर खरबूजा",
  ),
  ar: pairs(
    "تفاحة فراولة برتقالة رمانة بطيخة خوخة جوافة كمثرى ليمونة مشمشة تمرة كرزة عنبة موزة تينة برقوقة",
    "ذهبية مرحة لامعة شجاعة سريعة مبتسمة حالمة سعيدة سحرية متألقة رشيقة مضيئة لطيفة نجميّة بهيجة مغامرة",
  ),
  fr: pairs(
    "Fraise Pomme Poire Cerise Framboise Pêche Prune Myrtille Mangue Pastèque Orange Mandarine Figue Banane Groseille Mûre",
    "dorée joyeuse céleste pétillante rêveuse étoilée royale malicieuse magique intrépide givrée radieuse sucrée sauvage dansante câline",
  ),
  bn: pairs(
    "মিষ্টি সোনালি মজার রঙিন চঞ্চল দুষ্টু হাসিখুশি ঝলমলে জাদুর রসালো টুকটুকে চমৎকার দুরন্ত সাহসী মেঘলা আদুরে",
    "আম লিচু কাঁঠাল জাম পেয়ারা কমলা আনারস তরমুজ কলা আঙুর পেঁপে লেবু আপেল ডালিম কুল নারকেল",
  ),
  pt: pairs(
    "Maçã Pera Manga Cereja Melancia Uva Ameixa Laranja Pitanga Tangerina Goiaba Framboesa Banana Amora Carambola Acerola",
    "Dourada Alegre Saltitante Estelar Sapeca Encantada Veloz Sorridente Radiante Valente Sonhadora Brilhante Travessa Mágica Lunar Dançante",
  ),
};
const editions = { F1: v1 };
const current = "F1";

export function readAlias(key) {
  if (typeof key !== "string") return null;
  const parts = /^(F[0-9]+)_([a-z]{2})_(0|[1-9][0-9]?)_(0|[1-9][0-9]?)$/.exec(
    key,
  );
  if (!parts) return null;
  const [, version, language, a, b] = parts;
  const pool = editions[version]?.[language];
  if (!pool?.first[a] || !pool.second[b]) return null;
  return {
    key,
    language,
    name: pool.first[a] + pool.separator + pool.second[b],
  };
}

export function suggestions(language) {
  const pool = editions[current][language];
  if (!pool) throw new Error("Missing alias catalog");
  return pool.first.flatMap((_, a) =>
    pool.second.map((_, b) => readAlias([current, language, a, b].join("_"))),
  );
}

// Draw without replacement while a picker is open. Exclude the current alias
// across refills and never repeat the last preview at the cycle boundary.
export function picker(language, previous, random = Math.random) {
  const all = suggestions(language).filter((item) => item.key !== previous);
  let bag = [],
    last;
  return () => {
    if (!bag.length) bag = all.filter((item) => item !== last);
    const index = Math.floor(random() * bag.length);
    last = bag.splice(index, 1)[0];
    return last;
  };
}
