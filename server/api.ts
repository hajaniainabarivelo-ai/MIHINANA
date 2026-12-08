/**
 * API REST de MIHINANA, versionnee sous /api/v1.
 */
import type {
  AdCampaign,
  Address,
  AdPricing,
  AdStats,
  Advertiser,
  AdsPage,
  Answer,
  Challenge,
  Checkin,
  CollaborativeList,
  CollaborativeListItem,
  CollaborativeListMember,
  Comment,
  ContentReport,
  DiscoveryCollection,
  DiscoveryCollectionDetail,
  LocalEvent,
  ProfessionalSubscription,
  Question,
  Reservation,
  ReservationStatus,
  ContributionProfile,
  DiscoverSection,
  GalleryPhoto,
  GallerySection,
  MenuCategory,
  MenuItem,
  MenuOption,
  Me,
  NeighborhoodGuide,
  Moment,
  MomentComment,
  Order,
  OrderStatus,
  Post,
  Promotion,
  Recommendation,
  Restaurant,
  RestaurantDetail,
  SearchMeta,
  SearchSuggestion,
  RestaurantPost,
  Review,
  Role,
  Spot,
  Stats,
  SurpriseSuggestion,
  User,
  VisibilityStats,
} from "../shared/types";
import { AMBIENCES, FACILITIES, GALLERY_SECTIONS, OCCASIONS } from "../shared/types";
import { all, nowIso, one, run, type Row } from "./db";
import { rankRestaurantsByQuery, buildSearchSuggestions, type Searchable } from "./search";
import {
  canManageRestaurant,
  createSession,
  currentUser,
  destroySession,
  hasRole,
  hashPassword,
  meFor,
  verifyPassword,
} from "./auth";

type Handler = (ctx: {
  req: Request;
  url: URL;
  params: Record<string, string>;
  body: any;
}) => Response | Promise<Response>;

const json = (data: unknown, status = 200, headers: Record<string, string> = {}): Response =>
  new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", ...headers },
  });

const fail = (message: string, status = 400): Response => json({ error: message }, status);

const ok = (data: unknown = { ok: true }): Response => json(data);

const str = (value: unknown, fallback = ""): string =>
  typeof value === "string" ? value.trim() : fallback;

const num = (value: unknown, fallback = 0): number => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
};

const bool = (value: unknown, fallback = false): boolean =>
  typeof value === "boolean" ? value : fallback;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function publicUser(row: Row): User {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    phone: row.phone,
    role: row.role,
    avatar: row.avatar,
    city: row.city,
    language: row.language,
    theme: row.theme,
    createdAt: row.created_at ?? row.createdAt,
  };
}

function parseOptions(value: string | null): MenuOption[] {
  try {
    const parsed = JSON.parse(value ?? "[]");
    return Array.isArray(parsed) ? (parsed as MenuOption[]) : [];
  } catch {
    return [];
  }
}

function parseHours(value: string | null): { days: number[]; open: string; close: string } {
  try {
    const parsed = JSON.parse(value ?? "{}");
    if (Array.isArray(parsed?.days)) return parsed;
  } catch {
    /* ignore */
  }
  return { days: [0, 1, 2, 3, 4, 5, 6], open: "10:00", close: "22:00" };
}

function parsePhotos(value: string | null): string[] {
  try {
    const parsed = JSON.parse(value ?? "[]");
    return Array.isArray(parsed) ? parsed.filter((item) => typeof item === "string") : [];
  } catch {
    return [];
  }
}

function isOpenNow(hours: { days: number[]; open: string; close: string }): boolean {
  /* Horaires locaux d'Antananarivo (UTC+3), independants du fuseau du serveur. */
  const now = new Date(Date.now() + 3 * 60 * 60 * 1000);
  if (!hours.days.includes(now.getUTCDay())) return false;
  const toMinutes = (time: string) => {
    const [h, m] = time.split(":").map(Number);
    return (h || 0) * 60 + (m || 0);
  };
  const current = now.getUTCHours() * 60 + now.getUTCMinutes();
  return current >= toMinutes(hours.open) && current <= toMinutes(hours.close);
}

function haversineKm(aLat: number, aLng: number, bLat: number, bLng: number): number {
  const radius = 6371;
  const dLat = ((bLat - aLat) * Math.PI) / 180;
  const dLng = ((bLng - aLng) * Math.PI) / 180;
  const lat1 = (aLat * Math.PI) / 180;
  const lat2 = (bLat * Math.PI) / 180;
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return Math.round(radius * 2 * Math.asin(Math.min(1, Math.sqrt(h))) * 10) / 10;
}

interface TagSets {
  ambiences: string[];
  facilities: string[];
  occasions: string[];
}

const EMPTY_TAGS: TagSets = { ambiences: [], facilities: [], occasions: [] };

function tagsForAll(): Map<number, TagSets> {
  const map = new Map<number, TagSets>();
  const rows = all<Row>("SELECT restaurant_id, kind, value FROM restaurant_tags ORDER BY value");
  for (const row of rows) {
    const entry = map.get(row.restaurant_id) ?? { ambiences: [], facilities: [], occasions: [] };
    if (row.kind === "ambience") entry.ambiences.push(row.value);
    if (row.kind === "facility") entry.facilities.push(row.value);
    if (row.kind === "occasion") entry.occasions.push(row.value);
    map.set(row.restaurant_id, entry);
  }
  return map;
}

function tagsFor(restaurantId: number): TagSets {
  return tagsForAll().get(restaurantId) ?? EMPTY_TAGS;
}

function menuNamesByRestaurant(): Map<number, string[]> {
  const map = new Map<number, string[]>();
  for (const row of all<Row>("SELECT restaurant_id, name FROM menu_items")) {
    const current = map.get(row.restaurant_id) ?? [];
    current.push(row.name);
    map.set(row.restaurant_id, current);
  }
  return map;
}

function searchCandidates(): Searchable[] {
  const tagMap = tagsForAll();
  const menuMap = menuNamesByRestaurant();
  return all<Row>("SELECT * FROM restaurants").map((row) => {
    const tags = tagMap.get(row.id) ?? EMPTY_TAGS;
    const mapped = mapRestaurant(row, { tags });
    return {
      ...mapped,
      menuItems: menuMap.get(row.id) ?? [],
      occasions: tags.occasions,
    };
  });
}

function addTags(restaurantId: number, kind: "ambience" | "facility" | "occasion", values: string[]): void {
  for (const raw of values) {
    const value = str(raw);
    if (!value) continue;
    run(
      "INSERT OR IGNORE INTO restaurant_tags (restaurant_id, kind, value) VALUES (?, ?, ?)",
      [restaurantId, kind, value],
    );
  }
}

function mapRestaurant(
  row: Row,
  options: {
    favorites?: Set<number>;
    from?: { lat: number; lng: number } | null;
    tags?: TagSets;
  } = {},
): Restaurant {
  const hours = parseHours(row.hours);
  const tags = options.tags ?? EMPTY_TAGS;
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    description: row.description,
    category: row.category,
    cuisine: row.cuisine,
    phone: row.phone,
    address: row.address,
    lat: row.lat,
    lng: row.lng,
    priceLevel: row.price_level,
    avgPrice: row.avg_price,
    deliveryFee: row.delivery_fee,
    deliveryMin: row.delivery_min,
    deliveryMax: row.delivery_max,
    rating: row.rating,
    reviewsCount: row.reviews_count,
    hours,
    photos: parsePhotos(row.photos),
    status: row.status,
    featured: Boolean(row.featured),
    promo: row.promo,
    logo: row.logo,
    ownerId: row.owner_id,
    ambiences: tags.ambiences,
    facilities: tags.facilities,
    isOpen: isOpenNow(hours),
    isFavorite: options.favorites ? options.favorites.has(row.id) : false,
    distanceKm: options.from
      ? haversineKm(options.from.lat, options.from.lng, row.lat, row.lng)
      : undefined,
  };
}

function mapReview(row: Row): Review {
  return {
    id: row.id,
    restaurantId: row.restaurant_id,
    userId: row.user_id,
    userName: row.user_name,
    userAvatar: row.user_avatar ?? null,
    rating: row.rating,
    text: row.text,
    food: row.food ?? 0,
    service: row.service ?? 0,
    ambience: row.ambience ?? 0,
    decor: row.decor ?? 0,
    value: row.value ?? 0,
    cleanliness: row.cleanliness ?? 0,
    createdAt: row.created_at,
    hidden: Boolean(row.hidden),
  };
}

function mapOrder(row: Row): Order {
  const items = all<Row>(
    "SELECT * FROM order_items WHERE order_id = ? ORDER BY id",
    [row.id],
  ).map((item) => ({
    id: item.id,
    name: item.name,
    qty: item.qty,
    unitPrice: item.unit_price,
    optionsText: item.options_text,
  }));
  return {
    id: row.id,
    code: row.code,
    userId: row.user_id,
    userName: row.user_name ?? "Client",
    restaurantId: row.restaurant_id,
    restaurantName: row.restaurant_name ?? "Restaurant",
    restaurantAddress: row.restaurant_address ?? "",
    courierId: row.courier_id,
    courierName: row.courier_name ?? null,
    address: row.address,
    lat: row.lat,
    lng: row.lng,
    subtotal: row.subtotal,
    deliveryFee: row.delivery_fee,
    discount: row.discount,
    total: row.total,
    paymentMethod: row.payment_method,
    paymentStatus: row.payment_status,
    status: row.status,
    notes: row.notes,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    items,
  };
}

const ORDER_SELECT = `
  SELECT o.*, u.name AS user_name, r.name AS restaurant_name, r.address AS restaurant_address,
         c.name AS courier_name
  FROM orders o
  JOIN users u ON u.id = o.user_id
  JOIN restaurants r ON r.id = o.restaurant_id
  LEFT JOIN users c ON c.id = o.courier_id
`;

function favoriteSet(userId: number | null): Set<number> {
  if (!userId) return new Set();
  return new Set(
    all<{ restaurant_id: number }>("SELECT restaurant_id FROM favorites WHERE user_id = ?", [userId]).map(
      (row) => row.restaurant_id,
    ),
  );
}

function findRestaurantBySlug(slug: string): Row | null {
  return one("SELECT * FROM restaurants WHERE slug = ?", [slug]);
}

/* ------------------------------------------------------------------ */
/* Decouverte : un classement hybride, contextuel et diversifie        */
/* ------------------------------------------------------------------ */

interface DiscoverySignals {
  favoriteCategories: Map<string, number>;
  views: Map<number, number>;
  impressions: Map<number, number>;
  menuCounts: Map<number, number>;
  galleryCounts: Map<number, number>;
  newestId: number;
}

type MealMoment = "petit_dejeuner" | "dejeuner" | "apres_midi" | "diner" | "tard";

const MEAL_MOMENTS: Record<
  MealMoment,
  { label: string; occasions: string[]; categories: string[] }
> = {
  petit_dejeuner: {
    label: "petit-déjeuner",
    occasions: ["Petit-dejeuner", "Travail et detente"],
    categories: ["Cafe", "Patisserie", "Street food"],
  },
  dejeuner: {
    label: "déjeuner",
    occasions: ["Dejeuner", "Sortie entre amis"],
    categories: ["Cuisine malgache", "Street food", "Fast-food", "Restaurant traditionnel"],
  },
  apres_midi: {
    label: "pause café",
    occasions: ["Travail et detente"],
    categories: ["Cafe", "Patisserie"],
  },
  diner: {
    label: "dîner",
    occasions: ["Diner", "Rendez-vous romantique", "Sortie en famille"],
    categories: ["Grillades", "Cuisine malgache", "Pizzeria", "Sushi"],
  },
  tard: {
    label: "fin de soirée",
    occasions: ["Diner", "Sortie entre amis"],
    categories: ["Fast-food", "Street food", "Snack"],
  },
};

function currentMealMoment(): MealMoment {
  /* Antananarivo est a UTC+3 toute l'annee. */
  const hour = new Date(Date.now() + 3 * 60 * 60 * 1000).getUTCHours();
  if (hour >= 6 && hour < 10) return "petit_dejeuner";
  if (hour >= 11 && hour < 14) return "dejeuner";
  if (hour >= 14 && hour < 17) return "apres_midi";
  if (hour >= 18 && hour < 22) return "diner";
  return "tard";
}

interface DiscoveryContext {
  tags?: Map<number, TagSets>;
  occasion?: string;
  ambience?: string;
  budget?: number;
  moment?: MealMoment;
  diversify?: boolean;
  limit?: number;
}

interface RankedRestaurant {
  restaurant: Restaurant;
  reason: string;
  reasons: string[];
  score: number;
}

const DAY_MS = 86_400_000;

/** Signaux comportementaux et de qualite, charges en quelques requetes. */
function discoverySignals(userId: number | null): DiscoverySignals {
  const favoriteCategories = new Map<string, number>();
  if (userId) {
    for (const row of all<Row>(
      `SELECT r.category, COUNT(*) AS total
       FROM favorites f JOIN restaurants r ON r.id = f.restaurant_id
       WHERE f.user_id = ? GROUP BY r.category`,
      [userId],
    )) {
      favoriteCategories.set(str(row.category), Number(row.total));
    }
  }

  const recent = new Date(Date.now() - 21 * DAY_MS).toISOString();
  const views = new Map<number, number>();
  for (const row of all<Row>(
    `SELECT restaurant_id, COUNT(*) AS total FROM restaurant_views
     WHERE kind = 'view' AND created_at >= ? GROUP BY restaurant_id`,
    [recent],
  )) {
    views.set(Number(row.restaurant_id), Number(row.total));
  }

  const fatigueSince = new Date(Date.now() - 7 * DAY_MS).toISOString();
  const impressions = new Map<number, number>();
  const impressionRows = userId
    ? all<Row>(
        `SELECT restaurant_id, COUNT(*) AS total FROM recommendation_events
         WHERE user_id = ? AND created_at >= ? GROUP BY restaurant_id`,
        [userId, fatigueSince],
      )
    : all<Row>(
        `SELECT restaurant_id, COUNT(*) AS total FROM recommendation_events
         WHERE created_at >= ? GROUP BY restaurant_id`,
        [fatigueSince],
      );
  for (const row of impressionRows) {
    impressions.set(Number(row.restaurant_id), Number(row.total));
  }

  const menuCounts = new Map<number, number>();
  for (const row of all<Row>(
    "SELECT restaurant_id, COUNT(*) AS total FROM menu_items WHERE available = 1 GROUP BY restaurant_id",
  )) {
    menuCounts.set(Number(row.restaurant_id), Number(row.total));
  }

  const galleryCounts = new Map<number, number>();
  for (const row of all<Row>(
    "SELECT restaurant_id, COUNT(*) AS total FROM restaurant_gallery WHERE approved = 1 GROUP BY restaurant_id",
  )) {
    galleryCounts.set(Number(row.restaurant_id), Number(row.total));
  }

  const newestId = Number(one<{ id: number }>("SELECT MAX(id) AS id FROM restaurants")?.id ?? 0);
  return { favoriteCategories, views, impressions, menuCounts, galleryCounts, newestId };
}

/**
 * Score lisible : qualite + notoriete + proximite + signaux personnels,
 * avec une penalite d'exposition pour ne pas recommander toujours les memes adresses.
 */
function scoreRestaurant(
  restaurant: Restaurant,
  signals: DiscoverySignals,
  context: DiscoveryContext,
): RankedRestaurant {
  const reasons: { label: string; weight: number }[] = [];
  let score = restaurant.rating * 3.4;
  score += Math.min(14, Math.log1p(restaurant.reviewsCount) * 2.4);
  if (restaurant.rating >= 4.6) {
    reasons.push({ label: `note ${restaurant.rating.toFixed(1)}/5`, weight: 5 });
  }
  if (restaurant.reviewsCount >= 150) {
    reasons.push({ label: "adresse appreciee par la communaute", weight: 4 });
  }

  if (restaurant.distanceKm !== undefined) {
    score += Math.max(0, 7.2 - Math.min(7.2, restaurant.distanceKm * 1.45));
    if (restaurant.distanceKm <= 2.5) {
      reasons.push({ label: `à ${restaurant.distanceKm.toFixed(1)} km de vous`, weight: 3.5 });
    }
  }

  if (restaurant.isOpen) {
    score += 1.8;
    reasons.push({ label: "ouvert maintenant", weight: 2.4 });
  }

  const favoriteHits = signals.favoriteCategories.get(restaurant.category) ?? 0;
  if (favoriteHits > 0) {
    score += Math.min(5.5, favoriteHits * 1.8);
    reasons.push({ label: `vous aimez ${restaurant.category.toLowerCase()}`, weight: 5.5 });
  }

  if (context.occasion && (context.tags?.get(restaurant.id)?.occasions ?? []).includes(context.occasion)) {
    score += 6;
    reasons.push({ label: `ideal pour ${context.occasion.toLowerCase()}`, weight: 6 });
  }
  if (context.ambience && restaurant.ambiences.includes(context.ambience)) {
    score += 5;
    reasons.push({ label: `ambiance ${context.ambience.toLowerCase()}`, weight: 5 });
  }
  if (context.budget && context.budget > 0 && restaurant.avgPrice <= context.budget) {
    score += 4.2;
    reasons.push({ label: "dans votre budget", weight: 4.2 });
  }

  const moment = context.moment ?? currentMealMoment();
  const momentMeta = MEAL_MOMENTS[moment];
  const momentCategory = momentMeta.categories.includes(restaurant.category);
  const momentOccasion = (context.tags?.get(restaurant.id)?.occasions ?? []).some((item) =>
    momentMeta.occasions.includes(item),
  );
  if (momentCategory) score += 3.6;
  if (momentOccasion) score += 4.4;
  if (momentCategory || momentOccasion) {
    reasons.push({
      label: momentOccasion
        ? `bon choix pour le ${momentMeta.label}`
        : `adapté au ${momentMeta.label}`,
      weight: momentOccasion ? 4.6 : 4,
    });
  }

  const menuCount = signals.menuCounts.get(restaurant.id) ?? 0;
  const galleryCount = signals.galleryCounts.get(restaurant.id) ?? 0;
  score += Math.min(2.2, menuCount * 0.12);
  score += Math.min(2.4, galleryCount * 0.22);
  score += Math.min(2.2, restaurant.photos.length * 0.4);
  if (galleryCount >= 4 || restaurant.photos.length >= 4) {
    reasons.push({ label: "de belles photos", weight: 2.2 });
  }

  const viewCount = signals.views.get(restaurant.id) ?? 0;
  if (viewCount > 0) {
    score += Math.min(3.2, Math.log1p(viewCount) * 1.15);
  }
  const impressionCount = signals.impressions.get(restaurant.id) ?? 0;
  score -= Math.min(3.2, Math.log1p(impressionCount) * 0.75);

  if (restaurant.isFavorite) {
    score -= 4.5;
  }
  if (signals.newestId - restaurant.id < 4) {
    score += 1.2;
    reasons.push({ label: "nouvelle adresse", weight: 1.8 });
  }
  if (restaurant.featured) {
    score += 1.2;
    reasons.push({ label: "selection MIHINANA", weight: 1.4 });
  }
  if (restaurant.promo) {
    score += 0.8;
    reasons.push({ label: "offre en cours", weight: 1.2 });
  }

  if (!reasons.length) {
    reasons.push({
      label: restaurant.description.split(".")[0] || "une adresse a decouvrir",
      weight: 0,
    });
  }
  const sortedReasons = reasons
    .sort((a, b) => b.weight - a.weight)
    .map((item) => item.label);
  return {
    restaurant,
    reason: sortedReasons.slice(0, 2).join(" · "),
    reasons: sortedReasons.slice(0, 4),
    score: Math.round(score * 10) / 10,
  };
}

