/**
 * Types partages entre le client React et l'API Bun.
 */

export type Role = "client" | "restaurateur" | "admin" | "livreur";

export type RestaurantStatus = "non_verifie" | "a_verifier" | "verifie" | "ferme";

export type OrderStatus =
  | "en_attente"
  | "acceptee"
  | "en_preparation"
  | "prete"
  | "recuperee"
  | "en_livraison"
  | "livree"
  | "annulee";

export type PaymentMethod = "livraison" | "mvola" | "orange_money" | "airtel_money";

export interface User {
  id: number;
  name: string;
  email: string;
  phone: string | null;
  role: Role;
  avatar: string | null;
  city: string | null;
  language: "fr" | "mg";
  theme: "light" | "dark";
  createdAt: string;
}

export interface Me {
  user: User;
  favorites: number[];
  courier?: {
    vehicle: string;
    available: boolean;
    verified: boolean;
  } | null;
}

export interface OpeningHours {
  /** 0 = dimanche ... 6 = samedi */
  days: number[];
  open: string;
  close: string;
}

export interface Restaurant {
  id: number;
  slug: string;
  name: string;
  description: string;
  category: string;
  cuisine: string;
  phone: string | null;
  address: string;
  lat: number;
  lng: number;
  priceLevel: number;
  avgPrice: number;
  deliveryFee: number;
  deliveryMin: number;
  deliveryMax: number;
  rating: number;
  reviewsCount: number;
  hours: OpeningHours;
  photos: string[];
  status: RestaurantStatus;
  featured: boolean;
  promo: string | null;
  logo: string | null;
  ownerId: number | null;
  ambiences: string[];
  facilities: string[];
  distanceKm?: number;
  isOpen?: boolean;
  isFavorite?: boolean;
}

export interface MenuOptionChoice {
  label: string;
  extra: number;
}

export interface MenuOption {
  name: string;
  choices: MenuOptionChoice[];
}

export interface MenuItem {
  id: number;
  restaurantId: number;
  categoryId: number;
  name: string;
  description: string;
  price: number;
  photo: string | null;
  available: boolean;
  prepMin: number;
  options: MenuOption[];
}

export interface MenuCategory {
  id: number;
  restaurantId: number;
  name: string;
  position: number;
  items: MenuItem[];
}

export interface RestaurantPost {
  id: number;
  restaurantId: number;
  text: string;
  photo: string | null;
  likes: number;
  comments: number;
  createdAt: string;
}

export interface RestaurantDetail {
  restaurant: Restaurant;
  menu: MenuCategory[];
  reviews: Review[];
  gallery: GalleryPhoto[];
  spots: Spot[];
  moments: Moment[];
  checkins: Checkin[];
  posts: RestaurantPost[];
}

export interface Review {
  id: number;
  restaurantId: number;
  userId: number;
  userName: string;
  userAvatar: string | null;
  rating: number;
  text: string;
  food?: number;
  service?: number;
  ambience?: number;
  decor?: number;
  value?: number;
  cleanliness?: number;
  createdAt: string;
  hidden: boolean;
}

export interface Post {
  id: number;
  userId: number;
  userName: string;
  userAvatar: string | null;
  restaurantId: number | null;
  restaurantName: string | null;
  restaurantSlug: string | null;
  text: string;
  photo: string | null;
  createdAt: string;
  likes: number;
  liked: boolean;
  comments: Comment[];
}

export interface Comment {
  id: number;
  postId: number;
  userId: number;
  userName: string;
  userAvatar: string | null;
  text: string;
  createdAt: string;
}

export interface Address {
  id: number;
  label: string;
  line: string;
  lat: number;
  lng: number;
}

export interface OrderItem {
  id: number;
  name: string;
  qty: number;
  unitPrice: number;
  optionsText: string | null;
}

