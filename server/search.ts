import type { Restaurant, SearchMeta, SearchSuggestion } from "../shared/types";

export interface Searchable extends Restaurant {
  menuItems?: string[];
  occasions?: string[];
}

export interface SearchOutcome<T extends Searchable = Searchable> {
  results: T[];
  meta: SearchMeta;
}

const STOPWORDS = new Set([
  "le", "la", "les", "de", "des", "du", "un", "une", "au", "aux", "a", "et",
  "avec", "pour", "chez", "mon", "ma", "mes", "sur", "dans", "en", "the", "un",
  "une", "du", "de", "des", "d", "l", "y",
]);

const PHRASE_ALIASES: Array<[RegExp, string]> = [
  [/\bpas cher\b/g, "budget"],
  [/\bpetit budget\b/g, "budget"],
  [/\bbon marche\b/g, "budget"],
  [/\beconomique\b/g, "budget"],
  [/\bouvert maintenant\b/g, "ouvert"],
  [/\bpres de moi\b/g, "proche"],
  [/\bpres de chez moi\b/g, "proche"],
  [/\bavec vue\b/g, "vue"],
  [/\bpetit dejeuner\b/g, "brunch"],
  [/\bfast food\b/g, "fastfood"],
  [/\bstreet food\b/g, "streetfood"],
  [/\bcafe glace\b/g, "cafe"],
  [/\bvegetarien\b/g, "vegetarien"],
  [/\bvegan\b/g, "vegetarien"],
];

const SYNONYMS: Record<string, string[]> = {
  cafe: ["cafe", "coffee", "patisserie", "brunch", "croissant", "dessert", "gateau", "viennoiserie"],
  coffee: ["cafe", "coffee", "patisserie", "brunch", "croissant", "dessert"],
  patisserie: ["patisserie", "gateau", "dessert", "croissant", "brunch", "cafe", "boulangerie"],
  gateau: ["gateau", "dessert", "patisserie", "croissant", "tarte"],
  dessert: ["dessert", "gateau", "patisserie", "glace", "croissant"],
  brunch: ["brunch", "petit dejeuner", "cafe", "patisserie"],
  restaurant: ["restaurant", "manger", "repas", "cuisine", "sortie"],
  manger: ["manger", "restaurant", "repas", "cuisine", "faim"],
  faim: ["faim", "manger", "restaurant", "repas"],
  gasy: ["gasy", "malgache", "mada", "traditionnel", "ravitoto", "vary", "mofo", "tsakitsaky"],
  malgache: ["malgache", "gasy", "mada", "traditionnel", "ravitoto", "vary", "mofo", "tsakitsaky"],
  mada: ["mada", "malgache", "gasy", "antananarivo", "tana", "restaurant"],
  tana: ["tana", "antananarivo", "mada", "restaurant"],
  burger: ["burger", "hamburger", "fastfood", "snack", "frites", "sandwich"],
  pizza: ["pizza", "pizzeria", "italien", "fromage", "pepperoni"],
  sushi: ["sushi", "japonais", "maki", "sashimi", "riz", "poisson"],
  maki: ["maki", "sushi", "japonais", "patisserie"],
  grill: ["grill", "grillade", "zebu", "viande", "barbecue", "braise"],
  zebu: ["zebu", "grill", "grillade", "viande", "barbecue"],
  wok: ["wok", "asiatique", "chinois", "nouilles", "riz", "sauté"],
  tacos: ["tacos", "mexicain", "wrap", "salsa"],
  samosa: ["samosa", "samoussa", "beignet", "indien", "epice"],
  beignet: ["beignet", "tsakitsaky", "samosa", "mofo", "friture"],
  mofo: ["mofo", "beignet", "gasy", "malgache", "petit dejeuner"],
  boisson: ["boisson", "jus", "smoothie", "cocktail", "cafe", "the"],
  terrasse: ["terrasse", "exterieur", "plein air", "vue"],
  vue: ["vue", "terrasse", "belle vue", "panorama"],
  calme: ["calme", "travail", "wi-fi", "wifi", "detente"],
  wifi: ["wi-fi", "wifi", "connexion", "travail", "calme"],
  parking: ["parking", "voiture", "acces", "stationnement"],
  romantique: ["romantique", "rendez-vous", "intime", "lumiere"],
  famille: ["famille", "familiale", "enfants", "sortie", "convivial"],
  amis: ["amis", "sortie", "convivial", "groupe", "festive"],
  budget: ["budget", "pas cher", "economique", "bon marche", "petit prix"],
  ouvert: ["ouvert", "ouvert maintenant", "disponible", "actif"],
  proche: ["proche", "pres de moi", "proximite", "autour", "distance"],
  promo: ["promo", "promotion", "sponsorise", "sponsorise local", "offre"],
};