function areaName(address: string): string {
  const parts = address
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean);
  if (parts.length >= 3) return parts[parts.length - 2] ?? "Antananarivo";
  return parts[0] || "Antananarivo";
}

/** Evite une liste monotone : deux categories maximum, quartiers varies. */
function rankRestaurants(
  list: Restaurant[],
  signals: DiscoverySignals,
  context: DiscoveryContext = {},
): RankedRestaurant[] {
  const ranked = list
    .map((restaurant) => scoreRestaurant(restaurant, signals, context))
    .sort((a, b) => b.score - a.score);
  if (!context.diversify) return ranked;

  const limit = context.limit ?? 6;
  const picked: RankedRestaurant[] = [];
  const categories = new Map<string, number>();
  const areas = new Map<string, number>();
  for (const entry of ranked) {
    if (picked.length >= limit) break;
    const category = entry.restaurant.category;
    const area = areaName(entry.restaurant.address);
    const categoryCount = categories.get(category) ?? 0;
    const areaCount = areas.get(area) ?? 0;
    if (categoryCount >= 2) continue;
    if (picked.length < 4 && areaCount >= 1) continue;
    picked.push(entry);
    categories.set(category, categoryCount + 1);
    areas.set(area, areaCount + 1);
  }
  if (picked.length < limit) {
    for (const entry of ranked) {
      if (picked.length >= limit) break;
      if (!picked.includes(entry)) picked.push(entry);
    }
  }
  return picked;
}

/* ------------------------------------------------------------------ */
/* Galerie, spots et moments                                          */
/* ------------------------------------------------------------------ */

function mapGalleryPhoto(row: Row): GalleryPhoto {
  const category = GALLERY_SECTIONS.some((section) => section.key === row.category)
    ? (row.category as GallerySection)
    : "interieur";
  return {
    id: row.id,
    restaurantId: row.restaurant_id,
    category,
    url: row.url,
    caption: row.caption ?? null,
    authorId: row.author_id ?? null,
    authorName: row.author_name ?? "Equipe MIHINANA",
    source: row.source === "communaute" ? "communaute" : "restaurant",
    approved: Boolean(row.approved),
    createdAt: row.created_at,
  };
}

function galleryFor(restaurantId: number, includePending = false): GalleryPhoto[] {
  return all<Row>(
    `SELECT g.*, u.name AS author_name FROM restaurant_gallery g
     LEFT JOIN users u ON u.id = g.author_id
     WHERE g.restaurant_id = ? ${includePending ? "" : "AND g.approved = 1"}
     ORDER BY g.created_at DESC, g.id DESC`,
    [restaurantId],
  ).map(mapGalleryPhoto);
}

function galleryCounts(): Map<string, number> {
  const map = new Map<string, number>();
  const rows = all<Row>(
    `SELECT restaurant_id, category, COUNT(*) AS total FROM restaurant_gallery
     WHERE approved = 1 GROUP BY restaurant_id, category`,
  );
  for (const row of rows) map.set(`${row.restaurant_id}:${row.category}`, row.total);
  return map;
}

const SPOT_SELECT = `
  SELECT s.*, r.name AS restaurant_name, r.slug AS restaurant_slug, u.name AS author_name
  FROM spots s JOIN restaurants r ON r.id = s.restaurant_id
  LEFT JOIN users u ON u.id = s.author_id
`;

function mapSpot(row: Row): Spot {
  const photos = all<Row>(
    `SELECT p.*, u.name AS author_name FROM spot_photos p
     LEFT JOIN users u ON u.id = p.author_id
     WHERE p.spot_id = ? AND p.approved = 1 ORDER BY p.created_at DESC`,
    [row.id],
  ).map((photo) => ({
    id: photo.id as number,
    url: photo.url as string,
    authorName: (photo.author_name as string) ?? "Communaute",
  }));
  return {
    id: row.id,
    restaurantId: row.restaurant_id,
    restaurantName: row.restaurant_name ?? "Restaurant",
    restaurantSlug: row.restaurant_slug,
    name: row.name,
    description: row.description ?? "",
    photo: row.photo ?? photos[0]?.url ?? null,
    lat: row.lat ?? null,
    lng: row.lng ?? null,
    approved: Boolean(row.approved),
    authorName: row.author_name ?? null,
    photos,
    createdAt: row.created_at,
  };
}

function spotsFor(where = "", params: unknown[] = []): Spot[] {
  return all<Row>(`${SPOT_SELECT} ${where}`, params).map(mapSpot);
}

function spotCounts(): Map<number, number> {
  const map = new Map<number, number>();
  const rows = all<Row>(
    "SELECT restaurant_id, COUNT(*) AS total FROM spots WHERE approved = 1 GROUP BY restaurant_id",
  );
  for (const row of rows) map.set(row.restaurant_id, row.total);
  return map;
}

const MOMENT_SELECT = `
  SELECT m.*, u.name AS user_name, u.avatar AS user_avatar,
         r.name AS restaurant_name, r.slug AS restaurant_slug,
         (SELECT COUNT(*) FROM moment_reactions mr WHERE mr.moment_id = m.id) AS reactions,
         EXISTS(SELECT 1 FROM moment_reactions mr WHERE mr.moment_id = m.id AND mr.user_id = ?) AS reacted
  FROM moments m JOIN users u ON u.id = m.user_id
  LEFT JOIN restaurants r ON r.id = m.restaurant_id
`;

function momentPhotos(momentId: number): string[] {
  return all<Row>("SELECT url FROM moment_photos WHERE moment_id = ? ORDER BY id", [momentId]).map(
    (row) => row.url as string,
  );
}

function mapMoment(row: Row): Moment {
  const comments = all<Row>(
    `SELECT c.*, u.name AS user_name, u.avatar AS user_avatar FROM moment_comments c
     JOIN users u ON u.id = c.user_id WHERE c.moment_id = ? ORDER BY c.created_at`,
    [row.id],
  ).map(
    (comment): MomentComment => ({
      id: comment.id,
      userId: comment.user_id,
      userName: comment.user_name,
      userAvatar: comment.user_avatar ?? null,
      text: comment.text,
      createdAt: comment.created_at,
    }),
  );
  return {
    id: row.id,
    userId: row.user_id,
    userName: row.user_name,
    userAvatar: row.user_avatar ?? null,
    restaurantId: row.restaurant_id ?? null,
    restaurantName: row.restaurant_name ?? null,
    restaurantSlug: row.restaurant_slug ?? null,
    text: row.text,
    occasion: row.occasion,
    visitDate: row.visit_date ?? null,
    rating: row.rating,
    photos: momentPhotos(row.id),
    reactions: row.reactions,
    reacted: Boolean(row.reacted),
    comments,
    createdAt: row.created_at,
  };
}

function momentRows(options: {
  viewerId?: number | null;
  restaurantId?: number;
  authorId?: number;
  occasion?: string;
  followedBy?: number;
  includeHidden?: boolean;
  limit?: number;
}): Moment[] {
  const where: string[] = [];
  const params: unknown[] = [options.viewerId ?? -1];
  if (!options.includeHidden) where.push("m.hidden = 0");
  if (options.restaurantId) {
    where.push("m.restaurant_id = ?");
    params.push(options.restaurantId);
  }
  if (options.authorId) {
    where.push("m.user_id = ?");
    params.push(options.authorId);
  }
  if (options.occasion) {
    where.push("m.occasion = ?");
    params.push(options.occasion);
  }
  let join = "";
  if (options.followedBy) {
    join = "JOIN follows f ON f.following_id = m.user_id AND f.follower_id = ?";
    params.push(options.followedBy);
  }
  const limit = Math.min(60, Math.max(1, Math.round(options.limit ?? 20)));
  return all<Row>(
    `${MOMENT_SELECT} ${join} ${where.length ? `WHERE ${where.join(" AND ")}` : ""}
     ORDER BY m.created_at DESC LIMIT ?`,
    [...params, limit],
  ).map(mapMoment);
}

const VIEW_KINDS = ["view", "gallery", "menu", "directions", "favorite", "order", "share", "interaction"];

function track(restaurantId: number, kind: string): void {
  run("INSERT INTO restaurant_views (restaurant_id, kind, created_at) VALUES (?, ?, ?)", [
    restaurantId,
    VIEW_KINDS.includes(kind) ? kind : "view",
    nowIso(),
  ]);
}

function awardBadge(userId: number | null, badge: string): void {
  if (!userId) return;
  run("INSERT OR IGNORE INTO user_badges (user_id, badge) VALUES (?, ?)", [userId, badge]);
}

/* ------------------------------------------------------------------ */
/* Publicite                                                          */
/* ------------------------------------------------------------------ */

const AD_SELECT = `
  SELECT c.*, a.name AS advertiser_name, a.status AS advertiser_status,
         r.name AS restaurant_name, r.slug AS restaurant_slug
  FROM ad_campaigns c
  JOIN advertisers a ON a.id = c.advertiser_id
  JOIN restaurants r ON r.id = c.restaurant_id
`;

function mapAdCampaign(row: Row): AdCampaign {
  const counts = new Map<string, number>();
  for (const event of all<Row>(
    "SELECT kind, COUNT(*) AS total FROM ad_events WHERE campaign_id = ? GROUP BY kind",
    [row.id],
  )) {
    counts.set(event.kind, event.total);
  }
  const impressions = counts.get("impression") ?? 0;
  const clicks = counts.get("click") ?? 0;
  const stats: AdStats = {
    impressions,
    clicks,
    ctr: impressions ? Number(((clicks / impressions) * 100).toFixed(1)) : 0,
    spent: Math.round((impressions / 1000) * row.cpm + clicks * row.cpc),
    favorites: counts.get("favorite") ?? 0,
    directions: counts.get("directions") ?? 0,
    menuClicks: counts.get("menu") ?? 0,
    orders: counts.get("order") ?? 0,
  };
  return {
    id: row.id,
    advertiserId: row.advertiser_id,
    advertiserName: row.advertiser_name,
    advertiserStatus: row.advertiser_status === "suspendu" ? "suspendu" : "actif",
    restaurantId: row.restaurant_id,
    restaurantName: row.restaurant_name,
    restaurantSlug: row.restaurant_slug,
    name: row.name,
    description: row.description,
    format: row.format,
    placement: row.placement,
    zone: row.zone,
    audience: row.audience,
    budget: row.budget,
    cpm: row.cpm,
    cpc: row.cpc,
    startAt: row.start_at,
    endAt: row.end_at,
    status: row.status,
    paid: Boolean(row.paid),
    dailyCap: row.daily_cap,
    photo: row.photo,
    cta: row.cta,
    stats,
  };
}

function adPricing(): AdPricing {
  const row = one<Row>("SELECT cpm, cpc FROM ad_settings WHERE id = 1");
  return { cpm: row?.cpm ?? 4000, cpc: row?.cpc ?? 300 };
}

function adCampaignRows(where = "", params: unknown[] = []): AdCampaign[] {
  return all<Row>(`${AD_SELECT} ${where}`, params).map(mapAdCampaign);
}

function servingCampaigns(options: {
  placement: string;
  lat?: number | null;
  lng?: number | null;
  radiusKm?: number | null;
  limit?: number;
}): AdCampaign[] {
  const now = nowIso();
  const rows = adCampaignRows(
    "WHERE c.status = 'active' AND c.paid = 1 AND a.status = 'actif' AND c.placement = ? AND c.start_at <= ? AND c.end_at >= ?",
    [options.placement, now, now],
  );
  return rows
    .filter((campaign) => {
      if (campaign.budget > 0 && campaign.stats.spent >= campaign.budget) return false;
      if (options.lat == null || options.lng == null) return true;
      const row = one<Row>("SELECT lat, lng, radius_km FROM ad_campaigns WHERE id = ?", [campaign.id]);
      if (!row || row.lat == null || row.lng == null) return true;
      const campaignDistance = haversineKm(options.lat, options.lng, row.lat, row.lng);
      /* Le rayon choisi par l'utilisateur prime toujours sur le ciblage de la campagne. */
      if (options.radiusKm && options.radiusKm > 0 && campaignDistance > options.radiusKm) {
        return false;
      }
      if (row.radius_km == null) return true;
      return campaignDistance <= row.radius_km;
    })
    .sort((a, b) => Number(b.format === "featured") - Number(a.format === "featured") || b.budget - a.budget)
    .slice(0, Math.min(12, Math.max(1, Math.round(options.limit ?? 4))));
}

function listAdvertisers(): Advertiser[] {
  return all<Row>(
    `SELECT a.*, (SELECT COUNT(*) FROM ad_campaigns c WHERE c.advertiser_id = a.id) AS campaigns
     FROM advertisers a ORDER BY a.id`,
  ).map((row) => ({
    id: row.id,
    name: row.name,
    contactEmail: row.contact_email,
    phone: row.phone ?? null,
    logo: row.logo ?? null,
    status: row.status === "suspendu" ? "suspendu" : "actif",
    campaigns: row.campaigns,
    createdAt: row.created_at,
  }));
}

function professionalSubscriptions(): ProfessionalSubscription[] {
  return all<Row>(
    `SELECT p.*, r.name AS restaurant_name FROM professional_subscriptions p
     JOIN restaurants r ON r.id = p.restaurant_id ORDER BY p.restaurant_id`,
  ).map((row) => ({
    restaurantId: row.restaurant_id,
    restaurantName: row.restaurant_name,
    plan: row.plan,
    status: row.status === "suspendu" ? "suspendu" : "actif",
    renewalAt: row.renewal_at,
  }));
}

/* ------------------------------------------------------------------ */
/* Collections, listes et experiences                                 */
/* ------------------------------------------------------------------ */

export function mapCheckin(row: Row): Checkin {
  return {
    id: row.id,
    userId: row.user_id,
    userName: row.user_name ?? "Visiteur",
    userAvatar: row.user_avatar ?? null,
    createdAt: row.created_at,
  };
}

function checkinsFor(restaurantId: number, limit = 6): Checkin[] {
  return all<Row>(
    `SELECT c.*, u.name AS user_name, u.avatar AS user_avatar FROM checkins c
     JOIN users u ON u.id = c.user_id WHERE c.restaurant_id = ?
     ORDER BY c.created_at DESC LIMIT ?`,
    [restaurantId, limit],
  ).map(mapCheckin);
}

function galleryTotals(): Map<number, number> {
  const map = new Map<number, number>();
  for (const row of all<Row>(
    "SELECT restaurant_id, COUNT(*) AS total FROM restaurant_gallery WHERE approved = 1 GROUP BY restaurant_id",
  )) {
    map.set(row.restaurant_id, row.total);
  }
  return map;
}

function mapCollection(row: Row): DiscoveryCollection {
  const itemCount = one<{ total: number }>(
    "SELECT COUNT(*) AS total FROM collection_items WHERE collection_id = ?",
    [row.id],
  )!.total;
  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    subtitle: row.subtitle,
    cover: row.cover ?? null,
    curator: row.curator,
    authorId: row.author_id ?? null,
    authorName: row.author_name ?? null,
    itemCount,
  };
}

function listCollections(): DiscoveryCollection[] {
  return all<Row>(
    `SELECT c.*, u.name AS author_name FROM discovery_collections c
     LEFT JOIN users u ON u.id = c.author_id ORDER BY c.id`,
  ).map(mapCollection);
}

function collectionDetail(slug: string): DiscoveryCollectionDetail | null {
  const row = one<Row>(
    `SELECT c.*, u.name AS author_name FROM discovery_collections c
     LEFT JOIN users u ON u.id = c.author_id WHERE c.slug = ?`,
    [slug],
  );
  if (!row) return null;
  const restaurants = all<Row>(
    `SELECT r.* FROM collection_items i JOIN restaurants r ON r.id = i.restaurant_id
     WHERE i.collection_id = ? ORDER BY i.position, i.restaurant_id`,
    [row.id],
  ).map((restaurant) => mapRestaurant(restaurant, { tags: tagsFor(restaurant.id) }));
  return { collection: mapCollection(row), restaurants };
}

function mapQuestion(row: Row): Question {
  const answers = all<Row>(
    `SELECT a.*, u.name AS user_name FROM answers a JOIN users u ON u.id = a.user_id
     WHERE a.question_id = ? ORDER BY a.created_at`,
    [row.id],
  ).map((answer): Answer => ({
    id: answer.id,
    userId: answer.user_id,
    userName: answer.user_name,
    text: answer.text,
    createdAt: answer.created_at,
  }));
  return {
    id: row.id,
    restaurantId: row.restaurant_id,
    restaurantName: row.restaurant_name,
    restaurantSlug: row.restaurant_slug,
    userId: row.user_id,
    userName: row.user_name,
    text: row.text,
    answers,
    createdAt: row.created_at,
  };
}

function questionRows(where = "", params: unknown[] = []): Question[] {
  return all<Row>(
    `SELECT q.*, r.name AS restaurant_name, r.slug AS restaurant_slug, u.name AS user_name
     FROM questions q JOIN restaurants r ON r.id = q.restaurant_id JOIN users u ON u.id = q.user_id
     ${where}`,
    params,
  ).map(mapQuestion);
}

function mapReservation(row: Row): Reservation {
  return {
    id: row.id,
    restaurantId: row.restaurant_id,
    restaurantName: row.restaurant_name,
    userId: row.user_id,
    userName: row.user_name,
    date: row.date,
    time: row.time,
    partySize: row.party_size,
    note: row.note,
    status: row.status,
    createdAt: row.created_at,
  };
}

