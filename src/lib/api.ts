import type {
  AdCampaign,
  AdPricing,
  Address,
  AdminOverview,
  Answer,
  Challenge,
  Checkin,
  CollaborativeList,
  ContributionProfile,
  DiscoveryCollection,
  DiscoveryCollectionDetail,
  DiscoverPage,
  GalleryPhoto,
  GallerySection,
  LocalEvent,
  MenuCategory,
  MenuInput,
  Me,
  Moment,
  Order,
  Post,
  Promotion,
  Question,
  Recommendation,
  Reservation,
  Restaurant,
  RestaurantDetail,
  Review,
  Spot,
  Stats,
  SurpriseSuggestion,
  SearchMeta,
  SearchSuggestion,
  User,
  VisibilityStats,
} from "@shared/types";

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(`/api/v1${path}`, {
    credentials: "include",
    ...init,
    headers: {
      ...(init.body ? { "Content-Type": "application/json" } : {}),
      ...(init.headers ?? {}),
    },
  });
  const text = await res.text();
  const data = text ? JSON.parse(text) : null;
  if (!res.ok) {
    throw new ApiError((data && data.error) || "Une erreur est survenue.", res.status);
  }
  return data as T;
}

const post = <T>(path: string, body: unknown) =>
  request<T>(path, { method: "POST", body: JSON.stringify(body) });
const patch = <T>(path: string, body: unknown) =>
  request<T>(path, { method: "PATCH", body: JSON.stringify(body) });
const del = <T>(path: string) => request<T>(path, { method: "DELETE" });

function query(params: Record<string, string | number | undefined | null>): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === "") continue;
    search.set(key, String(value));
  }
  const text = search.toString();
  return text ? `?${text}` : "";
}

export interface OrdersConsole {
  restaurant: Restaurant | null;
  menu: MenuCategory[];
  orders: Order[];
  promotions: Promotion[];
  gallery: GalleryPhoto[];
  spots: Spot[];
  visibility: VisibilityStats;
  adCampaigns: AdCampaign[];
  adStats: { organic: VisibilityStats; sponsored: AdCampaign["stats"] };
  reservations: Reservation[];
  stats: {
    orders: number;
    revenue: number;
    pending: number;
    averageBasket: number;
    rating: number;
    reviewsCount: number;
  } | null;
}

export interface Contributor {
  id: number;
  name: string;
  avatar: string | null;
  posts: number;
  reviews: number;
  followers: number;
  score: number;
}