const INTENTION_LABELS: Record<string, string> = {
  budget: "Budget serré",
  ouvert: "Ouvert maintenant",
  proche: "Près de moi",
  promo: "Promotion locale",
};

export function normalizeText(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/['’`]/g, " ")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function tokenizeQuery(query: string): string[] {
  let text = normalizeText(query);
  for (const [pattern, replacement] of PHRASE_ALIASES) {
    text = text.replace(pattern, replacement);
  }
  return [...new Set(text.split(/\s+/).filter((token) => token && !STOPWORDS.has(token)))];
}

function expandToken(token: string): string[] {
  const direct = SYNONYMS[token];
  if (!direct) return [token];
  return [...new Set([token, ...direct.map(normalizeText)])];
}

function specialIntent(token: string): string | null {
  if (token === "budget" || token === "ouvert" || token === "proche" || token === "promo") return token;
  return null;
}

function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  const previous = Array.from({ length: b.length + 1 }, (_, index) => index);
  const current = new Array<number>(b.length + 1);
  for (let i = 1; i <= a.length; i++) {
    current[0] = i;
    for (let j = 1; j <= b.length; j++) {
      current[j] =
        a[i - 1] === b[j - 1]
          ? previous[j - 1]
          : 1 + Math.min(previous[j], current[j - 1], previous[j - 1]);
    }
    for (let j = 0; j <= b.length; j++) previous[j] = current[j];
  }
  return previous[b.length];
}

function matchQuality(term: string, normalizedField: string, fieldWords: string[]): number {
  if (!term || !normalizedField) return 0;
  for (const word of fieldWords) {
    if (word === term) return 1;
  }
  for (const word of fieldWords) {
    if (word.startsWith(term)) return 0.86;
  }
  for (const word of fieldWords) {
    if (word.includes(term)) return 0.62;
  }
  if (term.length >= 4) {
    const tolerance = term.length >= 7 ? 2 : 1;
    for (const word of fieldWords) {
      if (Math.abs(word.length - term.length) <= 2 && levenshtein(word, term) <= tolerance) {
        return 0.5;
      }
    }
  }
  if (normalizedField.includes(term)) return 0.55;
  return 0;
}

interface ScoredField {
  normalized: string;
  words: string[];
  weight: number;
}

function fieldsFor(item: Searchable): ScoredField[] {
  const tagText = [
    item.ambiences.join(" "),
    item.facilities.join(" "),
    (item.occasions ?? []).join(" "),
    item.menuItems?.join(" ") ?? "",
    item.description,
  ].join(" ");
  const definitions = [
    { text: item.name, weight: 15 },
    { text: item.cuisine, weight: 9 },
    { text: item.category, weight: 8 },
    { text: item.address, weight: 7 },
    { text: tagText, weight: 6 },
    { text: item.promo ?? "", weight: 2 },
  ];
  return definitions.map((field) => {
    const normalized = normalizeText(field.text);
    return {
      normalized,
      words: normalized.split(/\s+/).filter(Boolean),
      weight: field.weight,
    };
  });
}