const RESERVATION_SELECT = `
  SELECT rv.*, r.name AS restaurant_name, u.name AS user_name FROM reservations rv
  JOIN restaurants r ON r.id = rv.restaurant_id JOIN users u ON u.id = rv.user_id
`;

function mapChallenge(row: Row): Challenge {
  return {
    id: row.id,
    title: row.title,
    description: row.description,
    photo: row.photo ?? null,
    goal: row.goal,
    startsAt: row.starts_at,
    endsAt: row.ends_at,
    participants: row.participants,
    joined: Boolean(row.joined),
  };
}

function mapEvent(row: Row): LocalEvent {
  return {
    id: row.id,
    title: row.title,
    description: row.description,
    photo: row.photo ?? null,
    startsAt: row.starts_at,
    endsAt: row.ends_at,
    address: row.address,
    restaurantName: row.restaurant_name ?? null,
    restaurantSlug: row.restaurant_slug ?? null,
    attendees: row.attendees,
    attending: Boolean(row.attending),
  };
}

function parseEmailList(value: string): string[] {
  return value
    .split(/[,,;\s]+/)
    .map((item) => item.trim().toLowerCase())
    .filter((item) => EMAIL_RE.test(item));
}

function shareListFor(id: number, viewer: User): CollaborativeList | null {
  const row = one<Row>(
    `SELECT l.*, u.name AS owner_name FROM share_lists l JOIN users u ON u.id = l.owner_id WHERE l.id = ?`,
    [id],
  );
  if (!row) return null;
  const membership = one<Row>(
    "SELECT * FROM share_list_members WHERE list_id = ? AND (user_id = ? OR email = ?)",
    [id, viewer.id, viewer.email.toLowerCase()],
  );
  if (row.owner_id !== viewer.id && (!membership || !membership.joined)) return null;
  const members = all<Row>(
    `SELECT m.*, u.name AS user_name, u.avatar AS user_avatar FROM share_list_members m
     LEFT JOIN users u ON u.id = m.user_id WHERE m.list_id = ? ORDER BY m.role = 'owner' DESC, m.created_at`,
    [id],
  ).map((member): CollaborativeListMember => ({
    userId: member.user_id ?? null,
    name: member.user_name ?? member.email,
    email: member.email,
    avatar: member.user_avatar ?? null,
    role: member.role === "owner" ? "owner" : "member",
    joined: Boolean(member.joined),
  }));
  const items = all<Row>(
    `SELECT i.*, r.name, r.slug, r.rating, r.photos,
       (SELECT COUNT(*) FROM share_list_votes v WHERE v.list_id = i.list_id AND v.restaurant_id = i.restaurant_id) AS votes,
       EXISTS(SELECT 1 FROM share_list_votes v WHERE v.list_id = i.list_id AND v.restaurant_id = i.restaurant_id AND v.user_id = ?) AS voted
     FROM share_list_items i JOIN restaurants r ON r.id = i.restaurant_id WHERE i.list_id = ?
     ORDER BY votes DESC, i.created_at`,
    [viewer.id, id],
  ).map((item): CollaborativeListItem => ({
    restaurantId: item.restaurant_id,
    name: item.name,
    slug: item.slug,
    photo: (parsePhotos(item.photos)[0] ?? null) as string | null,
    rating: item.rating,
    votes: item.votes,
    voted: Boolean(item.voted),
  }));
  return {
    id: row.id,
    title: row.title,
    description: row.description,
    cover: row.cover ?? null,
    ownerId: row.owner_id,
    ownerName: row.owner_name,
    memberCount: members.filter((member) => member.joined).length,
    itemCount: items.length,
    isOwner: row.owner_id === viewer.id,
    isMember: Boolean(membership?.joined),
    members,
    items,
  };
}

function shareListsFor(viewer: User, invitations: boolean): CollaborativeList[] {
  const rows = invitations
    ? all<Row>(
        `SELECT l.*, u.name AS owner_name FROM share_lists l JOIN users u ON u.id = l.owner_id
         WHERE EXISTS(SELECT 1 FROM share_list_members m WHERE m.list_id = l.id
           AND m.email = ? AND m.joined = 0) ORDER BY l.created_at DESC`,
        [viewer.email.toLowerCase()],
      )
    : all<Row>(
        `SELECT l.*, u.name AS owner_name FROM share_lists l JOIN users u ON u.id = l.owner_id
         WHERE l.owner_id = ? OR EXISTS(SELECT 1 FROM share_list_members m
           WHERE m.list_id = l.id AND m.user_id = ? AND m.joined = 1)
         ORDER BY l.created_at DESC`,
        [viewer.id, viewer.id],
      );
  return rows
    .map((row) => shareListFor(row.id, viewer))
    .filter((list): list is CollaborativeList => Boolean(list));
}

const REPORT_KINDS = ["moment", "gallery", "spot", "review", "post"];

function menuFor(restaurantId: number): MenuCategory[] {
  const categories = all<Row>(
    "SELECT * FROM menu_categories WHERE restaurant_id = ? ORDER BY position, id",
    [restaurantId],
  );
  const items = all<Row>(
    "SELECT * FROM menu_items WHERE restaurant_id = ? ORDER BY id",
    [restaurantId],
  );
  return categories.map((category) => ({
    id: category.id,
    restaurantId,
    name: category.name,
    position: category.position,
    items: items
      .filter((item) => item.category_id === category.id)
      .map(
        (item): MenuItem => ({
          id: item.id,
          restaurantId,
          categoryId: item.category_id,
          name: item.name,
          description: item.description,
          price: item.price,
          photo: item.photo,
          available: Boolean(item.available),
          prepMin: item.prep_min,
          options: parseOptions(item.options),
        }),
      ),
  }));
}

function slugify(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "")
    .slice(0, 60) || `resto-${Date.now().toString(36)}`;
}

function canTransition(user: User, order: Row, next: OrderStatus): boolean {
  if (user.role === "admin") return true;
  if (user.role === "client") {
    return user.id === order.user_id && next === "annulee" && order.status === "en_attente";
  }
  if (user.role === "restaurateur") {
    const restaurant = one<Row>("SELECT owner_id FROM restaurants WHERE id = ?", [order.restaurant_id]);
    if (!restaurant || restaurant.owner_id !== user.id) return false;
    return ["acceptee", "en_preparation", "prete", "annulee"].includes(next);
  }
  if (user.role === "livreur") {
    const allowed = ["recuperee", "en_livraison", "livree"];
    if (!allowed.includes(next)) return false;
    return order.courier_id === user.id || order.courier_id === null;
  }
  return false;
}

function createOrderCode(): string {
  return `MIH-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
}

/* ------------------------------------------------------------------ */
/* Authentification                                                   */
/* ------------------------------------------------------------------ */

const register: Handler = async ({ body }) => {
  const name = str(body?.name);
  const email = str(body?.email).toLowerCase();
  const password = str(body?.password);
  const role = body?.role === "restaurateur" ? "restaurateur" : "client";
  if (name.length < 2) return fail("Le nom doit contenir au moins 2 caracteres.");
  if (!EMAIL_RE.test(email)) return fail("Adresse e-mail invalide.");
  if (password.length < 6) return fail("Le mot de passe doit contenir au moins 6 caracteres.");
  if (one("SELECT id FROM users WHERE email = ?", [email])) {
    return fail("Cette adresse e-mail est deja utilisee.", 409);
  }
  const { lastId } = run(
    "INSERT INTO users (name, email, phone, password_hash, role, avatar, city, language, theme, created_at) VALUES (?, ?, ?, ?, ?, NULL, ?, 'fr', 'light', ?)",
    [name, email, str(body?.phone) || null, hashPassword(password), role, "Antananarivo", nowIso()],
  );
  const session = createSession(lastId);
  const me = meFor(new Request("http://local/", { headers: { cookie: `mihinana_session=${session.token}` } }));
  return json(me, 201, { "Set-Cookie": session.cookie });
};

const login: Handler = async ({ body }) => {
  const email = str(body?.email).toLowerCase();
  const password = str(body?.password);
  const user = one<Row>("SELECT * FROM users WHERE email = ?", [email]);
  if (!user || !verifyPassword(password, user.password_hash)) {
    return fail("E-mail ou mot de passe incorrect.", 401);
  }
  const session = createSession(user.id);
  return json(
    meFor(new Request("http://local/", { headers: { cookie: `mihinana_session=${session.token}` } })),
    200,
    { "Set-Cookie": session.cookie },
  );
};

const logout: Handler = ({ req }) => {
  const cookie = destroySession(req);
  return json({ ok: true }, 200, { "Set-Cookie": cookie });
};

const updateMe: Handler = ({ req, body }) => {
  const user = currentUser(req);
  if (!user) return fail("Connexion requise.", 401);
  const name = str(body?.name, user.name) || user.name;
  const phone = body?.phone === undefined ? user.phone : str(body?.phone) || null;
  const city = body?.city === undefined ? user.city : str(body?.city) || null;
  const avatar = body?.avatar === undefined ? user.avatar : str(body?.avatar) || null;
  const language = body?.language === "mg" ? "mg" : body?.language === "fr" ? "fr" : user.language;
  const theme = body?.theme === "dark" ? "dark" : body?.theme === "light" ? "light" : user.theme;
  run("UPDATE users SET name = ?, phone = ?, city = ?, avatar = ?, language = ?, theme = ? WHERE id = ?", [
    name,
    phone,
    city,
    avatar,
    language,
    theme,
    user.id,
  ]);
  const updated = one<Row>("SELECT * FROM users WHERE id = ?", [user.id]) ?? user;
  return json({ user: publicUser(updated) });
};

/* ------------------------------------------------------------------ */
/* Restaurants                                                        */
/* ------------------------------------------------------------------ */

const listRestaurants: Handler = ({ req, url }) => {
  const user = currentUser(req);
  const favorites = favoriteSet(user?.id ?? null);
  const q = str(url.searchParams.get("q"));
  const category = str(url.searchParams.get("category"));
  const openOnly = url.searchParams.get("open") === "1";
  const budget = num(url.searchParams.get("budget"), 0);
  const sort = str(url.searchParams.get("sort"), "proximite");
  const mine = url.searchParams.get("mine") === "1";
  const occasion = str(url.searchParams.get("occasion"));
  const ambience = str(url.searchParams.get("ambience"));
  const facility = str(url.searchParams.get("facility"));
  const lat = url.searchParams.get("lat");
  const lng = url.searchParams.get("lng");
  const from = lat && lng ? { lat: num(lat), lng: num(lng) } : null;
  const tagMap = tagsForAll();
  const menuMap = menuNamesByRestaurant();

  const where: string[] = [];
  const params: unknown[] = [];

  if (mine && user) {
    where.push("owner_id = ?");
    params.push(user.id);
  }
  if (category && category !== "Tous") {
    where.push("category = ?");
    params.push(category);
  }
  if (budget > 0) {
    where.push("avg_price <= ?");
    params.push(budget);
  }

  let rows = all<Row>(`SELECT * FROM restaurants ${where.length ? `WHERE ${where.join(" AND ")}` : ""}`, params);
  let restaurants: Searchable[] = rows.map((row) => {
    const tags = tagMap.get(row.id) ?? EMPTY_TAGS;
    const mapped = mapRestaurant(row, { favorites, from, tags });
    return {
      ...mapped,
      menuItems: menuMap.get(row.id) ?? [],
      occasions: tags.occasions,
    };
  });
  if (openOnly) restaurants = restaurants.filter((item) => item.isOpen);
  if (occasion) {
    restaurants = restaurants.filter((item) =>
      (tagMap.get(item.id)?.occasions ?? []).includes(occasion),
    );
  }
  if (ambience) {
    restaurants = restaurants.filter((item) => item.ambiences.includes(ambience));
  }
  if (facility) {
    restaurants = restaurants.filter((item) => item.facilities.includes(facility));
  }

  let searchMeta: SearchMeta | undefined;
  if (q) {
    const outcome = rankRestaurantsByQuery(restaurants, q, { from });
    restaurants = outcome.results;
    searchMeta = outcome.meta;
  } else {
    if (sort === "note") restaurants.sort((a, b) => b.rating - a.rating);
    else if (sort === "prix") restaurants.sort((a, b) => a.avgPrice - b.avgPrice);
    else if (sort === "populaire") restaurants.sort((a, b) => b.reviewsCount - a.reviewsCount);
    else if (sort === "recommande") {
      restaurants = rankRestaurants(restaurants, discoverySignals(user?.id ?? null), {
        tags: tagMap,
        occasion,
        ambience,
        budget,
        moment: currentMealMoment(),
      }).map((entry) => entry.restaurant);
    } else
      restaurants.sort((a, b) => {
        if (a.distanceKm !== undefined && b.distanceKm !== undefined) return a.distanceKm - b.distanceKm;
        return Number(b.featured) - Number(a.featured);
      });
  }

  return json({ restaurants, search: searchMeta });
};

const searchSuggestions: Handler = ({ url }) => {
  const q = str(url.searchParams.get("q"));
  return json({ suggestions: buildSearchSuggestions(searchCandidates(), q) });
};

const getRestaurant: Handler = ({ req, params }) => {
  const row = findRestaurantBySlug(params.slug);
  if (!row) return fail("Restaurant introuvable.", 404);
  const user = currentUser(req);
  const favorites = favoriteSet(user?.id ?? null);
  const reviews = all<Row>(
    `SELECT rev.*, u.name AS user_name, u.avatar AS user_avatar
     FROM reviews rev JOIN users u ON u.id = rev.user_id
     WHERE rev.restaurant_id = ? ${user?.role === "admin" ? "" : "AND rev.hidden = 0"}
     ORDER BY rev.created_at DESC`,
    [row.id],
  ).map(mapReview);

  const includePending = user?.role === "admin" || canManageRestaurant(user, row.owner_id);
  const detail: RestaurantDetail = {
    restaurant: mapRestaurant(row, { favorites, tags: tagsFor(row.id) }),
    menu: menuFor(row.id),
    reviews,
    gallery: galleryFor(row.id, includePending),
    checkins: checkinsFor(row.id),
    spots: spotsFor("WHERE s.restaurant_id = ? AND s.approved = 1 ORDER BY s.created_at DESC LIMIT 24", [
      row.id,
    ]),
    moments: momentRows({
      viewerId: user?.id ?? null,
      restaurantId: row.id,
      includeHidden: Boolean(includePending),
      limit: 12,
    }),
    posts: all<Row>(
      "SELECT * FROM restaurant_posts WHERE restaurant_id = ? ORDER BY created_at DESC LIMIT 12",
      [row.id],
    ).map(mapRestaurantPost),
  };
  return json(detail);
};

const createRestaurant: Handler = ({ req, body }) => {
  const user = currentUser(req);
  if (!hasRole(user, "restaurateur", "admin")) return fail("Compte restaurateur requis.", 403);
  if (user!.role === "restaurateur" && one("SELECT id FROM restaurants WHERE owner_id = ?", [user!.id])) {
    return fail("Vous gerez deja un etablissement.", 409);
  }
  const name = str(body?.name);
  if (name.length < 2) return fail("Le nom de l'etablissement est requis.");
  const lat = num(body?.lat, -18.9072);
  const lng = num(body?.lng, 47.5261);
  const slug = slugify(name);
  if (one("SELECT id FROM restaurants WHERE slug = ?", [slug])) return fail("Ce nom est deja pris.", 409);

  const { lastId } = run(
    `INSERT INTO restaurants (slug, name, description, category, cuisine, phone, address, lat, lng, price_level,
      avg_price, delivery_fee, delivery_min, delivery_max, rating, reviews_count, hours, photos, status,
      featured, promo, owner_id, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 0, ?, '[]', 'a_verifier', 0, NULL, ?, ?)`,
    [
      slug,
      name,
      str(body?.description),
      str(body?.category, "Cuisine malgache") || "Cuisine malgache",
      str(body?.cuisine) || str(body?.category, "Cuisine malgache"),
      str(body?.phone) || null,
      str(body?.address, "Antananarivo") || "Antananarivo",
      lat,
      lng,
      Math.min(4, Math.max(1, Math.round(num(body?.priceLevel, 2)))),
      Math.round(num(body?.avgPrice, 10000)),
      Math.round(num(body?.deliveryFee, 2000)),
      Math.round(num(body?.deliveryMin, 20)),
      Math.round(num(body?.deliveryMax, 35)),
      JSON.stringify({ days: [0, 1, 2, 3, 4, 5, 6], open: "10:00", close: "22:00" }),
      user!.id,
      nowIso(),
    ],
  );
  run("INSERT INTO menu_categories (restaurant_id, name, position) VALUES (?, 'Nos plats', 0)", [lastId]);
  return json({ restaurant: mapRestaurant(one<Row>("SELECT * FROM restaurants WHERE id = ?", [lastId])!) }, 201);
};

const updateRestaurant: Handler = ({ req, params, body }) => {
  const user = currentUser(req);
  const restaurant = one<Row>("SELECT * FROM restaurants WHERE slug = ?", [params.slug]);
  if (!restaurant) return fail("Restaurant introuvable.", 404);
  if (!canManageRestaurant(user, restaurant.owner_id)) return fail("Acces refuse.", 403);

  const hours = body?.hours ? parseHours(JSON.stringify(body.hours)) : parseHours(restaurant.hours);
  const photos = Array.isArray(body?.photos) ? body.photos.filter((item: unknown) => typeof item === "string") : parsePhotos(restaurant.photos);

  run(
    `UPDATE restaurants SET name = ?, description = ?, category = ?, cuisine = ?, phone = ?, address = ?,
      lat = ?, lng = ?, delivery_fee = ?, avg_price = ?, delivery_min = ?, delivery_max = ?,
      hours = ?, photos = ?, status = ?, promo = ?, featured = ? WHERE id = ?`,
    [
      str(body?.name, restaurant.name) || restaurant.name,
      body?.description === undefined ? restaurant.description : str(body?.description),
      str(body?.category, restaurant.category) || restaurant.category,
      str(body?.cuisine, restaurant.cuisine) || restaurant.cuisine,
      body?.phone === undefined ? restaurant.phone : str(body?.phone) || null,
      str(body?.address, restaurant.address) || restaurant.address,
      num(body?.lat, restaurant.lat),
      num(body?.lng, restaurant.lng),
      Math.round(num(body?.deliveryFee, restaurant.delivery_fee)),
      Math.round(num(body?.avgPrice, restaurant.avg_price)),
      Math.round(num(body?.deliveryMin, restaurant.delivery_min)),
      Math.round(num(body?.deliveryMax, restaurant.delivery_max)),
      JSON.stringify(hours),
      JSON.stringify(photos),
      user!.role === "admin" && body?.status ? str(body.status, restaurant.status) : restaurant.status,
      body?.promo === undefined ? restaurant.promo : str(body?.promo) || null,
      user!.role === "admin" && body?.featured !== undefined ? (bool(body.featured) ? 1 : 0) : restaurant.featured,
      restaurant.id,
    ],
  );
  return json({ restaurant: mapRestaurant(one<Row>("SELECT * FROM restaurants WHERE id = ?", [restaurant.id])!) });
};

/* ------------------------------------------------------------------ */
/* Menus                                                              */
/* ------------------------------------------------------------------ */

const createMenuCategory: Handler = ({ req, params, body }) => {
  const user = currentUser(req);
  const restaurant = findRestaurantBySlug(params.slug);
  if (!restaurant) return fail("Restaurant introuvable.", 404);
  if (!canManageRestaurant(user, restaurant.owner_id)) return fail("Acces refuse.", 403);
  const name = str(body?.name);
  if (!name) return fail("Nom de categorie requis.");
  const { lastId } = run(
    "INSERT INTO menu_categories (restaurant_id, name, position) VALUES (?, ?, (SELECT COALESCE(MAX(position), 0) + 1 FROM menu_categories WHERE restaurant_id = ?))",
    [restaurant.id, name, restaurant.id],
  );
  return json({ categoryId: lastId }, 201);
};

const createMenuItem: Handler = ({ req, params, body }) => {
  const user = currentUser(req);
  const restaurant = findRestaurantBySlug(params.slug);
  if (!restaurant) return fail("Restaurant introuvable.", 404);
  if (!canManageRestaurant(user, restaurant.owner_id)) return fail("Acces refuse.", 403);
  const name = str(body?.name);
  const price = Math.round(num(body?.price));
  const categoryId = Math.round(num(body?.categoryId));
  if (!name) return fail("Le nom du plat est requis.");
  if (price <= 0) return fail("Le prix doit etre superieur a 0.");
  if (!one("SELECT id FROM menu_categories WHERE id = ? AND restaurant_id = ?", [categoryId, restaurant.id])) {
    return fail("Categorie de menu invalide.");
  }
  const { lastId } = run(
    `INSERT INTO menu_items (restaurant_id, category_id, name, description, price, photo, available, prep_min, options)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      restaurant.id,
      categoryId,
      name,
      str(body?.description),
      price,
      str(body?.photo) || null,
      body?.available === false ? 0 : 1,
      Math.round(num(body?.prepMin, 15)),
      JSON.stringify(Array.isArray(body?.options) ? body.options : []),
    ],
  );
  return json({ itemId: lastId }, 201);
};