export const api = {
  me: () => request<Me>("/me"),
  login: (email: string, password: string) => post<Me>("/auth/login", { email, password }),
  register: (payload: { name: string; email: string; password: string; role?: string; phone?: string }) =>
    post<Me>("/auth/register", payload),
  logout: () => post<{ ok: true }>("/auth/logout", {}),
  updateMe: (payload: Partial<Pick<User, "name" | "phone" | "city" | "avatar" | "language" | "theme">>) =>
    patch<{ user: User }>("/me", payload),

  restaurants: (params: {
    q?: string;
    category?: string;
    open?: string;
    budget?: number;
    sort?: string;
    lat?: number;
    lng?: number;
    mine?: string;
    occasion?: string;
    ambience?: string;
    facility?: string;
  }) => request<{ restaurants: Restaurant[]; search?: SearchMeta }>(`/restaurants${query(params)}`),
  searchSuggestions: (params: { q: string; lat?: number; lng?: number }) =>
    request<{ suggestions: SearchSuggestion[] }>(`/search/suggestions${query(params)}`),
  restaurant: (slug: string) => request<RestaurantDetail>(`/restaurants/${encodeURIComponent(slug)}`),
  createRestaurant: (payload: Record<string, unknown>) =>
    post<{ restaurant: Restaurant }>("/restaurants", payload),
  updateRestaurant: (slug: string, payload: Record<string, unknown>) =>
    patch<{ restaurant: Restaurant }>(`/restaurants/${encodeURIComponent(slug)}`, payload),
  toggleFavorite: (slug: string) =>
    post<{ favorite: boolean }>(`/restaurants/${encodeURIComponent(slug)}/favorite`, {}),
  addReview: (
    slug: string,
    rating: number,
    text: string,
    aspects?: { food: number; service: number; ambience: number; decor: number; value: number; cleanliness: number },
  ) =>
    post<{ reviewId: number }>(`/restaurants/${encodeURIComponent(slug)}/reviews`, {
      rating,
      text,
      aspects,
    }),
  moderateReview: (id: number, hidden: boolean) => patch<{ ok: true }>(`/reviews/${id}`, { hidden }),

  addGalleryPhoto: (
    slug: string,
    payload: { category: GallerySection; url: string; caption?: string },
  ) => post<{ photo: GalleryPhoto }>(`/restaurants/${encodeURIComponent(slug)}/gallery`, payload),
  deleteGalleryPhoto: (id: number) => del<{ ok: true }>(`/gallery/${id}`),
  moderateGalleryPhoto: (id: number, approved: boolean) =>
    patch<{ ok: true }>(`/admin/gallery/${id}`, { approved }),

  spots: (limit = 60) => request<{ spots: Spot[] }>(`/spots${query({ limit })}`),
  createSpot: (
    slug: string,
    payload: { name: string; description?: string; photo?: string; lat?: number; lng?: number },
  ) => post<{ spot: Spot }>(`/restaurants/${encodeURIComponent(slug)}/spots`, payload),
  addSpotPhoto: (id: number, url: string) =>
    post<{ spot: Spot }>(`/spots/${id}/photos`, { url }),
  moderateSpot: (id: number, approved: boolean) =>
    patch<{ ok: true }>(`/admin/spots/${id}`, { approved }),

  moments: (params: {
    scope?: "all" | "following" | "mine";
    occasion?: string;
    restaurantSlug?: string;
    limit?: number;
  } = {}) => request<{ moments: Moment[] }>(`/moments${query(params)}`),
  createMoment: (payload: {
    text: string;
    occasion: string;
    visitDate?: string;
    rating?: number;
    photos?: string[];
    restaurantSlug?: string;
  }) => post<{ moment: Moment }>("/moments", payload),
  reactMoment: (id: number) =>
    post<{ reacted: boolean; reactions: number }>(`/moments/${id}/reaction`, {}),
  commentMoment: (id: number, text: string) =>
    post<{ moment: Moment }>(`/moments/${id}/comments`, { text }),
  moderateMoment: (id: number, hidden: boolean) =>
    patch<{ ok: true }>(`/admin/moments/${id}`, { hidden }),

  report: (kind: string, targetId: number, reason: string) =>
    post<{ ok: true }>("/reports", { kind, targetId, reason }),
  resolveReport: (id: number, hideContent: boolean) =>
    patch<{ ok: true }>(`/admin/reports/${id}`, { resolved: true, hideContent }),

  trackView: (slug: string, kind: string) =>
    post<{ ok: true }>(`/restaurants/${encodeURIComponent(slug)}/view`, { kind }),

  discover: (lat?: number, lng?: number, neighborhood?: string) =>
    request<DiscoverPage>(`/discover${query({ lat, lng, neighborhood })}`),
  recommendations: (params: {
    lat?: number;
    lng?: number;
    occasion?: string;
    ambience?: string;
    budget?: number;
  }) => request<{ recommendations: Recommendation[] }>(`/recommendations${query(params)}`),
  surprise: (params: {
    lat?: number;
    lng?: number;
    budget?: number;
    radiusKm?: number;
    exclude?: string;
  }) =>
    request<{ suggestion: SurpriseSuggestion; alternatives: Restaurant[] }>(
      `/surprise${query(params)}`,
    ),
  contributions: (userId: number) =>
    request<{ profile: ContributionProfile }>(`/users/${userId}/contributions`),

  ads: (params: {
    placement: string;
    lat?: number;
    lng?: number;
    radiusKm?: number;
    limit?: number;
  }) => request<{ campaigns: AdCampaign[]; pricing: AdPricing }>(`/ads${query(params)}`),
  trackAd: (id: number, kind: string) =>
    post<{ ok: true }>(`/ads/${id}/event`, { kind }),
  collections: () => request<{ collections: DiscoveryCollection[] }>("/collections"),
  collection: (slug: string) =>
    request<DiscoveryCollectionDetail>(`/collections/${encodeURIComponent(slug)}`),
  createCollection: (payload: { title: string; subtitle?: string; cover?: string; restaurantSlug?: string }) =>
    post<{ collection: DiscoveryCollection }>("/collections", payload),
  addCollectionItem: (slug: string, restaurantSlug: string) =>
    post<DiscoveryCollectionDetail>(`/collections/${encodeURIComponent(slug)}/items`, {
      restaurantSlug,
    }),

  lists: () =>
    request<{ lists: CollaborativeList[]; invitations: CollaborativeList[] }>("/lists"),
  list: (id: number) => request<{ list: CollaborativeList }>(`/lists/${id}`),
  createList: (payload: { title: string; description?: string; cover?: string; restaurantSlug?: string }) =>
    post<{ list: CollaborativeList }>("/lists", payload),
  joinList: (id: number) => post<{ list: CollaborativeList }>(`/lists/${id}/join`, {}),
  inviteList: (id: number, emails: string) =>
    post<{ list: CollaborativeList }>(`/lists/${id}/invite`, { emails }),
  addListItem: (id: number, restaurantSlug: string) =>
    post<{ list: CollaborativeList }>(`/lists/${id}/items`, { restaurantSlug }),
  voteListItem: (id: number, restaurantSlug: string) =>
    post<{ list: CollaborativeList }>(`/lists/${id}/votes`, { restaurantSlug }),

  checkin: (slug: string) =>
    post<{ checkins: Checkin[] }>(`/restaurants/${encodeURIComponent(slug)}/checkin`, {}),
  challenges: () => request<{ challenges: Challenge[] }>("/challenges"),
  joinChallenge: (id: number) =>
    post<{ joined: boolean; participants: number }>(`/challenges/${id}/join`, {}),
  events: () => request<{ events: LocalEvent[] }>("/events"),
  attendEvent: (id: number) =>
    post<{ attending: boolean; attendees: number }>(`/events/${id}/attend`, {}),
  questions: (params: { restaurant?: string; limit?: number } = {}) =>
    request<{ questions: Question[] }>(`/questions${query(params)}`),
  askQuestion: (payload: { restaurantSlug: string; text: string }) =>
    post<{ question: Question }>("/questions", payload),
  answerQuestion: (id: number, text: string) =>
    post<{ question: Question }>(`/questions/${id}/answers`, { text }),
  reservations: () => request<{ reservations: Reservation[] }>("/reservations"),
  createReservation: (
    slug: string,
    payload: { date: string; time: string; partySize: number; note?: string },
  ) => post<{ reservation: Reservation }>(`/restaurants/${encodeURIComponent(slug)}/reservations`, payload),
  updateReservation: (id: number, status: string) =>
    patch<{ reservation: Reservation }>(`/reservations/${id}`, { status }),

  createMenuCategory: (slug: string, name: string) =>
    post<{ categoryId: number }>(`/restaurants/${encodeURIComponent(slug)}/menu/categories`, { name }),
  createMenuItem: (slug: string, payload: MenuInput) =>
    post<{ itemId: number }>(`/restaurants/${encodeURIComponent(slug)}/menu/items`, payload),
  updateMenuItem: (id: number, payload: Record<string, unknown>) =>
    patch<{ ok: true }>(`/menu/items/${id}`, payload),
  deleteMenuItem: (id: number) => del<{ ok: true }>(`/menu/items/${id}`),

  feed: (scope: "all" | "following" | "mine" = "all") =>
    request<{ posts: Post[] }>(`/feed${query({ scope })}`),
  createPost: (payload: { text: string; photo?: string; restaurantSlug?: string }) =>
    post<{ post: Post }>("/posts", payload),
  likePost: (id: number) => post<{ liked: boolean; likes: number }>(`/posts/${id}/like`, {}),
  commentPost: (id: number, text: string) => post<{ post: Post }>(`/posts/${id}/comments`, { text }),
  follow: (userId: number) => post<{ following: boolean }>(`/users/${userId}/follow`, {}),
  contributors: () => request<{ contributors: Contributor[] }>("/contributors"),

  addresses: () => request<{ addresses: Address[] }>("/addresses"),
  createAddress: (payload: Omit<Address, "id">) => post<{ ok: true }>("/addresses", payload),
  deleteAddress: (id: number) => del<{ ok: true }>(`/addresses/${id}`),

  validatePromotion: (code: string, subtotal: number, restaurantId: number) =>
    post<{ code: string; percent: number; label: string; discount: number }>("/promotions/validate", {
      code,
      subtotal,
      restaurantId,
    }),

  orders: (scope: "mine" | "restaurant" | "courier" | "all" = "mine") =>
    request<{ orders: Order[] }>(`/orders${query({ scope })}`),
  order: (code: string) => request<{ order: Order }>(`/orders/${encodeURIComponent(code)}`),
  createOrder: (payload: {
    restaurantSlug: string;
    address: string;
    lat: number;
    lng: number;
    items: { itemId: number; qty: number; choices: number[] }[];
    promo?: string;
    paymentMethod: string;
    notes?: string;
  }) => post<{ order: Order }>("/orders", payload),
  updateOrderStatus: (id: number, status: string) =>
    patch<{ order: Order }>(`/orders/${id}/status`, { status }),

  console: () => request<OrdersConsole>("/console"),
  createPromotion: (payload: { code: string; percent: number; label: string }) =>
    post<{ code: string; percent: number }>("/console/promotions", payload),
  togglePromotion: (id: number, active: boolean) =>
    patch<{ ok: true }>(`/console/promotions/${id}`, { active }),

  admin: () => request<AdminOverview>("/admin/overview"),
  adminUpdateAd: (id: number, payload: { status?: string; budget?: number; cpm?: number; cpc?: number; paid?: boolean }) =>
    patch<{ ok: true }>(`/admin/ads/${id}`, payload),
  adminUpdateAdvertiser: (id: number, status: string) =>
    patch<{ ok: true }>(`/admin/advertisers/${id}`, { status }),
  adminUpdateAdPricing: (payload: { cpm: number; cpc: number }) =>
    patch<{ pricing: AdPricing }>("/admin/ad-pricing", payload),
  adminUpdateSubscription: (restaurantId: number, payload: { plan?: string; status?: string; renewalAt?: string }) =>
    patch<{ ok: true }>(`/admin/subscriptions/${restaurantId}`, payload),
  adminSetRole: (userId: number, role: string) => patch<{ ok: true }>(`/admin/users/${userId}`, { role }),
  adminSetRestaurantStatus: (id: number, status: string) =>
    patch<{ ok: true }>(`/admin/restaurants/${id}/status`, { status }),
  adminVerifyCourier: (id: number, verified: boolean) =>
    patch<{ ok: true }>(`/admin/couriers/${id}`, { verified }),

  courierAvailability: (available: boolean, vehicle: string) =>
    patch<{ available: boolean }>("/courier", { available, vehicle }),
  courierStats: () =>
    request<{ deliveries: number; active: Order[]; earnings: number }>("/courier/stats"),
};

export type {
  Stats,
  Review,
  Restaurant,
  Order,
  Promotion,
  Post,
  GalleryPhoto,
  Spot,
  Moment,
  ContributionProfile,
  DiscoverPage,
  Recommendation,
  VisibilityStats,
  AdCampaign,
  AdPricing,
  Answer,
  Challenge,
  Checkin,
  CollaborativeList,
  DiscoveryCollection,
  DiscoveryCollectionDetail,
  LocalEvent,
  Question,
  Reservation,
};