export interface Order {
  id: number;
  code: string;
  userId: number;
  userName: string;
  restaurantId: number;
  restaurantName: string;
  restaurantAddress: string;
  courierId: number | null;
  courierName: string | null;
  address: string;
  lat: number;
  lng: number;
  subtotal: number;
  deliveryFee: number;
  discount: number;
  total: number;
  paymentMethod: PaymentMethod;
  paymentStatus: "en_attente" | "confirme" | "echoue" | "rembourse";
  status: OrderStatus;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
  items: OrderItem[];
}

export interface Promotion {
  id: number;
  restaurantId: number | null;
  restaurantName: string | null;
  code: string;
  label: string;
  percent: number;
  active: boolean;
}

export interface Stats {
  users: number;
  restaurants: number;
  couriers: number;
  orders: number;
  revenue: number;
  commission: number;
  pending: number;
  cancelled: number;
  averageBasket: number;
}

export interface AdminOverview {
  stats: Stats;
  advertisers: Advertiser[];
  adCampaigns: AdCampaign[];
  adPricing: AdPricing;
  adTotals: { advertisers: number; active: number; budget: number; spent: number; impressions: number; clicks: number; paid: number };
  professionalSubscriptions: ProfessionalSubscription[];
  users: User[];
  restaurants: (Restaurant & { ownerName: string | null })[];
  couriers: {
    userId: number;
    name: string;
    email: string;
    vehicle: string;
    available: boolean;
    verified: boolean;
    deliveries: number;
  }[];
  reviews: (Review & { restaurantName: string })[];
  orders: Order[];
  promotions: Promotion[];
  pendingPhotos: GalleryPhoto[];
  pendingSpots: Spot[];
  reports: ContentReport[];
}

export interface MenuInput {
  categoryId: number;
  name: string;
  description: string;
  price: number;
  available: boolean;
  prepMin: number;
  options: MenuOption[];
}

export const ORDER_STATUS_LABEL: Record<OrderStatus, string> = {
  en_attente: "En attente",
  acceptee: "Acceptee",
  en_preparation: "En preparation",
  prete: "Prete",
  recuperee: "Recuperee",
  en_livraison: "En livraison",
  livree: "Livree",
  annulee: "Annulee",
};

export const PAYMENT_LABEL: Record<PaymentMethod, string> = {
  livraison: "Paiement a la livraison",
  mvola: "MVola",
  orange_money: "Orange Money",
  airtel_money: "Airtel Money",
};

export const RESTAURANT_STATUS_LABEL: Record<RestaurantStatus, string> = {
  non_verifie: "Non verifie",
  a_verifier: "A verifier",
  verifie: "Verifie",
  ferme: "Ferme",
};

export const CATEGORIES = [
  "Fast-food",
  "Street food",
  "Cuisine malgache",
  "Pizzeria",
  "Burger",
  "Sushi",
  "Restaurant traditionnel",
  "Patisserie",
  "Cafe",
  "Snack",
] as const;

/* ------------------------------------------------------------------ */
/* Decouverte visuelle et experience communautaire                      */
/* ------------------------------------------------------------------ */

export type GallerySection = "exterieur" | "interieur" | "espaces" | "nourriture";

export const GALLERY_SECTIONS: {
  key: GallerySection;
  label: string;
  hint: string;
}[] = [
  { key: "exterieur", label: "Exterieur", hint: "Facade, entree, architecture, vue depuis le restaurant" },
  { key: "interieur", label: "Interieur", hint: "Salle, tables, decoration, lumiere, ambiance" },
  { key: "espaces", label: "Espaces particuliers", hint: "Rooftop, jardin, terrasse, coin photo, espace prive" },
  { key: "nourriture", label: "Nourriture", hint: "Plats, desserts, boissons, specialites" },
];

export const AMBIENCES = [
  "Romantique",
  "Calme",
  "Moderne",
  "Luxueuse",
  "Naturelle",
  "Familiale",
  "Festive",
  "Decontractee",
  "Artistique",
  "Traditionnelle",
] as const;