const updateMenuItem: Handler = ({ req, params, body }) => {
  const user = currentUser(req);
  const item = one<Row>("SELECT * FROM menu_items WHERE id = ?", [Number(params.id)]);
  if (!item) return fail("Plat introuvable.", 404);
  const restaurant = one<Row>("SELECT * FROM restaurants WHERE id = ?", [item.restaurant_id])!;
  if (!canManageRestaurant(user, restaurant.owner_id)) return fail("Acces refuse.", 403);
  run("UPDATE menu_items SET name = ?, description = ?, price = ?, available = ?, prep_min = ?, options = ? WHERE id = ?", [
    str(body?.name, item.name) || item.name,
    body?.description === undefined ? item.description : str(body?.description),
    Math.round(num(body?.price, item.price)),
    body?.available === undefined ? item.available : body.available ? 1 : 0,
    Math.round(num(body?.prepMin, item.prep_min)),
    JSON.stringify(Array.isArray(body?.options) ? body.options : parseOptions(item.options)),
    item.id,
  ]);
  return ok();
};

const deleteMenuItem: Handler = ({ req, params }) => {
  const user = currentUser(req);
  const item = one<Row>("SELECT * FROM menu_items WHERE id = ?", [Number(params.id)]);
  if (!item) return fail("Plat introuvable.", 404);
  const restaurant = one<Row>("SELECT * FROM restaurants WHERE id = ?", [item.restaurant_id])!;
  if (!canManageRestaurant(user, restaurant.owner_id)) return fail("Acces refuse.", 403);
  run("DELETE FROM menu_items WHERE id = ?", [item.id]);
  return ok();
};

/* ------------------------------------------------------------------ */
/* Avis                                                               */
/* ------------------------------------------------------------------ */

const createReview: Handler = ({ req, params, body }) => {
  const user = currentUser(req);
  if (!user) return fail("Connexion requise.", 401);
  const restaurant = findRestaurantBySlug(params.slug);
  if (!restaurant) return fail("Restaurant introuvable.", 404);
  const requestedRating = Math.min(5, Math.max(1, Math.round(num(body?.rating, 5))));
  const text = str(body?.text);
  if (text.length < 3) return fail("Votre avis est trop court.");
  const raw = body?.aspects && typeof body.aspects === "object" ? body.aspects : {};
  const clamp = (value: unknown) => Math.min(5, Math.max(0, Math.round(num(value))));
  const aspects = {
    food: clamp(raw.food) || requestedRating,
    service: clamp(raw.service) || requestedRating,
    ambience: clamp(raw.ambience) || requestedRating,
    decor: clamp(raw.decor) || requestedRating,
    value: clamp(raw.value) || requestedRating,
    cleanliness: clamp(raw.cleanliness) || requestedRating,
  };
  const rating = Math.min(
    5,
    Math.max(
      1,
      Math.round(
        (aspects.food +
          aspects.service +
          aspects.ambience +
          aspects.decor +
          aspects.value +
          aspects.cleanliness) /
          6,
      ),
    ),
  );
  const { lastId } = run(
    `INSERT INTO reviews (restaurant_id, user_id, rating, text, food, service, ambience, decor, value,
       cleanliness, created_at, hidden) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0)`,
    [
      restaurant.id,
      user.id,
      rating,
      text,
      aspects.food,
      aspects.service,
      aspects.ambience,
      aspects.decor,
      aspects.value,
      aspects.cleanliness,
      nowIso(),
    ],
  );
  run(
    `UPDATE restaurants SET
       rating = ROUND((SELECT AVG(rating) FROM reviews WHERE restaurant_id = ? AND hidden = 0), 1),
       reviews_count = (SELECT COUNT(*) FROM reviews WHERE restaurant_id = ? AND hidden = 0)
     WHERE id = ?`,
    [restaurant.id, restaurant.id, restaurant.id],
  );
  return json({ reviewId: lastId }, 201);
};

const moderateReview: Handler = ({ req, params, body }) => {
  const user = currentUser(req);
  const review = one<Row>("SELECT * FROM reviews WHERE id = ?", [Number(params.id)]);
  if (!review) return fail("Avis introuvable.", 404);
  const restaurant = one<Row>("SELECT * FROM restaurants WHERE id = ?", [review.restaurant_id])!;
  if (!canManageRestaurant(user, restaurant.owner_id)) return fail("Acces refuse.", 403);
  run("UPDATE reviews SET hidden = ? WHERE id = ?", [bool(body?.hidden) ? 1 : 0, review.id]);
  run(
    `UPDATE restaurants SET
       rating = COALESCE(ROUND((SELECT AVG(rating) FROM reviews WHERE restaurant_id = ? AND hidden = 0), 1), 0),
       reviews_count = (SELECT COUNT(*) FROM reviews WHERE restaurant_id = ? AND hidden = 0)
     WHERE id = ?`,
    [restaurant.id, restaurant.id, restaurant.id],
  );
  return ok();
};

/* ------------------------------------------------------------------ */
/* Favoris                                                            */
/* ------------------------------------------------------------------ */

const toggleFavorite: Handler = ({ req, params }) => {
  const user = currentUser(req);
  if (!user) return fail("Connexion requise.", 401);
  const restaurant = findRestaurantBySlug(params.slug);
  if (!restaurant) return fail("Restaurant introuvable.", 404);
  const existing = one("SELECT 1 FROM favorites WHERE user_id = ? AND restaurant_id = ?", [user.id, restaurant.id]);
  if (existing) {
    run("DELETE FROM favorites WHERE user_id = ? AND restaurant_id = ?", [user.id, restaurant.id]);
  } else {
    run("INSERT INTO favorites (user_id, restaurant_id) VALUES (?, ?)", [user.id, restaurant.id]);
    track(restaurant.id, "favorite");
  }
  return json({ favorite: !existing });
};

/* ------------------------------------------------------------------ */
/* Communaute                                                         */
/* ------------------------------------------------------------------ */

function mapRestaurantPost(row: Row): RestaurantPost {
  return {
    id: row.id,
    restaurantId: row.restaurant_id,
    text: row.text,
    photo: row.photo ?? null,
    likes: row.likes ?? 0,
    comments: row.comments ?? 0,
    createdAt: row.created_at,
  };
}

function mapPost(row: Row, userId: number | null): Post {
  const comments = all<Row>(
    `SELECT c.*, u.name AS user_name, u.avatar AS user_avatar
     FROM comments c JOIN users u ON u.id = c.user_id WHERE c.post_id = ? ORDER BY c.created_at`,
    [row.id],
  ).map(
    (comment): Comment => ({
      id: comment.id,
      postId: comment.post_id,
      userId: comment.user_id,
      userName: comment.user_name,
      userAvatar: comment.user_avatar,
      text: comment.text,
      createdAt: comment.created_at,
    }),
  );
  return {
    id: row.id,
    userId: row.user_id,
    userName: row.user_name,
    userAvatar: row.user_avatar,
    restaurantId: row.restaurant_id,
    restaurantName: row.restaurant_name,
    restaurantSlug: row.restaurant_slug ?? null,
    text: row.text,
    photo: row.photo,
    createdAt: row.created_at,
    likes: row.likes,
    liked: Boolean(row.liked),
    comments,
  };
}

const listFeed: Handler = ({ req, url }) => {
  const user = currentUser(req);
  const scope = str(url.searchParams.get("scope"), "all");
  const where: string[] = [];
  const params: unknown[] = [];
  let join = "";
  if (scope === "following" && user) {
    join = "JOIN follows f ON f.following_id = p.user_id AND f.follower_id = ?";
    params.push(user.id);
  }
  if (scope === "mine" && user) {
    where.push("p.user_id = ?");
    params.push(user.id);
  }
  const rows = all<Row>(
    `SELECT p.*, u.name AS user_name, u.avatar AS user_avatar, r.name AS restaurant_name,
       r.slug AS restaurant_slug,
       (SELECT COUNT(*) FROM post_likes pl WHERE pl.post_id = p.id) AS likes,
       EXISTS(SELECT 1 FROM post_likes pl WHERE pl.post_id = p.id AND pl.user_id = ?) AS liked
     FROM posts p JOIN users u ON u.id = p.user_id
     LEFT JOIN restaurants r ON r.id = p.restaurant_id
     ${join}
     ${where.length ? `WHERE ${where.join(" AND ")}` : ""}
     ORDER BY p.created_at DESC LIMIT 50`,
    [user?.id ?? -1, ...params],
  );
  return json({ posts: rows.map((row) => mapPost(row, user?.id ?? null)) });
};

const createPost: Handler = ({ req, body }) => {
  const user = currentUser(req);
  if (!user) return fail("Connexion requise.", 401);
  const text = str(body?.text);
  const photo = str(body?.photo) || null;
  if (!text && !photo) return fail("Ajoutez un texte ou une photo.");
  let restaurantId: number | null = null;
  const slug = str(body?.restaurantSlug);
  if (slug) {
    const restaurant = findRestaurantBySlug(slug);
    if (restaurant) restaurantId = restaurant.id;
  }
  const { lastId } = run(
    "INSERT INTO posts (user_id, restaurant_id, text, photo, created_at) VALUES (?, ?, ?, ?, ?)",
    [user.id, restaurantId, text, photo, nowIso()],
  );
  const row = one<Row>(
    `SELECT p.*, u.name AS user_name, u.avatar AS user_avatar, r.name AS restaurant_name,
       r.slug AS restaurant_slug, 0 AS likes, 0 AS liked
     FROM posts p JOIN users u ON u.id = p.user_id LEFT JOIN restaurants r ON r.id = p.restaurant_id
     WHERE p.id = ?`,
    [lastId],
  )!;
  return json({ post: mapPost(row, user.id) }, 201);
};

const togglePostLike: Handler = ({ req, params }) => {
  const user = currentUser(req);
  if (!user) return fail("Connexion requise.", 401);
  const postId = Number(params.id);
  if (!one("SELECT id FROM posts WHERE id = ?", [postId])) return fail("Publication introuvable.", 404);
  const existing = one("SELECT 1 FROM post_likes WHERE post_id = ? AND user_id = ?", [postId, user.id]);
  if (existing) run("DELETE FROM post_likes WHERE post_id = ? AND user_id = ?", [postId, user.id]);
  else run("INSERT INTO post_likes (post_id, user_id) VALUES (?, ?)", [postId, user.id]);
  const count = one<{ total: number }>("SELECT COUNT(*) AS total FROM post_likes WHERE post_id = ?", [postId])!;
  return json({ liked: !existing, likes: count.total });
};

const createComment: Handler = ({ req, params, body }) => {
  const user = currentUser(req);
  if (!user) return fail("Connexion requise.", 401);
  const postId = Number(params.id);
  if (!one("SELECT id FROM posts WHERE id = ?", [postId])) return fail("Publication introuvable.", 404);
  const text = str(body?.text);
  if (!text) return fail("Commentaire vide.");
  run("INSERT INTO comments (post_id, user_id, text, created_at) VALUES (?, ?, ?, ?)", [
    postId,
    user.id,
    text,
    nowIso(),
  ]);
  const row = one<Row>(
    `SELECT p.*, u.name AS user_name, u.avatar AS user_avatar, r.name AS restaurant_name,
       r.slug AS restaurant_slug,
       (SELECT COUNT(*) FROM post_likes pl WHERE pl.post_id = p.id) AS likes,
       EXISTS(SELECT 1 FROM post_likes pl WHERE pl.post_id = p.id AND pl.user_id = ?) AS liked
     FROM posts p JOIN users u ON u.id = p.user_id LEFT JOIN restaurants r ON r.id = p.restaurant_id
     WHERE p.id = ?`,
    [user.id, postId],
  )!;
  return json({ post: mapPost(row, user.id) }, 201);
};

const toggleFollow: Handler = ({ req, params }) => {
  const user = currentUser(req);
  if (!user) return fail("Connexion requise.", 401);
  const targetId = Number(params.id);
  if (targetId === user.id) return fail("Vous ne pouvez pas vous suivre vous-meme.");
  if (!one("SELECT id FROM users WHERE id = ?", [targetId])) return fail("Utilisateur introuvable.", 404);
  const existing = one("SELECT 1 FROM follows WHERE follower_id = ? AND following_id = ?", [user.id, targetId]);
  if (existing) run("DELETE FROM follows WHERE follower_id = ? AND following_id = ?", [user.id, targetId]);
  else run("INSERT INTO follows (follower_id, following_id) VALUES (?, ?)", [user.id, targetId]);
  return json({ following: !existing });
};

const listTopContributors: Handler = () => {
  const rows = all<Row>(
    `SELECT u.id, u.name, u.avatar,
       (SELECT COUNT(*) FROM posts p WHERE p.user_id = u.id) AS posts,
       (SELECT COUNT(*) FROM reviews r WHERE r.user_id = u.id) AS reviews,
       (SELECT COUNT(*) FROM follows f WHERE f.following_id = u.id) AS followers
     FROM users u ORDER BY (posts * 2 + reviews) DESC, followers DESC LIMIT 8`,
  );
  return json({
    contributors: rows.map((row) => ({
      id: row.id,
      name: row.name,
      avatar: row.avatar,
      posts: row.posts,
      reviews: row.reviews,
      followers: row.followers,
      score: row.posts * 2 + row.reviews,
    })),
  });
};

/* ------------------------------------------------------------------ */
/* Adresses                                                           */
/* ------------------------------------------------------------------ */

const listAddresses: Handler = ({ req }) => {
  const user = currentUser(req);
  if (!user) return fail("Connexion requise.", 401);
  const rows = all<Row>("SELECT * FROM addresses WHERE user_id = ? ORDER BY id DESC", [user.id]);
  return json({
    addresses: rows.map(
      (row): Address => ({ id: row.id, label: row.label, line: row.line, lat: row.lat, lng: row.lng }),
    ),
  });
};

const createAddress: Handler = ({ req, body }) => {
  const user = currentUser(req);
  if (!user) return fail("Connexion requise.", 401);
  const label = str(body?.label);
  const line = str(body?.line);
  if (!label || !line) return fail("Libelle et adresse requis.");
  run("INSERT INTO addresses (user_id, label, line, lat, lng) VALUES (?, ?, ?, ?, ?)", [
    user.id,
    label,
    line,
    num(body?.lat, -18.9072),
    num(body?.lng, 47.5261),
  ]);
  return ok();
};

const deleteAddress: Handler = ({ req, params }) => {
  const user = currentUser(req);
  if (!user) return fail("Connexion requise.", 401);
  run("DELETE FROM addresses WHERE id = ? AND user_id = ?", [Number(params.id), user.id]);
  return ok();
};

/* ------------------------------------------------------------------ */
/* Promotions                                                         */
/* ------------------------------------------------------------------ */

const validatePromotion: Handler = ({ body }) => {
  const code = str(body?.code).toUpperCase();
  const subtotal = num(body?.subtotal);
  const restaurantId = num(body?.restaurantId);
  const promotion = one<Row>("SELECT * FROM promotions WHERE UPPER(code) = ? AND active = 1", [code]);
  if (!promotion) return fail("Code promotionnel invalide.");
  if (promotion.restaurant_id && Number(promotion.restaurant_id) !== restaurantId) {
    return fail("Ce code n'est pas valide pour ce restaurant.");
  }
  const discount = Math.round((subtotal * promotion.percent) / 100);
  return json({ code: promotion.code, percent: promotion.percent, label: promotion.label, discount });
};

/* ------------------------------------------------------------------ */
/* Commandes                                                          */
/* ------------------------------------------------------------------ */