function scoreRestaurant<T extends Searchable>(
  item: T,
  contentTokens: string[],
  allTokens: string[],
  intentFlags: Record<string, boolean>,
  from?: { lat: number; lng: number } | null,
): number | null {
  if (intentFlags.budget && item.avgPrice > 15000) return null;
  if (intentFlags.ouvert && item.isOpen !== true) return null;
  if (intentFlags.promo && !item.promo && !item.featured) return null;

  const fields = fieldsFor(item);
  const scores = new Map<string, number>();
  let matched = 0;
  let total = 0;

  for (const token of contentTokens) {
    let best = 0;
    for (const variant of expandToken(token)) {
      let variantBest = 0;
      for (const field of fields) {
        variantBest = Math.max(variantBest, field.weight * matchQuality(variant, field.normalized, field.words));
      }
      const adjusted = variantBest * (variant === token ? 1 : 0.92);
      if (adjusted > best) best = adjusted;
    }
    if (best <= 0) {
      scores.set(token, 0);
      continue;
    }
    scores.set(token, best);
    matched++;
    total += best;
  }

  if (contentTokens.length > 0 && matched < contentTokens.length) {
    return null;
  }

  const normalizedQuery = normalizeText(allTokens.filter((token) => !specialIntent(token)).join(" "));
  const normalizedName = normalizeText(item.name);
  let phraseBonus = 0;
  if (normalizedQuery) {
    if (normalizedName === normalizedQuery) phraseBonus += 100;
    else if (normalizedName.startsWith(normalizedQuery)) phraseBonus += 60;
    else if (normalizedName.includes(normalizedQuery)) phraseBonus += 35;
  }

  let score = total + phraseBonus;
  score += Math.max(0, (item.rating - 4) * 4);
  score += Math.log10(Math.max(1, item.reviewsCount + 1)) * 1.2;
  if (item.featured) score += 3;
  if (item.promo) score += 2;
  if (item.isFavorite) score += 8;
  if (item.isOpen) score += 2;

  const distanceWeight = intentFlags.proche ? 2.6 : 1;
  if (item.distanceKm !== undefined) {
    score += Math.max(0, (18 - Math.min(item.distanceKm, 12) * 1.5)) * distanceWeight;
  }

  return score;
}

export function rankRestaurantsByQuery<T extends Searchable>(
  items: T[],
  query: string,
  options?: { from?: { lat: number; lng: number } | null },
): SearchOutcome<T> {
  const allTokens = tokenizeQuery(query);
  const contentTokens = allTokens.filter((token) => !specialIntent(token));
  const intentFlags = {
    budget: allTokens.includes("budget"),
    ouvert: allTokens.includes("ouvert"),
    proche: allTokens.includes("proche"),
    promo: allTokens.includes("promo"),
  };

  const scored: Array<{ item: T; score: number }> = [];
  const fallback: Array<{ item: T; score: number }> = [];

  for (const item of items) {
    const score = scoreRestaurant(item, contentTokens, allTokens, intentFlags, options?.from);
    if (score === null) continue;
    scored.push({ item, score });
  }

  let results = scored.sort((a, b) => b.score - a.score).map((entry) => entry.item);

  if (contentTokens.length > 0 && results.length === 0) {
    for (const item of items) {
      if (intentFlags.budget && item.avgPrice > 15000) continue;
      if (intentFlags.ouvert && item.isOpen !== true) continue;
      const fields = fieldsFor(item);
      let looseScore = 0;
      for (const token of contentTokens) {
        let best = 0;
        for (const variant of expandToken(token)) {
          for (const field of fields) {
            best = Math.max(best, field.weight * matchQuality(variant, field.normalized, field.words));
          }
        }
        looseScore += best;
      }
      if (looseScore > 0) fallback.push({ item, score: looseScore });
    }
    results = fallback.sort((a, b) => b.score - a.score).map((entry) => entry.item);
  }

  const intents = Object.entries(intentFlags)
    .filter(([, enabled]) => enabled)
    .map(([intent]) => INTENTION_LABELS[intent] ?? intent);

  return {
    results,
    meta: {
      query: query.trim(),
      terms: contentTokens,
      intents,
      count: results.length,
    },
  };
}

