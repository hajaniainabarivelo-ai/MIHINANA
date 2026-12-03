/** Formatage des montants en Ariary et utilitaires de presentation. */
import type { PlaceKind, Restaurant } from "@shared/types";

const numberFormat = new Intl.NumberFormat("fr-FR");

export function money(amount: number): string {
  return `${numberFormat.format(Math.round(amount))} Ar`;
}

export function compactNumber(value: number): string {
  if (value >= 1000) {
    const thousands = value / 1000;
    return `${thousands % 1 === 0 ? thousands : thousands.toFixed(1)}k`;
  }
  return String(value);
}

export function distance(km: number | undefined): string {
  if (km === undefined) return "";
  return km < 1 ? `${Math.round(km * 1000)} m` : `${km.toFixed(1)} km`;
}

export function priceLevel(level: number): string {
  return "Ar".repeat(0) + "$".repeat(Math.max(1, Math.min(4, level)));
}

export function timeAgo(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const minutes = Math.round(diff / 60000);
  if (minutes < 1) return "a l'instant";
  if (minutes < 60) return `il y a ${minutes} min`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `il y a ${hours} h`;
  const days = Math.round(hours / 24);
  if (days < 7) return `il y a ${days} j`;
  return new Date(iso).toLocaleDateString("fr-FR", { day: "numeric", month: "short" });
}

export function dateTime(iso: string): string {
  return new Date(iso).toLocaleString("fr-FR", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

export function todayLabel(): string {
  return new Date().toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" });
}

export const CATEGORY_ICON: Record<string, string> = {
  "Fast-food": "🍟",
  "Street food": "🥟",
  "Cuisine malgache": "🍲",
  Pizzeria: "🍕",
  Burger: "🍔",
  Sushi: "🍣",
  "Restaurant traditionnel": "🍛",
  Patisserie: "🥐",
  Cafe: "☕",
  Snack: "🥪",
};

export const CATEGORY_TONE: Record<string, string> = {
  "Fast-food": "#E8A23A",
  "Street food": "#D94D4D",
  "Cuisine malgache": "#21976B",
  Pizzeria: "#C9563F",
  Burger: "#E8A23A",
  Sushi: "#3E7CB1",
  "Restaurant traditionnel": "#167C63",
  Patisserie: "#B07CC6",
  Cafe: "#8C6239",
  Snack: "#6C8C3F",
};

export function categoryIcon(category: string): string {
  return CATEGORY_ICON[category] ?? "🍽️";
}

export function categoryTone(category: string): string {
  return CATEGORY_TONE[category] ?? "#167C63";
}

export interface PlaceKindMeta {
  label: string;
  icon: string;
  tone: string;
}

/** Types de lieux representes sur la carte et leurs reperes visuels. */
const K = (paths: string) =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${paths}</svg>`;

/** Petits logos dessines pour la carte, sans emojis. */
export const PLACE_KINDS: Record<PlaceKind, PlaceKindMeta> = {
  restaurant: {
    label: "Restaurant",
    icon: K('<path d="M7 3v7a2 2 0 0 0 2 2V3M9 12v9M16 3c-1.5 1.5-2 3.5-2 6a3 3 0 0 0 3 3V3"/>'),
    tone: "#167C63",
  },
  cafe: {
    label: "Cafe",
    icon: K('<path d="M4 8h11v6a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4zM15 10h2.5a2.5 2.5 0 0 1 0 5H15M3 21h14"/>'),
    tone: "#8C6239",
  },
  fastfood: {
    label: "Fast-food",
    icon: K('<path d="M4 9a8 8 0 0 1 16 0M4 13h16M5 17h14M7 21h10"/>'),
    tone: "#E8A23A",
  },
  terrasse: {
    label: "Terrasse",
    icon: K('<path d="M4 20c0-8 5-13 16-16-1 11-6 16-13 16M4 20c3-4 6-6 10-8"/>'),
    tone: "#21976B",
  },
  rooftop: {
    label: "Rooftop",
    icon: K('<path d="M4 20V9l6-3v14M10 20V6l7 3v11M17 20V9h3v11M2 20h20M6 12h1M6 15h1M13 11h1M13 14h1"/>'),
    tone: "#3E7CB1",
  },
  detente: {
    label: "Espace detente",
    icon: K('<path d="M4 12c2-2 4-2 6 0s4 2 6 0 4-2 6 0M4 17c2-2 4-2 6 0s4 2 6 0 4-2 6 0M7 7c1.5-1 3-1 4.5 0"/>'),
    tone: "#6C8C3F",
  },
  populaire: {
    label: "Lieu populaire",
    icon: K('<path d="M12 21c-4 0-7-2.8-7-6.5 0-2.2 1.2-4.2 3-5.5.2 1.6 1 2.7 2 3 .2-3 1.7-5.8 4.5-7.5-.3 3 .8 5 2.5 6.5 1.2 1.1 2 2.6 2 4.5 0 3.7-3 5.5-7 5.5z"/>'),
    tone: "#D94D4D",
  },
  spot: {
    label: "Spot photo",
    icon: K('<path d="M4 8h3l1.5-2h7L17 8h3v12H4z"/><circle cx="12" cy="14" r="3.2"/>'),
    tone: "#B07CC6",
  },
};

/** Type principal d'un lieu, deduit des categories et des equipements. */
export function placeKindFor(restaurant: Restaurant): PlaceKind {
  if (restaurant.facilities.includes("Rooftop")) return "rooftop";
  if (
    restaurant.facilities.includes("Terrasse") ||
    restaurant.facilities.includes("Espace exterieur")
  ) {
    return "terrasse";
  }
  if (restaurant.category === "Cafe") return "cafe";
  if (["Fast-food", "Burger", "Snack", "Street food"].includes(restaurant.category)) {
    return "fastfood";
  }
  if (
    restaurant.ambiences.includes("Calme") ||
    restaurant.ambiences.includes("Naturelle")
  ) {
    return "detente";
  }
  if (restaurant.reviewsCount >= 250) return "populaire";
  return "restaurant";
}

export const STATUS_TONE: Record<string, string> = {
  en_attente: "#E8A23A",
  acceptee: "#3E7CB1",
  en_preparation: "#8C6239",
  prete: "#167C63",
  recuperee: "#3E7CB1",
  en_livraison: "#21976B",
  livree: "#21976B",
  annulee: "#D94D4D",
};