const listOrders: Handler = ({ req, url }) => {
  const user = currentUser(req);
  if (!user) return fail("Connexion requise.", 401);
  const scope = str(url.searchParams.get("scope"), "mine");
  let rows: Row[];
  if (user.role === "admin" && scope === "all") {
    rows = all<Row>(`${ORDER_SELECT} ORDER BY o.created_at DESC LIMIT 100`);
  } else if (user.role === "restaurateur" && scope === "restaurant") {
    rows = all<Row>(
      `${ORDER_SELECT} WHERE r.owner_id = ? ORDER BY o.created_at DESC LIMIT 100`,
      [user.id],
    );
  } else if (user.role === "livreur" && scope === "courier") {
    rows = all<Row>(
      `${ORDER_SELECT} WHERE (o.courier_id = ? OR (o.status = 'prete' AND o.courier_id IS NULL))
        ORDER BY o.created_at DESC LIMIT 100`,
      [user.id],
    );
  } else {
    rows = all<Row>(`${ORDER_SELECT} WHERE o.user_id = ? ORDER BY o.created_at DESC LIMIT 100`, [user.id]);
  }
  return json({ orders: rows.map(mapOrder) });
};

const getOrder: Handler = ({ req, params }) => {
  const user = currentUser(req);
  if (!user) return fail("Connexion requise.", 401);
  const row = one<Row>(`${ORDER_SELECT} WHERE o.code = ?`, [params.code]);
  if (!row) return fail("Commande introuvable.", 404);
  const owned =
    row.user_id === user.id ||
    row.courier_id === user.id ||
    user.role === "admin" ||
    (user.role === "restaurateur" &&
      one("SELECT 1 FROM restaurants WHERE id = ? AND owner_id = ?", [row.restaurant_id, user.id]));
  if (!owned) return fail("Acces refuse.", 403);
  return json({ order: mapOrder(row) });
};

const createOrder: Handler = async ({ req, body }) => {
  const user = currentUser(req);
  if (!user) return fail("Connexion requise.", 401);
  const slug = str(body?.restaurantSlug);
  const restaurant = findRestaurantBySlug(slug);
  if (!restaurant) return fail("Restaurant introuvable.", 404);
  const address = str(body?.address);
  if (!address) return fail("Adresse de livraison requise.");
  const items = Array.isArray(body?.items) ? body.items : [];
  if (!items.length) return fail("Votre panier est vide.");

  const lines: { name: string; qty: number; unitPrice: number; optionsText: string | null }[] = [];
  let subtotal = 0;
  for (const raw of items) {
    const item = one<Row>("SELECT * FROM menu_items WHERE id = ? AND restaurant_id = ?", [
      Math.round(num(raw?.itemId)),
      restaurant.id,
    ]);
    if (!item) return fail("Un plat du panier n'est plus disponible.");
    if (!item.available) return fail(`${item.name} n'est pas disponible actuellement.`);
    const qty = Math.max(1, Math.min(20, Math.round(num(raw?.qty, 1))));
    const options = parseOptions(item.options);
    const selections: number[] = Array.isArray(raw?.choices) ? raw.choices.map((value: unknown) => Math.round(num(value))) : [];
    const labels: string[] = [];
    let extra = 0;
    options.forEach((option, optionIndex) => {
      const choiceIndex = selections[optionIndex];
      if (choiceIndex === undefined) return;
      const choice = option.choices[choiceIndex];
      if (!choice) return;
      labels.push(choice.label);
      extra += choice.extra;
    });
    const unitPrice = item.price + extra;
    subtotal += unitPrice * qty;
    lines.push({ name: item.name, qty, unitPrice, optionsText: labels.length ? labels.join(", ") : null });
  }

  const promoCode = str(body?.promo).toUpperCase();
  let discount = 0;
  if (promoCode) {
    const promotion = one<Row>("SELECT * FROM promotions WHERE UPPER(code) = ? AND active = 1", [promoCode]);
    if (!promotion) return fail("Code promotionnel invalide.");
    if (promotion.restaurant_id && Number(promotion.restaurant_id) !== restaurant.id) {
      return fail("Ce code n'est pas valide pour ce restaurant.");
    }
    discount = Math.round((subtotal * promotion.percent) / 100);
  }

  const deliveryFee = restaurant.delivery_fee;
  const total = Math.max(0, subtotal + deliveryFee - discount);
  const paymentMethod = ["mvola", "orange_money", "airtel_money", "livraison"].includes(str(body?.paymentMethod))
    ? str(body?.paymentMethod)
    : "livraison";
  const code = createOrderCode();
  const now = nowIso();
  const { lastId } = run(
    `INSERT INTO orders (code, user_id, restaurant_id, courier_id, address, lat, lng, subtotal, delivery_fee,
      discount, total, payment_method, payment_status, status, notes, created_at, updated_at)
     VALUES (?, ?, ?, NULL, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'en_attente', ?, ?, ?)`,
    [
      code,
      user.id,
      restaurant.id,
      address,
      num(body?.lat, restaurant.lat),
      num(body?.lng, restaurant.lng),
      subtotal,
      deliveryFee,
      discount,
      total,
      paymentMethod,
      paymentMethod === "livraison" ? "en_attente" : "confirme",
      str(body?.notes) || null,
      now,
      now,
    ],
  );
  for (const line of lines) {
    run(
      "INSERT INTO order_items (order_id, name, qty, unit_price, options_text) VALUES (?, ?, ?, ?, ?)",
      [lastId, line.name, line.qty, line.unitPrice, line.optionsText],
    );
  }
  track(restaurant.id, "order");
  const row = one<Row>(`${ORDER_SELECT} WHERE o.id = ?`, [lastId])!;
  return json({ order: mapOrder(row) }, 201);
};

const updateOrderStatus: Handler = ({ req, params, body }) => {
  const user = currentUser(req);
  if (!user) return fail("Connexion requise.", 401);
  const order = one<Row>("SELECT * FROM orders WHERE id = ?", [Number(params.id)]);
  if (!order) return fail("Commande introuvable.", 404);
  const next = str(body?.status) as OrderStatus;
  if (!canTransition(user, order, next)) return fail("Transition non autorisee.", 403);

  if (user.role === "livreur" && !order.courier_id && next !== "annulee") {
    run("UPDATE orders SET courier_id = ?, status = ?, updated_at = ? WHERE id = ?", [
      user.id,
      next,
      nowIso(),
      order.id,
    ]);
  } else {
    run("UPDATE orders SET status = ?, updated_at = ? WHERE id = ?", [next, nowIso(), order.id]);
  }
  if (next === "livree") {
    run("UPDATE orders SET payment_status = 'confirme' WHERE id = ? AND payment_method = 'livraison'", [order.id]);
  }
  const row = one<Row>(`${ORDER_SELECT} WHERE o.id = ?`, [order.id])!;
  return json({ order: mapOrder(row) });
};

/* ------------------------------------------------------------------ */
/* Console restaurateur                                               */
/* ------------------------------------------------------------------ */

const consoleOverview: Handler = ({ req }) => {
  const user = currentUser(req);
  if (!hasRole(user, "restaurateur", "admin")) return fail("Acces reserve aux restaurateurs.", 403);
  const restaurant =
    user!.role === "admin"
      ? one<Row>("SELECT * FROM restaurants ORDER BY id LIMIT 1")
      : one<Row>("SELECT * FROM restaurants WHERE owner_id = ?", [user!.id]);
  if (!restaurant) return json({ restaurant: null, menu: [], orders: [], stats: null, promotions: [] });

  const orders = all<Row>(
    `${ORDER_SELECT} WHERE o.restaurant_id = ? ORDER BY o.created_at DESC LIMIT 60`,
    [restaurant.id],
  ).map(mapOrder);
  const revenueRow = one<{ total: number }>(
    "SELECT COALESCE(SUM(total), 0) AS total FROM orders WHERE restaurant_id = ? AND status = 'livree'",
    [restaurant.id],
  )!;
  const countRow = one<{ total: number }>("SELECT COUNT(*) AS total FROM orders WHERE restaurant_id = ?", [
    restaurant.id,
  ])!;
  const promotions = all<Row>("SELECT * FROM promotions WHERE restaurant_id = ? ORDER BY id DESC", [
    restaurant.id,
  ]).map(
    (row): Promotion => ({
      id: row.id,
      restaurantId: row.restaurant_id,
      restaurantName: null,
      code: row.code,
      label: row.label,
      percent: row.percent,
      active: Boolean(row.active),
    }),
  );

  const viewRows = all<Row>(
    "SELECT kind, COUNT(*) AS total FROM restaurant_views WHERE restaurant_id = ? GROUP BY kind",
    [restaurant.id],
  );
  const viewCounts: Record<string, number> = {};
  for (const row of viewRows) viewCounts[row.kind] = row.total;
  const favoriteCount = one<{ total: number }>(
    "SELECT COUNT(*) AS total FROM favorites WHERE restaurant_id = ?",
    [restaurant.id],
  )!.total;
  const visibility: VisibilityStats = {
    views: viewCounts.view ?? 0,
    galleryViews: viewCounts.gallery ?? 0,
    menuClicks: viewCounts.menu ?? 0,
    directions: viewCounts.directions ?? 0,
    favorites: favoriteCount,
    orders: countRow.total,
    interactions: favoriteCount + (viewCounts.share ?? 0) + (viewCounts.interaction ?? 0),
  };
  const adCampaigns = adCampaignRows("WHERE c.restaurant_id = ? ORDER BY c.id DESC", [restaurant.id]);
  const sponsoredTotals: AdStats = {
    impressions: 0,
    clicks: 0,
    ctr: 0,
    spent: 0,
    favorites: 0,
    directions: 0,
    menuClicks: 0,
    orders: 0,
  };
  for (const campaign of adCampaigns) {
    sponsoredTotals.impressions += campaign.stats.impressions;
    sponsoredTotals.clicks += campaign.stats.clicks;
    sponsoredTotals.spent += campaign.stats.spent;
    sponsoredTotals.favorites += campaign.stats.favorites;
    sponsoredTotals.directions += campaign.stats.directions;
    sponsoredTotals.menuClicks += campaign.stats.menuClicks;
    sponsoredTotals.orders += campaign.stats.orders;
  }
  sponsoredTotals.ctr = sponsoredTotals.impressions
    ? Number(((sponsoredTotals.clicks / sponsoredTotals.impressions) * 100).toFixed(1))
    : 0;
  const reservations = all<Row>(`${RESERVATION_SELECT} WHERE rv.restaurant_id = ? ORDER BY rv.created_at DESC LIMIT 40`, [
    restaurant.id,
  ]).map(mapReservation);

  return json({
    restaurant: mapRestaurant(restaurant, { tags: tagsFor(restaurant.id) }),
    menu: menuFor(restaurant.id),
    orders,
    promotions,
    gallery: galleryFor(restaurant.id, true),
    spots: spotsFor("WHERE s.restaurant_id = ? ORDER BY s.created_at DESC", [restaurant.id]),
    visibility,
    adCampaigns,
    adStats: { organic: visibility, sponsored: sponsoredTotals },
    reservations,
    stats: {
      orders: countRow.total,
      revenue: revenueRow.total,
      pending: orders.filter((order) => order.status === "en_attente").length,
      averageBasket: countRow.total ? Math.round(revenueRow.total / countRow.total) : 0,
      rating: restaurant.rating,
      reviewsCount: restaurant.reviews_count,
    },
  });
};

const createPromotion: Handler = ({ req, body }) => {
  const user = currentUser(req);
  if (!hasRole(user, "restaurateur", "admin")) return fail("Acces refuse.", 403);
  const restaurant =
    user!.role === "admin"
      ? null
      : one<Row>("SELECT * FROM restaurants WHERE owner_id = ?", [user!.id]);
  const code = str(body?.code).toUpperCase().replace(/\s+/g, "");
  const percent = Math.min(90, Math.max(1, Math.round(num(body?.percent, 10))));
  if (code.length < 3) return fail("Le code doit contenir au moins 3 caracteres.");
  if (one("SELECT id FROM promotions WHERE UPPER(code) = ?", [code])) return fail("Ce code existe deja.", 409);
  run("INSERT INTO promotions (restaurant_id, code, label, percent, active) VALUES (?, ?, ?, ?, 1)", [
    restaurant?.id ?? (num(body?.restaurantId) || null),
    code,
    str(body?.label) || `${percent}% de reduction`,
    percent,
  ]);
  return json({ code, percent }, 201);
};

const updatePromotion: Handler = ({ req, params, body }) => {
  const user = currentUser(req);
  if (!hasRole(user, "restaurateur", "admin")) return fail("Acces refuse.", 403);
  const promotion = one<Row>("SELECT * FROM promotions WHERE id = ?", [Number(params.id)]);
  if (!promotion) return fail("Promotion introuvable.", 404);
  if (user!.role !== "admin") {
    const restaurant = one<Row>("SELECT owner_id FROM restaurants WHERE id = ?", [promotion.restaurant_id]);
    if (!restaurant || restaurant.owner_id !== user!.id) return fail("Acces refuse.", 403);
  }
  run("UPDATE promotions SET active = ? WHERE id = ?", [bool(body?.active) ? 1 : 0, promotion.id]);
  return ok();
};

/* ------------------------------------------------------------------ */
/* Administration                                                     */
/* ------------------------------------------------------------------ */

function computeStats(): Stats {
  const users = one<{ total: number }>("SELECT COUNT(*) AS total FROM users")!.total;
  const restaurants = one<{ total: number }>("SELECT COUNT(*) AS total FROM restaurants")!.total;
  const couriers = one<{ total: number }>("SELECT COUNT(*) AS total FROM couriers")!.total;
  const orders = one<{ total: number }>("SELECT COUNT(*) AS total FROM orders")!.total;
  const revenue = one<{ total: number }>(
    "SELECT COALESCE(SUM(total), 0) AS total FROM orders WHERE status = 'livree'",
  )!.total;
  const pending = one<{ total: number }>(
    "SELECT COUNT(*) AS total FROM orders WHERE status IN ('en_attente','acceptee','en_preparation','prete','recuperee','en_livraison')",
  )!.total;
  const cancelled = one<{ total: number }>(
    "SELECT COUNT(*) AS total FROM orders WHERE status = 'annulee'",
  )!.total;
  return {
    users,
    restaurants,
    couriers,
    orders,
    revenue,
    commission: Math.round(revenue * 0.1),
    pending,
    cancelled,
    averageBasket: orders ? Math.round(revenue / orders) : 0,
  };
}

const adminOverview: Handler = ({ req }) => {
  const user = currentUser(req);
  if (!hasRole(user, "admin")) return fail("Acces reserve aux administrateurs.", 403);
  const users = all<Row>("SELECT * FROM users ORDER BY created_at").map(publicUser);
  const restaurants = all<Row>(
    `SELECT r.*, u.name AS owner_name FROM restaurants r LEFT JOIN users u ON u.id = r.owner_id ORDER BY r.id`,
  ).map((row) => ({ ...mapRestaurant(row), ownerName: row.owner_name ?? null }));
  const couriers = all<Row>(
    `SELECT c.user_id, u.name, u.email, c.vehicle, c.available, c.verified,
       (SELECT COUNT(*) FROM orders o WHERE o.courier_id = c.user_id AND o.status = 'livree') AS deliveries
     FROM couriers c JOIN users u ON u.id = c.user_id ORDER BY c.user_id`,
  ).map((row) => ({
    userId: row.user_id,
    name: row.name,
    email: row.email,
    vehicle: row.vehicle,
    available: Boolean(row.available),
    verified: Boolean(row.verified),
    deliveries: row.deliveries,
  }));
  const reviews = all<Row>(
    `SELECT rev.*, u.name AS user_name, u.avatar AS user_avatar, r.name AS restaurant_name
     FROM reviews rev JOIN users u ON u.id = rev.user_id JOIN restaurants r ON r.id = rev.restaurant_id
     ORDER BY rev.created_at DESC LIMIT 60`,
  ).map((row) => ({ ...mapReview(row), restaurantName: row.restaurant_name }));
  const orders = all<Row>(`${ORDER_SELECT} ORDER BY o.created_at DESC LIMIT 60`).map(mapOrder);
  const promotions = all<Row>(
    `SELECT p.*, r.name AS restaurant_name FROM promotions p
     LEFT JOIN restaurants r ON r.id = p.restaurant_id ORDER BY p.id`,
  ).map(
    (row): Promotion => ({
      id: row.id,
      restaurantId: row.restaurant_id,
      restaurantName: row.restaurant_name ?? null,
      code: row.code,
      label: row.label,
      percent: row.percent,
      active: Boolean(row.active),
    }),
  );

  const pendingPhotos = all<Row>(
    `SELECT g.*, u.name AS author_name FROM restaurant_gallery g
     LEFT JOIN users u ON u.id = g.author_id
     WHERE g.approved = 0 ORDER BY g.created_at DESC LIMIT 60`,
  ).map(mapGalleryPhoto);
  const pendingSpots = spotsFor("WHERE s.approved = 0 ORDER BY s.created_at DESC LIMIT 60");
  const reports = all<Row>(
    `SELECT c.*, u.name AS reporter_name FROM content_reports c
     LEFT JOIN users u ON u.id = c.user_id
     WHERE c.resolved = 0 ORDER BY c.created_at DESC LIMIT 60`,
  ).map(
    (row): ContentReport => ({
      id: row.id,
      kind: row.kind,
      targetId: row.target_id,
      reason: row.reason,
      reporterName: row.reporter_name ?? null,
      resolved: Boolean(row.resolved),
      createdAt: row.created_at,
    }),
  );

  const advertisers = listAdvertisers();
  const adCampaigns = adCampaignRows("ORDER BY c.id DESC");
  const adPricingData = adPricing();
  const adTotals = {
    advertisers: advertisers.length,
    active: adCampaigns.filter((campaign) => campaign.status === "active").length,
    budget: adCampaigns.reduce((sum, campaign) => sum + campaign.budget, 0),
    spent: adCampaigns.reduce((sum, campaign) => sum + campaign.stats.spent, 0),
    impressions: adCampaigns.reduce((sum, campaign) => sum + campaign.stats.impressions, 0),
    clicks: adCampaigns.reduce((sum, campaign) => sum + campaign.stats.clicks, 0),
    paid: adCampaigns.filter((campaign) => campaign.paid).length,
  };

  return json({
    stats: computeStats(),
    users,
    restaurants,
    couriers,
    reviews,
    orders,
    promotions,
    pendingPhotos,
    pendingSpots,
    reports,
    advertisers,
    adCampaigns,
    adPricing: adPricingData,
    adTotals,
    professionalSubscriptions: professionalSubscriptions(),
  });
};