export const OCCASIONS = [
  "Rendez-vous romantique",
  "Sortie entre amis",
  "Sortie en famille",
  "Anniversaire",
  "Reunion professionnelle",
  "Travail et detente",
  "Petit-dejeuner",
  "Dejeuner",
  "Diner",
  "Soiree",
] as const;

export const FACILITIES = [
  "Terrasse",
  "Rooftop",
  "Belle vue",
  "Jardin",
  "Climatisation",
  "Wi-Fi",
  "Parking",
  "Espace prive",
  "Espace exterieur",
  "Accessible PMR",
] as const;

export interface GalleryPhoto {
  id: number;
  restaurantId: number;
  category: GallerySection;
  url: string;
  caption: string | null;
  authorId: number | null;
  authorName: string;
  source: "restaurant" | "communaute";
  approved: boolean;
  createdAt: string;
}

export interface SpotPhoto {
  id: number;
  url: string;
  authorName: string;
}

export interface Spot {
  id: number;
  restaurantId: number;
  restaurantName: string;
  restaurantSlug: string;
  name: string;
  description: string;
  photo: string | null;
  lat: number | null;
  lng: number | null;
  approved: boolean;
  authorName: string | null;
  photos: SpotPhoto[];
  createdAt: string;
}

export interface MomentComment {
  id: number;
  userId: number;
  userName: string;
  userAvatar: string | null;
  text: string;
  createdAt: string;
}

export interface Moment {
  id: number;
  userId: number;
  userName: string;
  userAvatar: string | null;
  restaurantId: number | null;
  restaurantName: string | null;
  restaurantSlug: string | null;
  text: string;
  occasion: string;
  visitDate: string | null;
  rating: number;
  photos: string[];
  reactions: number;
  reacted: boolean;
  comments: MomentComment[];
  createdAt: string;
}

export interface ContributionProfile {
  user: User;
  posts: number;
  reviews: number;
  photos: number;
  moments: number;
  spots: number;
  followers: number;
  score: number;
  badges: string[];
  recentPhotos: GalleryPhoto[];
}

export interface DiscoverSection {
  key: string;
  title: string;
  subtitle: string;
  restaurants: Restaurant[];
}

export interface NeighborhoodGuide {
  key: string;
  title: string;
  subtitle: string;
  cover: string;
  restaurants: Restaurant[];
}

export interface DiscoverPage {
  sections: DiscoverSection[];
  spots: Spot[];
  ambiences: string[];
  collections: DiscoveryCollection[];
  neighborhoods: string[];
  guides: NeighborhoodGuide[];
}

export interface Recommendation {
  restaurant: Restaurant;
  reason: string;
  reasons?: string[];
}

export interface SurpriseSuggestion {
  restaurant: Restaurant;
  reason: string;
  reasons: string[];
  moment: string;
}

export interface SearchMeta {
  query: string;
  terms: string[];
  intents: string[];
  count: number;
}

export interface SearchSuggestion {
  label: string;
  value: string;
  type: "restaurant" | "plat" | "cuisine" | "categorie" | "ambiance" | "equipement" | "intention";
}

export interface VisibilityStats {
  views: number;
  galleryViews: number;
  menuClicks: number;
  directions: number;
  favorites: number;
  orders: number;
  interactions: number;
}

export interface ContentReport {
  id: number;
  kind: "moment" | "gallery" | "spot" | "review" | "post";
  targetId: number;
  reason: string;
  reporterName: string | null;
  resolved: boolean;
  createdAt: string;
}

/* ------------------------------------------------------------------ */
/* Publicite, collections et experiences                              */
/* ------------------------------------------------------------------ */

export type AdFormat = "banner" | "map" | "post" | "offer" | "featured";
export type AdPlacement = "home" | "map" | "community" | "discover";
export type AdStatus = "brouillon" | "active" | "pausee" | "terminee" | "refusee";