export function buildSearchSuggestions<T extends Searchable>(
  items: T[],
  query: string,
  limit = 7,
): SearchSuggestion[] {
  const normalizedQuery = normalizeText(query);
  if (normalizedQuery.length < 2) return [];

  const shortcuts: SearchSuggestion[] = [
    { label: "Pas cher", value: "pas cher", type: "intention" },
    { label: "Ouvert maintenant", value: "ouvert maintenant", type: "intention" },
    { label: "Près de moi", value: "proche", type: "intention" },
    { label: "Terrasse", value: "terrasse", type: "equipement" },
    { label: "Wi-Fi", value: "wifi", type: "equipement" },
    { label: "Parking", value: "parking", type: "equipement" },
    { label: "Belle vue", value: "vue", type: "equipement" },
    { label: "Calme", value: "calme", type: "ambiance" },
    { label: "Romantique", value: "romantique", type: "ambiance" },
    { label: "En famille", value: "famille", type: "ambiance" },
    { label: "Entre amis", value: "amis", type: "ambiance" },
  ];

  const pool: SearchSuggestion[] = [...shortcuts];
  for (const item of items) {
    pool.push({ label: item.name, value: item.name, type: "restaurant" });
    pool.push({ label: item.cuisine, value: item.cuisine, type: "cuisine" });
    pool.push({ label: item.category, value: item.category, type: "categorie" });
    for (const ambience of item.ambiences) pool.push({ label: ambience, value: ambience, type: "ambiance" });
    for (const facility of item.facilities) pool.push({ label: facility, value: facility, type: "equipement" });
    for (const menuItem of item.menuItems ?? []) pool.push({ label: menuItem, value: menuItem, type: "plat" });
  }

  const seen = new Set<string>();
  const ranked = pool
    .map((suggestion) => {
      const normalizedLabel = normalizeText(suggestion.label);
      if (!normalizedLabel || seen.has(normalizedLabel)) return null;
      let score = 0;
      if (normalizedLabel === normalizedQuery) score = 100;
      else if (normalizedLabel.startsWith(normalizedQuery)) score = 88;
      else if (normalizedLabel.split(/\s+/).some((word) => word.startsWith(normalizedQuery))) score = 78;
      else if (normalizedLabel.includes(normalizedQuery)) score = 58;
      else {
        const words = normalizedLabel.split(/\s+/);
        const prefix = words.some((word) => {
          if (word.length < 3 || normalizedQuery.length < 3) return false;
          return word.startsWith(normalizedQuery.slice(0, Math.min(word.length, normalizedQuery.length)));
        });
        if (prefix) score = 45;
        else {
          const distance = levenshtein(normalizedLabel.slice(0, normalizedQuery.length), normalizedQuery);
          if (distance <= 1 && normalizedQuery.length >= 4) score = 35;
        }
      }
      if (score <= 0) return null;
      seen.add(normalizedLabel);
      return { suggestion, score };
    })
    .filter((entry): entry is { suggestion: SearchSuggestion; score: number } => Boolean(entry));

  const typePriority: Record<SearchSuggestion["type"], number> = {
    restaurant: 0,
    plat: 1,
    categorie: 2,
    cuisine: 3,
    ambiance: 4,
    equipement: 5,
    intention: 6,
  };

  return ranked
    .sort((a, b) => b.score - a.score || typePriority[a.suggestion.type] - typePriority[b.suggestion.type])
    .slice(0, limit)
    .map((entry) => entry.suggestion);
}