const adminUpdateUser: Handler = ({ req, params, body }) => {
  const user = currentUser(req);
  if (!hasRole(user, "admin")) return fail("Acces refuse.", 403);
  const targetId = Number(params.id);
  if (targetId === user!.id) return fail("Vous ne pouvez pas modifier votre propre role.");
  const role = str(body?.role) as Role;
  if (!["client", "restaurateur", "admin", "livreur"].includes(role)) return fail("Role invalide.");
  run("UPDATE users SET role = ? WHERE id = ?", [role, targetId]);
  if (role === "livreur") run("INSERT OR IGNORE INTO couriers (user_id) VALUES (?)", [targetId]);
  return ok();
};

const adminUpdateRestaurantStatus: Handler = ({ req, params, body }) => {
  const user = currentUser(req);
  if (!hasRole(user, "admin")) return fail("Acces refuse.", 403);
  const status = str(body?.status);
  if (!["non_verifie", "a_verifier", "verifie", "ferme"].includes(status)) return fail("Statut invalide.");
  run("UPDATE restaurants SET status = ? WHERE id = ?", [status, Number(params.id)]);
  return ok();
};

const adminVerifyCourier: Handler = ({ req, params, body }) => {
  const user = currentUser(req);
  if (!hasRole(user, "admin")) return fail("Acces refuse.", 403);
  run("UPDATE couriers SET verified = ? WHERE user_id = ?", [bool(body?.verified) ? 1 : 0, Number(params.id)]);
  return ok();
};

/* ------------------------------------------------------------------ */
/* Livreur                                                            */
/* ------------------------------------------------------------------ */

const courierAvailability: Handler = ({ req, body }) => {
  const user = currentUser(req);
  if (!hasRole(user, "livreur")) return fail("Compte livreur requis.", 403);
  run("INSERT OR IGNORE INTO couriers (user_id) VALUES (?)", [user!.id]);
  run("UPDATE couriers SET available = ?, vehicle = ? WHERE user_id = ?", [
    bool(body?.available) ? 1 : 0,
    str(body?.vehicle) || "moto",
    user!.id,
  ]);
  return json({ available: bool(body?.available) });
};

const courierStats: Handler = ({ req }) => {
  const user = currentUser(req);
  if (!hasRole(user, "livreur")) return fail("Compte livreur requis.", 403);
  const deliveries = one<{ total: number }>(
    "SELECT COUNT(*) AS total FROM orders WHERE courier_id = ? AND status = 'livree'",
    [user!.id],
  )!.total;
  const active = all<Row>(`${ORDER_SELECT} WHERE o.courier_id = ? AND o.status NOT IN ('livree','annulee')`, [
    user!.id,
  ]).map(mapOrder);
  const earnings = active.reduce((sum, order) => sum + Math.round(order.deliveryFee * 0.8), 0) + deliveries * 2000;
    return json({ deliveries, active, earnings });
};

/* ------------------------------------------------------------------ */
/* Galerie photo, spots et moments                                    */
/* ------------------------------------------------------------------ */

const addGalleryPhoto: Handler = ({ req, params, body }) => {
  const user = currentUser(req);
  if (!user) return fail("Connexion requise.", 401);
  const restaurant = findRestaurantBySlug(params.slug);
  if (!restaurant) return fail("Restaurant introuvable.", 404);
  const url = str(body?.url);
  if (!url) return fail("Choisissez une photo.");
  const requested = str(body?.category, "interieur");
  const category = GALLERY_SECTIONS.some((section) => section.key === requested)
    ? requested
    : "interieur";
  const owner = canManageRestaurant(user, restaurant.owner_id);
  const { lastId } = run(
    `INSERT INTO restaurant_gallery (restaurant_id, category, url, caption, author_id, source, approved, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      restaurant.id,
      category,
      url,
      str(body?.caption) || null,
      user.id,
      owner ? "restaurant" : "communaute",
      owner ? 1 : 0,
      nowIso(),
    ],
  );
  if (!owner) awardBadge(user.id, "Photographe");
  const row = one<Row>(
    `SELECT g.*, u.name AS author_name FROM restaurant_gallery g
     LEFT JOIN users u ON u.id = g.author_id WHERE g.id = ?`,
    [lastId],
  )!;
  return json({ photo: mapGalleryPhoto(row) }, 201);
};

const deleteGalleryPhoto: Handler = ({ req, params }) => {
  const user = currentUser(req);
  if (!user) return fail("Connexion requise.", 401);
  const photo = one<Row>(
    `SELECT g.*, r.owner_id FROM restaurant_gallery g
     JOIN restaurants r ON r.id = g.restaurant_id WHERE g.id = ?`,
    [Number(params.id)],
  );
  if (!photo) return fail("Photo introuvable.", 404);
  if (!canManageRestaurant(user, photo.owner_id) && photo.author_id !== user.id) {
    return fail("Acces refuse.", 403);
  }
  run("DELETE FROM restaurant_gallery WHERE id = ?", [photo.id]);
  return ok();
};

const moderateGalleryPhoto: Handler = ({ req, params, body }) => {
  const user = currentUser(req);
  if (!hasRole(user, "admin")) return fail("Acces refuse.", 403);
  const photo = one<Row>("SELECT * FROM restaurant_gallery WHERE id = ?", [Number(params.id)]);
  if (!photo) return fail("Photo introuvable.", 404);
  if (bool(body?.approved)) {
    run("UPDATE restaurant_gallery SET approved = 1 WHERE id = ?", [photo.id]);
    awardBadge(photo.author_id, "Photographe");
  } else {
    run("DELETE FROM restaurant_gallery WHERE id = ?", [photo.id]);
  }
  return ok();
};

const listSpots: Handler = ({ url }) => {
  const limit = Math.min(120, Math.max(1, Math.round(num(url.searchParams.get("limit"), 60))));
  return json({
    spots: spotsFor("WHERE s.approved = 1 ORDER BY s.created_at DESC LIMIT ?", [limit]),
  });
};

const createSpot: Handler = ({ req, params, body }) => {
  const user = currentUser(req);
  if (!user) return fail("Connexion requise.", 401);
  const restaurant = findRestaurantBySlug(params.slug);
  if (!restaurant) return fail("Restaurant introuvable.", 404);
  const name = str(body?.name);
  if (name.length < 2) return fail("Le nom du spot est requis.");
  const owner = canManageRestaurant(user, restaurant.owner_id);
  const { lastId } = run(
    `INSERT INTO spots (restaurant_id, name, description, photo, lat, lng, author_id, approved, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      restaurant.id,
      name,
      str(body?.description),
      str(body?.photo) || null,
      body?.lat === undefined || body?.lat === null ? null : num(body.lat),
      body?.lng === undefined || body?.lng === null ? null : num(body.lng),
      user.id,
      owner ? 1 : 0,
      nowIso(),
    ],
  );
  if (!owner) awardBadge(user.id, "Decouvreur");
  const row = one<Row>(`${SPOT_SELECT} WHERE s.id = ?`, [lastId])!;
  return json({ spot: mapSpot(row) }, 201);
};

const addSpotPhoto: Handler = ({ req, params, body }) => {
  const user = currentUser(req);
  if (!user) return fail("Connexion requise.", 401);
  const spot = one<Row>(`${SPOT_SELECT} WHERE s.id = ?`, [Number(params.id)]);
  if (!spot) return fail("Spot introuvable.", 404);
  const url = str(body?.url);
  if (!url) return fail("Choisissez une photo.");
  const restaurant = one<Row>("SELECT owner_id FROM restaurants WHERE id = ?", [spot.restaurant_id]);
  const owner = canManageRestaurant(user, restaurant?.owner_id ?? null);
  run(
    "INSERT INTO spot_photos (spot_id, url, author_id, approved, created_at) VALUES (?, ?, ?, ?, ?)",
    [spot.id, url, user.id, owner ? 1 : 0, nowIso()],
  );
  if (!owner) awardBadge(user.id, "Photographe");
  return json({ spot: mapSpot(one<Row>(`${SPOT_SELECT} WHERE s.id = ?`, [spot.id])!) }, 201);
};

const moderateSpot: Handler = ({ req, params, body }) => {
  const user = currentUser(req);
  if (!hasRole(user, "admin")) return fail("Acces refuse.", 403);
  const spot = one<Row>("SELECT * FROM spots WHERE id = ?", [Number(params.id)]);
  if (!spot) return fail("Spot introuvable.", 404);
  if (bool(body?.approved)) run("UPDATE spots SET approved = 1 WHERE id = ?", [spot.id]);
  else run("DELETE FROM spots WHERE id = ?", [spot.id]);
  return ok();
};

const listMoments: Handler = ({ req, url }) => {
  const user = currentUser(req);
  const scope = str(url.searchParams.get("scope"), "all");
  const occasion = str(url.searchParams.get("occasion"));
  const slug = str(url.searchParams.get("restaurantSlug"));
  const restaurant = slug ? findRestaurantBySlug(slug) : null;
  const moments = momentRows({
    viewerId: user?.id ?? null,
    occasion: occasion || undefined,
    restaurantId: restaurant?.id,
    authorId: scope === "mine" && user ? user.id : undefined,
    followedBy: scope === "following" && user ? user.id : undefined,
    limit: Math.round(num(url.searchParams.get("limit"), 20)),
  });
  return json({ moments });
};

const createMoment: Handler = ({ req, body }) => {
  const user = currentUser(req);
  if (!user) return fail("Connexion requise.", 401);
  const text = str(body?.text);
  const photos = Array.isArray(body?.photos)
    ? body.photos.filter((value: unknown) => typeof value === "string" && value.trim()).slice(0, 6)
    : [];
  if (!text && !photos.length) return fail("Ajoutez un texte ou au moins une photo.");
  const requested = str(body?.occasion, "Sortie entre amis");
  const occasion = (OCCASIONS as readonly string[]).includes(requested)
    ? requested
    : "Sortie entre amis";
  const slug = str(body?.restaurantSlug);
  const restaurant = slug ? findRestaurantBySlug(slug) : null;
  const { lastId } = run(
    `INSERT INTO moments (user_id, restaurant_id, text, occasion, visit_date, rating, hidden, created_at)
     VALUES (?, ?, ?, ?, ?, ?, 0, ?)`,
    [
      user.id,
      restaurant?.id ?? null,
      text,
      occasion,
      str(body?.visitDate) || null,
      Math.min(5, Math.max(0, Math.round(num(body?.rating)))),
      nowIso(),
    ],
  );
  for (const url of photos) {
    run("INSERT INTO moment_photos (moment_id, url) VALUES (?, ?)", [lastId, url]);
  }
  awardBadge(user.id, "Decouvreur");
  const row = one<Row>(`${MOMENT_SELECT} WHERE m.id = ?`, [user.id, lastId])!;
  return json({ moment: mapMoment(row) }, 201);
};

const toggleMomentReaction: Handler = ({ req, params }) => {
  const user = currentUser(req);
  if (!user) return fail("Connexion requise.", 401);
  const momentId = Number(params.id);
  if (!one("SELECT id FROM moments WHERE id = ?", [momentId])) return fail("Moment introuvable.", 404);
  const existing = one("SELECT 1 FROM moment_reactions WHERE moment_id = ? AND user_id = ?", [
    momentId,
    user.id,
  ]);
  if (existing) {
    run("DELETE FROM moment_reactions WHERE moment_id = ? AND user_id = ?", [momentId, user.id]);
  } else {
    run("INSERT INTO moment_reactions (moment_id, user_id) VALUES (?, ?)", [momentId, user.id]);
  }
  const total = one<{ total: number }>(
    "SELECT COUNT(*) AS total FROM moment_reactions WHERE moment_id = ?",
    [momentId],
  )!.total;
  return json({ reacted: !existing, reactions: total });
};

const createMomentComment: Handler = ({ req, params, body }) => {
  const user = currentUser(req);
  if (!user) return fail("Connexion requise.", 401);
  const momentId = Number(params.id);
  if (!one("SELECT id FROM moments WHERE id = ?", [momentId])) return fail("Moment introuvable.", 404);
  const text = str(body?.text);
  if (!text) return fail("Commentaire vide.");
  run("INSERT INTO moment_comments (moment_id, user_id, text, created_at) VALUES (?, ?, ?, ?)", [
    momentId,
    user.id,
    text,
    nowIso(),
  ]);
  const row = one<Row>(`${MOMENT_SELECT} WHERE m.id = ?`, [user.id, momentId])!;
  return json({ moment: mapMoment(row) }, 201);
};

const moderateMoment: Handler = ({ req, params, body }) => {
  const user = currentUser(req);
  if (!hasRole(user, "admin")) return fail("Acces refuse.", 403);
  const moment = one<Row>("SELECT * FROM moments WHERE id = ?", [Number(params.id)]);
  if (!moment) return fail("Moment introuvable.", 404);
  if (body?.hidden === undefined) return fail("Valeur de moderation manquante.");
  run("UPDATE moments SET hidden = ? WHERE id = ?", [bool(body.hidden) ? 1 : 0, moment.id]);
  return ok();
};

const createReport: Handler = ({ req, body }) => {
  const user = currentUser(req);
  if (!user) return fail("Connexion requise.", 401);
  const kind = str(body?.kind);
  if (!REPORT_KINDS.includes(kind)) return fail("Type de contenu invalide.");
  const targetId = Math.round(num(body?.targetId));
  if (!targetId) return fail("Contenu introuvable.");
  const reason = str(body?.reason);
  if (reason.length < 3) return fail("Precisez la raison du signalement.");
  run(
    `INSERT INTO content_reports (kind, target_id, user_id, reason, resolved, created_at)
     VALUES (?, ?, ?, ?, 0, ?)`,
    [kind, targetId, user.id, reason, nowIso()],
  );
  return json({ ok: true }, 201);
};

const moderateReport: Handler = ({ req, params, body }) => {
  const user = currentUser(req);
  if (!hasRole(user, "admin")) return fail("Acces refuse.", 403);
  const report = one<Row>("SELECT * FROM content_reports WHERE id = ?", [Number(params.id)]);
  if (!report) return fail("Signalement introuvable.", 404);
  run("UPDATE content_reports SET resolved = ? WHERE id = ?", [
    bool(body?.resolved ?? true) ? 1 : 0,
    report.id,
  ]);
  if (bool(body?.hideContent)) {
    if (report.kind === "moment") run("UPDATE moments SET hidden = 1 WHERE id = ?", [report.target_id]);
    if (report.kind === "gallery")
      run("UPDATE restaurant_gallery SET approved = 0 WHERE id = ?", [report.target_id]);
    if (report.kind === "spot") run("UPDATE spots SET approved = 0 WHERE id = ?", [report.target_id]);
  }
  return ok();
};

const trackView: Handler = ({ params, body }) => {
  const restaurant = findRestaurantBySlug(params.slug);
  if (!restaurant) return fail("Restaurant introuvable.", 404);
  track(restaurant.id, str(body?.kind, "view"));
  return ok();
};

function recentViewCounts(days = 14): Map<number, number> {
  const since = new Date(Date.now() - days * 86400000).toISOString();
  const map = new Map<number, number>();
  const rows = all<Row>(
    `SELECT restaurant_id, COUNT(*) AS total FROM restaurant_views
     WHERE kind IN ('view','gallery','menu','directions','favorite','share') AND created_at >= ?
     GROUP BY restaurant_id`,
    [since],
  );
  for (const row of rows) map.set(row.restaurant_id, row.total);
  return map;
}

const discoverPage: Handler = ({ req, url }) => {
  const user = currentUser(req);
  const favorites = favoriteSet(user?.id ?? null);
  const lat = url.searchParams.get("lat");
  const lng = url.searchParams.get("lng");
  const from = lat && lng ? { lat: num(lat), lng: num(lng) } : null;
  const tags = tagsForAll();
  const gallery = galleryCounts();
  const spotTotals = spotCounts();
  const views = recentViewCounts();
  const weekly = recentViewCounts(7);
  const photosByRestaurant = galleryTotals();
  const neighborhood = str(url.searchParams.get("neighborhood"));
  const list = all<Row>("SELECT * FROM restaurants")
    .map((row) => mapRestaurant(row, { favorites, from, tags: tags.get(row.id) }))
    .filter((item) => !neighborhood || item.address.toLowerCase().includes(neighborhood.toLowerCase()));
  const terrasses = list.filter((item) =>
    item.facilities.some((facility) => facility === "Terrasse" || facility === "Rooftop"),
  );
  const interieurs = list.filter((item) => (gallery.get(`${item.id}:interieur`) ?? 0) > 0);
  const spots = list.filter((item) => (spotTotals.get(item.id) ?? 0) > 0);
  const romantiques = list.filter((item) => item.ambiences.includes("Romantique"));
  const sections: DiscoverSection[] = [
    {
      key: "tendance",
      title: "Les endroits tendance",
      subtitle: "Les fiches les plus consultees ces deux dernieres semaines",
      restaurants: [...list]
        .sort(
          (a, b) =>
            (views.get(b.id) ?? 0) - (views.get(a.id) ?? 0) || b.reviewsCount - a.reviewsCount,
        )
        .slice(0, 6),
    },
    {
      key: "terrasses",
      title: "Les plus belles terrasses",
      subtitle: "Terrasse, rooftop et vue degagee",
      restaurants: terrasses.slice(0, 6),
    },
    {
      key: "interieurs",
      title: "Les plus beaux interieurs",
      subtitle: "Decoration, lumiere et mobilier soigne",
      restaurants: interieurs.slice(0, 6),
    },
    {
      key: "photogeniques",
      title: "Les endroits les plus photogeniques",
      subtitle: "Spots photos proposes par les restaurateurs et la communaute",
      restaurants: spots.slice(0, 6),
    },
    {
      key: "romantiques",
      title: "Pour un rendez-vous romantique",
      subtitle: "Ambiance calme et lumineuse",
      restaurants: romantiques.slice(0, 6),
    },
    {
      key: "nouveautes",
      title: "Les nouvelles adresses",
      subtitle: "Les etablissements arrives recemment",
      restaurants: [...list].sort((a, b) => b.id - a.id).slice(0, 6),
    },
    {
      key: "populaires",
      title: "Les lieux les plus apprecies",
      subtitle: "Le classement de la communaute",
      restaurants: [...list].sort((a, b) => b.reviewsCount - a.reviewsCount).slice(0, 6),
    },
    {
      key: "semaine",
      title: "Classement de la semaine",
      subtitle: "Les adresses les plus consultées ces sept derniers jours",
      restaurants: [...list]
        .sort((a, b) => (weekly.get(b.id) ?? 0) - (weekly.get(a.id) ?? 0) || b.rating - a.rating)
        .slice(0, 6),
    },
    {
      key: "plus-photographiees",
      title: "Les restaurants les plus photographies",
      subtitle: "Selon les photos validees de leur galerie",
      restaurants: [...list]
        .sort((a, b) => (photosByRestaurant.get(b.id) ?? 0) - (photosByRestaurant.get(a.id) ?? 0))
        .slice(0, 6),
    },
    {
      key: "mieux-notes",
      title: "Les mieux notes",
      subtitle: "Selon les avis publies par la communaute",
      restaurants: [...list].sort((a, b) => b.rating - a.rating).slice(0, 6),
    },
  ].filter((section) => section.restaurants.length > 0);
  const neighborhoods = [
    ...new Set(
      all<Row>("SELECT address FROM restaurants").map((row) =>
        areaName(str(row.address)),
      ),
    ),
  ].sort((a, b) => a.localeCompare(b, "fr"));

  const guideCenters = new Map<string, Restaurant>();
  for (const restaurant of list) {
    const area = areaName(restaurant.address);
    if (!guideCenters.has(area)) guideCenters.set(area, restaurant);
  }
  const allGuideCandidates = [...guideCenters.entries()]
    .map(([area, center]) => ({
      area,
      center,
      items: list.filter(
        (restaurant) => haversineKm(center.lat, center.lng, restaurant.lat, restaurant.lng) <= 1.6,
      ),
    }))
    .sort((a, b) => b.items.length - a.items.length);
  const richGuides = allGuideCandidates.filter((candidate) => candidate.items.length >= 3);
  const guideCandidates = richGuides.length >= 2 ? richGuides : allGuideCandidates;
  const distinctGuides: typeof guideCandidates = [];
  for (const candidate of guideCandidates) {
    if (
      distinctGuides.every(
        (selected) =>
          haversineKm(
            selected.center.lat,
            selected.center.lng,
            candidate.center.lat,
            candidate.center.lng,
          ) > 1.2,
      )
    ) {
      distinctGuides.push(candidate);
    }
    if (distinctGuides.length >= 4) break;
  }
  const guideSignals = discoverySignals(user?.id ?? null);
  const guideMoment = currentMealMoment();
  const guides: NeighborhoodGuide[] = distinctGuides.map(({ area, items }) => {
    const ranked = rankRestaurants(items, guideSignals, {
      tags,
      moment: guideMoment,
      diversify: false,
    }).slice(0, 6);
    return {
      key: slugify(area),
      title: `Autour de ${area}`,
      subtitle: `${ranked.length} adresses sélectionnées à moins de 1,6 km pour le ${MEAL_MOMENTS[guideMoment].label}`,
      cover: ranked[0]?.restaurant.photos[0] ?? "/images/terrace-1.jpg",
      restaurants: ranked.map((entry) => entry.restaurant),
    };
  });

  return json({
    sections,
    spots: spotsFor("WHERE s.approved = 1 ORDER BY s.created_at DESC LIMIT 8"),
    ambiences: [...AMBIENCES],
    collections: listCollections(),
    neighborhoods,
    guides,
  });
};