export interface AdStats {
  impressions: number;
  clicks: number;
  ctr: number;
  spent: number;
  favorites: number;
  directions: number;
  menuClicks: number;
  orders: number;
}

export interface AdPricing {
  cpm: number;
  cpc: number;
}

export interface AdCampaign {
  id: number;
  advertiserId: number;
  advertiserName: string;
  advertiserStatus: "actif" | "suspendu";
  restaurantId: number;
  restaurantName: string;
  restaurantSlug: string;
  name: string;
  description: string;
  format: AdFormat;
  placement: AdPlacement;
  zone: string;
  audience: string;
  budget: number;
  cpm: number;
  cpc: number;
  startAt: string;
  endAt: string;
  status: AdStatus;
  paid: boolean;
  dailyCap: number;
  photo: string | null;
  cta: string;
  stats: AdStats;
}

export interface AdsPage {
  campaigns: AdCampaign[];
  pricing: AdPricing;
}

export interface Advertiser {
  id: number;
  name: string;
  contactEmail: string;
  phone: string | null;
  logo: string | null;
  status: "actif" | "suspendu";
  campaigns: number;
  createdAt: string;
}

export interface ProfessionalSubscription {
  restaurantId: number;
  restaurantName: string;
  plan: string;
  status: "actif" | "suspendu";
  renewalAt: string;
}

export interface DiscoveryCollection {
  id: number;
  slug: string;
  title: string;
  subtitle: string;
  cover: string | null;
  curator: string;
  authorId: number | null;
  authorName: string | null;
  itemCount: number;
}

export interface DiscoveryCollectionDetail {
  collection: DiscoveryCollection;
  restaurants: Restaurant[];
}

export interface CollaborativeListMember {
  userId: number | null;
  name: string;
  email: string;
  avatar: string | null;
  role: "owner" | "member";
  joined: boolean;
}

export interface CollaborativeListItem {
  restaurantId: number;
  name: string;
  slug: string;
  photo: string | null;
  rating: number;
  votes: number;
  voted: boolean;
}

export interface CollaborativeList {
  id: number;
  title: string;
  description: string;
  cover: string | null;
  ownerId: number;
  ownerName: string;
  memberCount: number;
  itemCount: number;
  isOwner: boolean;
  isMember: boolean;
  members: CollaborativeListMember[];
  items: CollaborativeListItem[];
}

export interface Checkin {
  id: number;
  userId: number;
  userName: string;
  userAvatar: string | null;
  createdAt: string;
}

export interface Challenge {
  id: number;
  title: string;
  description: string;
  photo: string | null;
  goal: string;
  startsAt: string;
  endsAt: string;
  participants: number;
  joined: boolean;
}

export interface LocalEvent {
  id: number;
  title: string;
  description: string;
  photo: string | null;
  startsAt: string;
  endsAt: string;
  address: string;
  restaurantName: string | null;
  restaurantSlug: string | null;
  attendees: number;
  attending: boolean;
}

export interface Answer {
  id: number;
  userId: number;
  userName: string;
  text: string;
  createdAt: string;
}

export interface Question {
  id: number;
  restaurantId: number;
  restaurantName: string;
  restaurantSlug: string;
  userId: number;
  userName: string;
  text: string;
  answers: Answer[];
  createdAt: string;
}

export type ReservationStatus = "en_attente" | "confirmee" | "refusee";

export interface Reservation {
  id: number;
  restaurantId: number;
  restaurantName: string;
  userId: number;
  userName: string;
  date: string;
  time: string;
  partySize: number;
  note: string;
  status: ReservationStatus;
  createdAt: string;
}

/** Types de lieux representes sur la carte. */
export type PlaceKind =
  | "restaurant"
  | "cafe"
  | "fastfood"
  | "terrasse"
  | "rooftop"
  | "detente"
  | "populaire"
  | "spot";