const recommendations: Handler = ({ req, url }) => {
  const user = currentUser(req);
  const favorites = favoriteSet(user?.id ?? null);
  const lat = url.searchParams.get("lat");
  const lng = url.searchParams.get("lng");
  const from = lat && lng ? { lat: num(lat), lng: num(lng) } : null;
  const occasion = str(url.searchParams.get("occasion"));
  const ambience = str(url.searchParams.get("ambience"));
  const budget = num(url.searchParams.get("budget"));
  const tags = tagsForAll();
  const scored = rankRestaurants(
    all<Row>("SELECT * FROM restaurants").map((row) =>
      mapRestaurant(row, { favorites, from, tags: tags.get(row.id) }),
    ),
    discoverySignals(user?.id ?? null),
    { tags, occasion, ambience, budget, moment: currentMealMoment(), diversify: true, limit: 6 },
  );
  const recommendations: Recommendation[] = scored.map((entry) => ({
    restaurant: entry.restaurant,
    reason: entry.reason,
    reasons: entry.reasons,
  }));
  for (const entry of recommendations) {
    run(
      "INSERT INTO recommendation_events (user_id, restaurant_id, reason, created_at) VALUES (?, ?, ?, ?)",
      [user?.id ?? null, entry.restaurant.id, entry.reason, nowIso()],
    );
  }
  return json({ recommendations });
};

const surprise: Handler = ({ req, url }) => {
  const user = currentUser(req);
  const favorites = favoriteSet(user?.id ?? null);
  const lat = url.searchParams.get("lat");
  const lng = url.searchParams.get("lng");
  const from = lat && lng ? { lat: num(lat), lng: num(lng) } : null;
  const budget = num(url.searchParams.get("budget"));
  const radiusKm = num(url.searchParams.get("radiusKm"));
  const tags = tagsForAll();
  const excludeIds = new Set(
    str(url.searchParams.get("exclude"))
      .split(",")
      .map((item) => Number(item))
      .filter((item) => Number.isFinite(item) && item > 0),
  );
  const allRestaurants = all<Row>("SELECT * FROM restaurants").map((row) =>
    mapRestaurant(row, { favorites, from, tags: tags.get(row.id) }),
  );
  const base =
    radiusKm > 0 && from
      ? allRestaurants.filter(
          (item) => haversineKm(from.lat, from.lng, item.lat, item.lng) <= radiusKm,
        )
      : allRestaurants;
  if (!base.length) return fail("Aucune adresse dans ce périmètre. Elargissez le rayon.", 404);
  const withinBudget = budget > 0 ? base.filter((item) => item.avgPrice <= budget) : base;
  const candidates = withinBudget.length ? withinBudget : base;
  const moment = currentMealMoment();
  const ranked = rankRestaurants(candidates, discoverySignals(user?.id ?? null), {
    tags,
    budget,
    moment,
    diversify: true,
    limit: 12,
  });
  if (!ranked.length) return fail("Aucune adresse a proposer pour le moment.", 404);

  const unseen = ranked.filter((entry) => !excludeIds.has(entry.restaurant.id));
  const pool = (unseen.length ? unseen : ranked).slice(0, 5);
  const picked = pool[Math.floor(Math.random() * pool.length)];
  const suggestion: SurpriseSuggestion = {
    restaurant: picked.restaurant,
    reason: picked.reason,
    reasons: picked.reasons,
    moment: MEAL_MOMENTS[moment].label,
  };
  run(
    "INSERT INTO recommendation_events (user_id, restaurant_id, reason, created_at) VALUES (?, ?, ?, ?)",
    [user?.id ?? null, picked.restaurant.id, `surprise: ${picked.reason}`, nowIso()],
  );
  return json({
    suggestion,
    alternatives: ranked
      .filter((entry) => entry.restaurant.id !== picked.restaurant.id)
      .slice(0, 3)
      .map((entry) => entry.restaurant),
  });
};

const contributions: Handler = ({ params }) => {
  const userId = Number(params.id);
  const user = one<Row>("SELECT * FROM users WHERE id = ?", [userId]);
  if (!user) return fail("Utilisateur introuvable.", 404);
  const count = (sql: string) => one<{ total: number }>(sql, [userId])!.total;
  const posts = count("SELECT COUNT(*) AS total FROM posts WHERE user_id = ?");
  const reviews = count("SELECT COUNT(*) AS total FROM reviews WHERE user_id = ? AND hidden = 0");
  const photos = count(
    "SELECT COUNT(*) AS total FROM restaurant_gallery WHERE author_id = ? AND approved = 1",
  );
  const moments = count("SELECT COUNT(*) AS total FROM moments WHERE user_id = ? AND hidden = 0");
  const spots = count("SELECT COUNT(*) AS total FROM spots WHERE author_id = ? AND approved = 1");
  const followers = count("SELECT COUNT(*) AS total FROM follows WHERE following_id = ?");
  const score = posts * 2 + reviews + moments * 2 + photos + spots * 2;
  if (photos >= 3) awardBadge(userId, "Photographe");
  if (reviews >= 3) awardBadge(userId, "Gourmet");
  if (moments >= 2 || spots >= 1) awardBadge(userId, "Decouvreur");
  if (followers >= 3) awardBadge(userId, "Ambassadeur local");
  if (posts + reviews + moments + photos + spots > 0) awardBadge(userId, "Explorateur");
  const badges = all<{ badge: string }>(
    "SELECT badge FROM user_badges WHERE user_id = ? ORDER BY badge",
    [userId],
  ).map((row) => row.badge);
  const recentPhotos = all<Row>(
    `SELECT g.*, u.name AS author_name FROM restaurant_gallery g
     LEFT JOIN users u ON u.id = g.author_id
     WHERE g.author_id = ? AND g.approved = 1 ORDER BY g.created_at DESC LIMIT 6`,
    [userId],
  ).map(mapGalleryPhoto);
  const profile: ContributionProfile = {
    user: publicUser(user),
    posts,
    reviews,
    photos,
    moments,
    spots,
    followers,
    score,
    badges,
    recentPhotos,
  };
  return json({ profile });
};

/* ------------------------------------------------------------------ */
/* Publicite                                                          */
/* ------------------------------------------------------------------ */

const listAds: Handler = ({ url }) => {
  const lat = url.searchParams.get("lat");
  const lng = url.searchParams.get("lng");
  const radius = num(url.searchParams.get("radiusKm"));
  const campaigns = servingCampaigns({
    placement: str(url.searchParams.get("placement"), "home"),
    lat: lat ? num(lat) : null,
    lng: lng ? num(lng) : null,
    radiusKm: radius > 0 ? radius : null,
    limit: Math.round(num(url.searchParams.get("limit"), 4)),
  });
  const page: AdsPage = { campaigns, pricing: adPricing() };
  return json(page);
};

const trackAdEvent: Handler = ({ req, params, body }) => {
  const user = currentUser(req);
  const campaign = one<Row>("SELECT * FROM ad_campaigns WHERE id = ?", [Number(params.id)]);
  if (!campaign) return fail("Campagne introuvable.", 404);
  const kind = str(body?.kind);
  if (!["impression", "click", "favorite", "directions", "menu", "order"].includes(kind)) {
    return fail("Evenement publicitaire invalide.");
  }
  run("INSERT INTO ad_events (campaign_id, kind, user_id, created_at) VALUES (?, ?, ?, ?)", [
    campaign.id,
    kind,
    user?.id ?? null,
    nowIso(),
  ]);
  return ok();
};

const adminUpdateAd: Handler = ({ req, params, body }) => {
  const user = currentUser(req);
  if (!hasRole(user, "admin")) return fail("Acces refuse.", 403);
  const campaign = one<Row>("SELECT * FROM ad_campaigns WHERE id = ?", [Number(params.id)]);
  if (!campaign) return fail("Campagne introuvable.", 404);
  const status = str(body?.status, campaign.status);
  if (!["brouillon", "active", "pausee", "terminee", "refusee"].includes(status)) {
    return fail("Statut de campagne invalide.");
  }
  run(
    `UPDATE ad_campaigns SET status = ?, budget = ?, cpm = ?, cpc = ?, paid = ? WHERE id = ?`,
    [
      status,
      Math.round(num(body?.budget, campaign.budget)),
      Math.round(num(body?.cpm, campaign.cpm)),
      Math.round(num(body?.cpc, campaign.cpc)),
      body?.paid === undefined ? campaign.paid : bool(body.paid) ? 1 : 0,
      campaign.id,
    ],
  );
  return ok();
};

const adminUpdateAdvertiser: Handler = ({ req, params, body }) => {
  const user = currentUser(req);
  if (!hasRole(user, "admin")) return fail("Acces refuse.", 403);
  const advertiser = one<Row>("SELECT * FROM advertisers WHERE id = ?", [Number(params.id)]);
  if (!advertiser) return fail("Annonceur introuvable.", 404);
  run("UPDATE advertisers SET status = ? WHERE id = ?", [
    body?.status === "suspendu" ? "suspendu" : "actif",
    advertiser.id,
  ]);
  return ok();
};

const adminUpdateAdPricing: Handler = ({ req, body }) => {
  const user = currentUser(req);
  if (!hasRole(user, "admin")) return fail("Acces refuse.", 403);
  const pricing = adPricing();
  run("UPDATE ad_settings SET cpm = ?, cpc = ? WHERE id = 1", [
    Math.max(100, Math.round(num(body?.cpm, pricing.cpm))),
    Math.max(10, Math.round(num(body?.cpc, pricing.cpc))),
  ]);
  return json({ pricing: adPricing() });
};

const adminUpdateSubscription: Handler = ({ req, params, body }) => {
  const user = currentUser(req);
  if (!hasRole(user, "admin")) return fail("Acces refuse.", 403);
  const restaurantId = Number(params.restaurantId);
  if (!one("SELECT id FROM restaurants WHERE id = ?", [restaurantId])) return fail("Restaurant introuvable.", 404);
  run(
    `INSERT INTO professional_subscriptions (restaurant_id, plan, status, renewal_at)
     VALUES (?, ?, ?, ?) ON CONFLICT(restaurant_id) DO UPDATE SET plan = excluded.plan,
     status = excluded.status, renewal_at = excluded.renewal_at`,
    [
      restaurantId,
      str(body?.plan, "Pro") || "Pro",
      body?.status === "suspendu" ? "suspendu" : "actif",
      str(body?.renewalAt, nowIso()) || nowIso(),
    ],
  );
  return ok();
};

/* ------------------------------------------------------------------ */
/* Collections et listes collaboratives                              */
/* ------------------------------------------------------------------ */

const listCollectionsHandler: Handler = () => json({ collections: listCollections() });

const getCollectionHandler: Handler = ({ params }) => {
  const detail = collectionDetail(params.slug);
  return detail ? json(detail) : fail("Collection introuvable.", 404);
};

const createCollection: Handler = ({ req, body }) => {
  const user = currentUser(req);
  if (!user) return fail("Connexion requise.", 401);
  const title = str(body?.title);
  if (title.length < 3) return fail("Le titre de la collection est requis.");
  let slug = slugify(title);
  let index = 2;
  while (one("SELECT id FROM discovery_collections WHERE slug = ?", [slug])) {
    slug = `${slugify(title)}-${index}`;
    index += 1;
  }
  const { lastId } = run(
    `INSERT INTO discovery_collections (slug, title, subtitle, cover, curator, author_id, created_at)
     VALUES (?, ?, ?, ?, 'Communaute', ?, ?)`,
    [
      slug,
      title,
      str(body?.subtitle),
      str(body?.cover) || null,
      user.id,
      nowIso(),
    ],
  );
  const restaurantSlug = str(body?.restaurantSlug);
  if (restaurantSlug) {
    const restaurant = findRestaurantBySlug(restaurantSlug);
    if (restaurant) {
      run("INSERT OR IGNORE INTO collection_items (collection_id, restaurant_id, position) VALUES (?, ?, 0)", [
        lastId,
        restaurant.id,
      ]);
    }
  }
  const row = one<Row>(
    `SELECT c.*, u.name AS author_name FROM discovery_collections c
     LEFT JOIN users u ON u.id = c.author_id WHERE c.id = ?`,
    [lastId],
  )!;
  return json({ collection: mapCollection(row) }, 201);
};

const addCollectionItem: Handler = ({ req, params, body }) => {
  const user = currentUser(req);
  if (!user) return fail("Connexion requise.", 401);
  const collection = one<Row>("SELECT * FROM discovery_collections WHERE slug = ?", [params.slug]);
  if (!collection) return fail("Collection introuvable.", 404);
  if (collection.author_id !== null && collection.author_id !== user.id && user.role !== "admin") {
    return fail("Acces refuse.", 403);
  }
  const restaurant = findRestaurantBySlug(str(body?.restaurantSlug));
  if (!restaurant) return fail("Restaurant introuvable.", 404);
  run(
    `INSERT OR IGNORE INTO collection_items (collection_id, restaurant_id, position)
     VALUES (?, ?, (SELECT COALESCE(MAX(position), 0) + 1 FROM collection_items WHERE collection_id = ?))`,
    [collection.id, restaurant.id, collection.id],
  );
  return json(collectionDetail(collection.slug)!);
};

const listShareLists: Handler = ({ req }) => {
  const user = currentUser(req);
  if (!user) return fail("Connexion requise.", 401);
  return json({ lists: shareListsFor(user, false), invitations: shareListsFor(user, true) });
};

const createShareList: Handler = ({ req, body }) => {
  const user = currentUser(req);
  if (!user) return fail("Connexion requise.", 401);
  const title = str(body?.title);
  if (title.length < 3) return fail("Le titre de la liste est requis.");
  const { lastId } = run(
    "INSERT INTO share_lists (title, description, cover, owner_id, created_at) VALUES (?, ?, ?, ?, ?)",
    [title, str(body?.description), str(body?.cover) || null, user.id, nowIso()],
  );
  run(
    "INSERT INTO share_list_members (list_id, email, user_id, role, joined, created_at) VALUES (?, ?, ?, 'owner', 1, ?)",
    [lastId, user.email.toLowerCase(), user.id, nowIso()],
  );
  const restaurant = findRestaurantBySlug(str(body?.restaurantSlug));
  if (restaurant) {
    run("INSERT OR IGNORE INTO share_list_items (list_id, restaurant_id, created_by, created_at) VALUES (?, ?, ?, ?)", [
      lastId,
      restaurant.id,
      user.id,
      nowIso(),
    ]);
  }
  return json({ list: shareListFor(lastId, user) }, 201);
};

const getShareList: Handler = ({ req, params }) => {
  const user = currentUser(req);
  if (!user) return fail("Connexion requise.", 401);
  const list = shareListFor(Number(params.id), user);
  return list ? json({ list }) : fail("Liste introuvable ou acces refuse.", 404);
};

const joinShareList: Handler = ({ req, params }) => {
  const user = currentUser(req);
  if (!user) return fail("Connexion requise.", 401);
  const member = one<Row>("SELECT * FROM share_list_members WHERE list_id = ? AND email = ?", [
    Number(params.id),
    user.email.toLowerCase(),
  ]);
  if (!member) return fail("Invitation introuvable.", 404);
  run("UPDATE share_list_members SET user_id = ?, joined = 1 WHERE list_id = ? AND email = ?", [
    user.id,
    Number(params.id),
    user.email.toLowerCase(),
  ]);
  return json({ list: shareListFor(Number(params.id), user) });
};

const inviteShareList: Handler = ({ req, params, body }) => {
  const user = currentUser(req);
  if (!user) return fail("Connexion requise.", 401);
  const list = one<Row>("SELECT * FROM share_lists WHERE id = ?", [Number(params.id)]);
  if (!list) return fail("Liste introuvable.", 404);
  if (list.owner_id !== user.id) return fail("Seul le proprietaire peut inviter.", 403);
  const emails = parseEmailList(str(body?.emails));
  if (!emails.length) return fail("Ajoutez au moins une adresse e-mail valide.");
  for (const email of emails) {
    if (email === user.email.toLowerCase()) continue;
    const invited = one<Row>("SELECT id FROM users WHERE LOWER(email) = ?", [email]);
    run(
      `INSERT OR IGNORE INTO share_list_members (list_id, email, user_id, role, joined, created_at)
       VALUES (?, ?, ?, 'member', 0, ?)`,
      [list.id, email, invited?.id ?? null, nowIso()],
    );
  }
  return json({ list: shareListFor(list.id, user) });
};

const addShareListItem: Handler = ({ req, params, body }) => {
  const user = currentUser(req);
  if (!user) return fail("Connexion requise.", 401);
  const list = shareListFor(Number(params.id), user);
  if (!list) return fail("Liste introuvable ou acces refuse.", 404);
  const restaurant = findRestaurantBySlug(str(body?.restaurantSlug));
  if (!restaurant) return fail("Restaurant introuvable.", 404);
  run(
    "INSERT OR IGNORE INTO share_list_items (list_id, restaurant_id, created_by, created_at) VALUES (?, ?, ?, ?)",
    [list.id, restaurant.id, user.id, nowIso()],
  );
  return json({ list: shareListFor(list.id, user) });
};

const voteShareList: Handler = ({ req, params, body }) => {
  const user = currentUser(req);
  if (!user) return fail("Connexion requise.", 401);
  const list = shareListFor(Number(params.id), user);
  if (!list) return fail("Liste introuvable ou acces refuse.", 404);
  const restaurant = findRestaurantBySlug(str(body?.restaurantSlug));
  if (!restaurant) return fail("Restaurant introuvable.", 404);
  const existing = one<Row>(
    "SELECT 1 FROM share_list_votes WHERE list_id = ? AND restaurant_id = ? AND user_id = ?",
    [list.id, restaurant.id, user.id],
  );
  if (existing) {
    run("DELETE FROM share_list_votes WHERE list_id = ? AND restaurant_id = ? AND user_id = ?", [
      list.id,
      restaurant.id,
      user.id,
    ]);
  } else {
    run("INSERT INTO share_list_votes (list_id, restaurant_id, user_id) VALUES (?, ?, ?)", [
      list.id,
      restaurant.id,
      user.id,
    ]);
  }
  return json({ list: shareListFor(list.id, user) });
};

/* ------------------------------------------------------------------ */
/* Check-in, defis, evenements, questions et reservations             */
/* ------------------------------------------------------------------ */

const createCheckin: Handler = ({ req, params }) => {
  const user = currentUser(req);
  if (!user) return fail("Connexion requise.", 401);
  const restaurant = findRestaurantBySlug(params.slug);
  if (!restaurant) return fail("Restaurant introuvable.", 404);
  const recent = one<Row>(
    "SELECT id FROM checkins WHERE user_id = ? AND restaurant_id = ? AND created_at >= ?",
    [user.id, restaurant.id, new Date(Date.now() - 6 * 3600 * 1000).toISOString()],
  );
  if (!recent) {
    run("INSERT INTO checkins (user_id, restaurant_id, created_at) VALUES (?, ?, ?)", [
      user.id,
      restaurant.id,
      nowIso(),
    ]);
    track(restaurant.id, "interaction");
  }
  return json({ checkins: checkinsFor(restaurant.id) });
};

const listChallenges: Handler = ({ req }) => {
  const user = currentUser(req);
  const rows = all<Row>(
    `SELECT c.*, (SELECT COUNT(*) FROM challenge_participants p WHERE p.challenge_id = c.id) AS participants,
       EXISTS(SELECT 1 FROM challenge_participants p WHERE p.challenge_id = c.id AND p.user_id = ?) AS joined
     FROM challenges c WHERE c.active = 1 ORDER BY c.starts_at`,
    [user?.id ?? -1],
  );
  return json({ challenges: rows.map(mapChallenge) });
};

const toggleChallengeJoin: Handler = ({ req, params }) => {
  const user = currentUser(req);
  if (!user) return fail("Connexion requise.", 401);
  const challenge = one<Row>("SELECT * FROM challenges WHERE id = ?", [Number(params.id)]);
  if (!challenge) return fail("Defi introuvable.", 404);
  const existing = one<Row>("SELECT 1 FROM challenge_participants WHERE challenge_id = ? AND user_id = ?", [
    challenge.id,
    user.id,
  ]);
  if (existing) {
    run("DELETE FROM challenge_participants WHERE challenge_id = ? AND user_id = ?", [challenge.id, user.id]);
  } else {
    run("INSERT INTO challenge_participants (challenge_id, user_id, created_at) VALUES (?, ?, ?)", [
      challenge.id,
      user.id,
      nowIso(),
    ]);
    awardBadge(user.id, "Defieur");
  }
  const participants = one<{ total: number }>(
    "SELECT COUNT(*) AS total FROM challenge_participants WHERE challenge_id = ?",
    [challenge.id],
  )!.total;
  return json({ joined: !existing, participants });
};

const listEvents: Handler = ({ req }) => {
  const user = currentUser(req);
  const rows = all<Row>(
    `SELECT e.*, r.name AS restaurant_name, r.slug AS restaurant_slug,
       (SELECT COUNT(*) FROM event_attendees a WHERE a.event_id = e.id) AS attendees,
       EXISTS(SELECT 1 FROM event_attendees a WHERE a.event_id = e.id AND a.user_id = ?) AS attending
     FROM local_events e LEFT JOIN restaurants r ON r.id = e.restaurant_id
     ORDER BY e.starts_at LIMIT 20`,
    [user?.id ?? -1],
  );
  return json({ events: rows.map(mapEvent) });
};

const toggleEventAttend: Handler = ({ req, params }) => {
  const user = currentUser(req);
  if (!user) return fail("Connexion requise.", 401);
  const event = one<Row>("SELECT * FROM local_events WHERE id = ?", [Number(params.id)]);
  if (!event) return fail("Evenement introuvable.", 404);
  const existing = one<Row>("SELECT 1 FROM event_attendees WHERE event_id = ? AND user_id = ?", [
    event.id,
    user.id,
  ]);
  if (existing) {
    run("DELETE FROM event_attendees WHERE event_id = ? AND user_id = ?", [event.id, user.id]);
  } else {
    run("INSERT INTO event_attendees (event_id, user_id, created_at) VALUES (?, ?, ?)", [
      event.id,
      user.id,
      nowIso(),
    ]);
  }
  const attendees = one<{ total: number }>(
    "SELECT COUNT(*) AS total FROM event_attendees WHERE event_id = ?",
    [event.id],
  )!.total;
  return json({ attending: !existing, attendees });
};

const listQuestions: Handler = ({ url }) => {
  const slug = str(url.searchParams.get("restaurant"));
  const restaurant = slug ? findRestaurantBySlug(slug) : null;
  const limit = Math.min(60, Math.max(1, Math.round(num(url.searchParams.get("limit"), 30))));
  const questions = restaurant
    ? questionRows("WHERE q.restaurant_id = ? ORDER BY q.created_at DESC LIMIT ?", [restaurant.id, limit])
    : questionRows("ORDER BY q.created_at DESC LIMIT ?", [limit]);
  return json({ questions });
};

const createQuestion: Handler = ({ req, body }) => {
  const user = currentUser(req);
  if (!user) return fail("Connexion requise.", 401);
  const restaurant = findRestaurantBySlug(str(body?.restaurantSlug));
  if (!restaurant) return fail("Restaurant introuvable.", 404);
  const text = str(body?.text);
  if (text.length < 5) return fail("Precisez votre question.");
  const { lastId } = run(
    "INSERT INTO questions (restaurant_id, user_id, text, created_at) VALUES (?, ?, ?, ?)",
    [restaurant.id, user.id, text, nowIso()],
  );
  return json({ question: questionRows("WHERE q.id = ?", [lastId])[0] }, 201);
};

const createAnswer: Handler = ({ req, params, body }) => {
  const user = currentUser(req);
  if (!user) return fail("Connexion requise.", 401);
  const question = one<Row>("SELECT * FROM questions WHERE id = ?", [Number(params.id)]);
  if (!question) return fail("Question introuvable.", 404);
  const text = str(body?.text);
  if (text.length < 2) return fail("Votre reponse est trop courte.");
  run("INSERT INTO answers (question_id, user_id, text, created_at) VALUES (?, ?, ?, ?)", [
    question.id,
    user.id,
    text,
    nowIso(),
  ]);
  return json({ question: questionRows("WHERE q.id = ?", [question.id])[0] }, 201);
};

const createReservation: Handler = ({ req, params, body }) => {
  const user = currentUser(req);
  if (!user) return fail("Connexion requise.", 401);
  const restaurant = findRestaurantBySlug(params.slug);
  if (!restaurant) return fail("Restaurant introuvable.", 404);
  const date = str(body?.date);
  const time = str(body?.time);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return fail("Choisissez une date valide.");
  if (!/^\d{2}:\d{2}$/.test(time)) return fail("Choisissez une heure valide.");
  const partySize = Math.min(20, Math.max(1, Math.round(num(body?.partySize, 2))));
  const { lastId } = run(
    `INSERT INTO reservations (restaurant_id, user_id, date, time, party_size, note, status, created_at)
     VALUES (?, ?, ?, ?, ?, ?, 'en_attente', ?)`,
    [restaurant.id, user.id, date, time, partySize, str(body?.note), nowIso()],
  );
  return json({ reservation: mapReservation(one<Row>(`${RESERVATION_SELECT} WHERE rv.id = ?`, [lastId])!) }, 201);
};

const listReservations: Handler = ({ req }) => {
  const user = currentUser(req);
  if (!user) return fail("Connexion requise.", 401);
  const rows = all<Row>(
    `${RESERVATION_SELECT} WHERE rv.user_id = ? ORDER BY rv.date DESC, rv.time DESC LIMIT 60`,
    [user.id],
  );
  return json({ reservations: rows.map(mapReservation) });
};

const updateReservation: Handler = ({ req, params, body }) => {
  const user = currentUser(req);
  if (!user) return fail("Connexion requise.", 401);
  const reservation = one<Row>(
    `SELECT rv.*, r.owner_id FROM reservations rv JOIN restaurants r ON r.id = rv.restaurant_id WHERE rv.id = ?`,
    [Number(params.id)],
  );
  if (!reservation) return fail("Reservation introuvable.", 404);
  if (reservation.owner_id !== user.id && user.role !== "admin") return fail("Acces refuse.", 403);
  const status = str(body?.status) as ReservationStatus;
  if (!["en_attente", "confirmee", "refusee"].includes(status)) return fail("Statut invalide.");
  run("UPDATE reservations SET status = ? WHERE id = ?", [status, reservation.id]);
  return json({ reservation: mapReservation(one<Row>(`${RESERVATION_SELECT} WHERE rv.id = ?`, [reservation.id])!) });
};

/* ------------------------------------------------------------------ */
/* Routeur                                                            */
/* ------------------------------------------------------------------ */

type Route = [method: string, pattern: RegExp, handler: Handler, keys: string[]];

function route(method: string, path: string, handler: Handler): Route {
  const keys: string[] = [];
  const pattern = new RegExp(
    `^${path.replace(/:([a-zA-Z]+)/g, (_, key) => {
      keys.push(key);
      return "([^/]+)";
    })}$`,
  );
  return [method, pattern, handler, keys];
}

const routes: Route[] = [
  route("POST", "/api/v1/auth/register", register),
  route("POST", "/api/v1/auth/login", login),
  route("POST", "/api/v1/auth/logout", logout),
  route("GET", "/api/v1/me", ({ req }) => {
    const me = meFor(req);
    return me ? json(me) : fail("Non connecte.", 401);
  }),
  route("PATCH", "/api/v1/me", updateMe),

  route("GET", "/api/v1/search/suggestions", searchSuggestions),
  route("GET", "/api/v1/restaurants", listRestaurants),
  route("POST", "/api/v1/restaurants", createRestaurant),
  route("GET", "/api/v1/restaurants/:slug", getRestaurant),
  route("PATCH", "/api/v1/restaurants/:slug", updateRestaurant),
  route("POST", "/api/v1/restaurants/:slug/menu/categories", createMenuCategory),
  route("POST", "/api/v1/restaurants/:slug/menu/items", createMenuItem),
  route("PATCH", "/api/v1/menu/items/:id", updateMenuItem),
  route("DELETE", "/api/v1/menu/items/:id", deleteMenuItem),
  route("POST", "/api/v1/restaurants/:slug/reviews", createReview),
  route("PATCH", "/api/v1/reviews/:id", moderateReview),
  route("POST", "/api/v1/restaurants/:slug/favorite", toggleFavorite),

  route("GET", "/api/v1/feed", listFeed),
  route("POST", "/api/v1/posts", createPost),
  route("POST", "/api/v1/posts/:id/like", togglePostLike),
  route("POST", "/api/v1/posts/:id/comments", createComment),
  route("POST", "/api/v1/users/:id/follow", toggleFollow),
  route("GET", "/api/v1/contributors", listTopContributors),

  route("GET", "/api/v1/addresses", listAddresses),
  route("POST", "/api/v1/addresses", createAddress),
  route("DELETE", "/api/v1/addresses/:id", deleteAddress),

  route("POST", "/api/v1/promotions/validate", validatePromotion),

  route("GET", "/api/v1/orders", listOrders),
  route("POST", "/api/v1/orders", createOrder),
  route("GET", "/api/v1/orders/:code", getOrder),
  route("PATCH", "/api/v1/orders/:id/status", updateOrderStatus),

  route("POST", "/api/v1/restaurants/:slug/gallery", addGalleryPhoto),
  route("DELETE", "/api/v1/gallery/:id", deleteGalleryPhoto),
  route("PATCH", "/api/v1/admin/gallery/:id", moderateGalleryPhoto),
  route("GET", "/api/v1/spots", listSpots),
  route("POST", "/api/v1/restaurants/:slug/spots", createSpot),
  route("POST", "/api/v1/spots/:id/photos", addSpotPhoto),
  route("PATCH", "/api/v1/admin/spots/:id", moderateSpot),
  route("GET", "/api/v1/moments", listMoments),
  route("POST", "/api/v1/moments", createMoment),
  route("POST", "/api/v1/moments/:id/reaction", toggleMomentReaction),
  route("POST", "/api/v1/moments/:id/comments", createMomentComment),
  route("PATCH", "/api/v1/admin/moments/:id", moderateMoment),
  route("POST", "/api/v1/reports", createReport),
  route("PATCH", "/api/v1/admin/reports/:id", moderateReport),
  route("POST", "/api/v1/restaurants/:slug/view", trackView),
  route("GET", "/api/v1/discover", discoverPage),
  route("GET", "/api/v1/recommendations", recommendations),
  route("GET", "/api/v1/surprise", surprise),
  route("GET", "/api/v1/users/:id/contributions", contributions),

  route("GET", "/api/v1/console", consoleOverview),
  route("POST", "/api/v1/console/promotions", createPromotion),
  route("PATCH", "/api/v1/console/promotions/:id", updatePromotion),

  route("GET", "/api/v1/ads", listAds),
  route("POST", "/api/v1/ads/:id/event", trackAdEvent),
  route("PATCH", "/api/v1/admin/ads/:id", adminUpdateAd),
  route("PATCH", "/api/v1/admin/advertisers/:id", adminUpdateAdvertiser),
  route("PATCH", "/api/v1/admin/ad-pricing", adminUpdateAdPricing),
  route("PATCH", "/api/v1/admin/subscriptions/:restaurantId", adminUpdateSubscription),

  route("GET", "/api/v1/collections", listCollectionsHandler),
  route("POST", "/api/v1/collections", createCollection),
  route("GET", "/api/v1/collections/:slug", getCollectionHandler),
  route("POST", "/api/v1/collections/:slug/items", addCollectionItem),

  route("GET", "/api/v1/lists", listShareLists),
  route("POST", "/api/v1/lists", createShareList),
  route("GET", "/api/v1/lists/:id", getShareList),
  route("POST", "/api/v1/lists/:id/join", joinShareList),
  route("POST", "/api/v1/lists/:id/invite", inviteShareList),
  route("POST", "/api/v1/lists/:id/items", addShareListItem),
  route("POST", "/api/v1/lists/:id/votes", voteShareList),

  route("POST", "/api/v1/restaurants/:slug/checkin", createCheckin),
  route("GET", "/api/v1/challenges", listChallenges),
  route("POST", "/api/v1/challenges/:id/join", toggleChallengeJoin),
  route("GET", "/api/v1/events", listEvents),
  route("POST", "/api/v1/events/:id/attend", toggleEventAttend),
  route("GET", "/api/v1/questions", listQuestions),
  route("POST", "/api/v1/questions", createQuestion),
  route("POST", "/api/v1/questions/:id/answers", createAnswer),
  route("POST", "/api/v1/restaurants/:slug/reservations", createReservation),
  route("GET", "/api/v1/reservations", listReservations),
  route("PATCH", "/api/v1/reservations/:id", updateReservation),

  route("GET", "/api/v1/admin/overview", adminOverview),
  route("PATCH", "/api/v1/admin/users/:id", adminUpdateUser),
  route("PATCH", "/api/v1/admin/restaurants/:id/status", adminUpdateRestaurantStatus),
  route("PATCH", "/api/v1/admin/couriers/:id", adminVerifyCourier),

  route("PATCH", "/api/v1/courier", courierAvailability),
  route("GET", "/api/v1/courier/stats", courierStats),
];

export async function handleApi(req: Request, url: URL): Promise<Response> {
  if (req.method === "OPTIONS") return new Response(null, { status: 204 });

  let body: any = null;
  if (req.method !== "GET" && req.method !== "HEAD") {
    try {
      const text = await req.text();
      body = text ? JSON.parse(text) : null;
    } catch {
      return fail("Requete JSON invalide.", 400);
    }
  }

  for (const [method, pattern, handler, keys] of routes) {
    if (method !== req.method) continue;
    const match = pattern.exec(url.pathname);
    if (!match) continue;
    const params: Record<string, string> = {};
    keys.forEach((key, index) => {
      params[key] = decodeURIComponent(match[index + 1]);
    });
    try {
      return await handler({ req, url, params, body });
    } catch (error) {
      console.error(`[api] ${req.method} ${url.pathname}`, error);
      return fail("Une erreur interne est survenue.", 500);
    }
  }

  return fail("Route introuvable.", 404);
}

export { mapRestaurant, mapOrder };
