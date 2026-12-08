import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import type { Me, MenuItem, User } from "@shared/types";
import { api, ApiError } from "@/lib/api";
import { translate, type Lang } from "@/lib/i18n";

export type Theme = "light" | "dark";
export type Tone = "success" | "error" | "info";
export interface Toast {
  id: number;
  message: string;
  tone: Tone;
}

export interface CartLine {
  key: string;
  itemId: number;
  name: string;
  photo: string | null;
  basePrice: number;
  extra: number;
  qty: number;
  choices: Record<number, number>;
  optionsText: string;
}

interface StoredPromo {
  code: string;
  percent: number;
  label: string;
}

interface CartState {
  restaurantSlug: string | null;
  restaurantId: number | null;
  restaurantName: string;
  deliveryFee: number;
  notes: string;
  lines: CartLine[];
  promo: StoredPromo | null;
}

export interface Coords {
  lat: number;
  lng: number;
}

const EMPTY_CART: CartState = {
  restaurantSlug: null,
  restaurantId: null,
  restaurantName: "",
  deliveryFee: 0,
  notes: "",
  lines: [],
  promo: null,
};

const STORAGE = {
  cart: "mihinana_cart_v1",
  theme: "mihinana_theme",
  lang: "mihinana_lang",
  location: "mihinana_location",
  radius: "mihinana_radius_km",
};

export const DEFAULT_CENTER: Coords = { lat: -18.905, lng: 47.5215 };

export const RADIUS_OPTIONS = [
  { value: 0, label: "Tout afficher" },
  { value: 0.15, label: "150 m" },
  { value: 0.3, label: "300 m" },
  { value: 0.5, label: "500 m" },
  { value: 1, label: "1 km" },
  { value: 2, label: "2 km" },
] as const;

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function writeJson(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* quota or private mode */
  }
}

interface AppContextValue {
  me: Me | null;
  ready: boolean;
  theme: Theme;
  lang: Lang;
  setTheme: (theme: Theme) => void;
  setLang: (lang: Lang) => void;
  t: (key: string) => string;
  toasts: Toast[];
  toast: (message: string, tone?: Tone) => void;
  dismissToast: (id: number) => void;

  login: (email: string, password: string) => Promise<void>;
  register: (payload: { name: string; email: string; password: string; role?: string }) => Promise<void>;
  logout: () => Promise<void>;
  updateUser: (payload: Partial<Pick<User, "name" | "phone" | "city" | "theme" | "language">>) => Promise<void>;
  refreshMe: () => Promise<void>;
  toggleFavorite: (slug: string) => Promise<boolean>;
  isFavorite: (restaurantId: number) => boolean;

  location: Coords | null;
  setLocation: (coords: Coords | null) => void;
  radiusKm: number;
  setRadiusKm: (radiusKm: number) => void;

  cart: CartState;
  cartCount: number;
  cartSubtotal: number;
  cartDiscount: number;
  cartTotal: number;
  addToCart: (input: {
    restaurantSlug: string;
    restaurantId: number;
    restaurantName: string;
    deliveryFee: number;
    item: MenuItem;
    choices: Record<number, number>;
  }) => void;
  setQty: (key: string, qty: number) => void;
  removeLine: (key: string) => void;
  clearCart: () => void;
  setNotes: (notes: string) => void;
  applyPromo: (code: string) => Promise<void>;
  clearPromo: () => void;
}

const AppContext = createContext<AppContextValue | null>(null);

function initialTheme(): Theme {
  const stored = localStorage.getItem(STORAGE.theme);
  return stored === "dark" ? "dark" : "light";
}

function initialLang(): Lang {
  const stored = localStorage.getItem(STORAGE.lang);
  return stored === "mg" ? "mg" : "fr";
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [me, setMe] = useState<Me | null>(null);
  const [ready, setReady] = useState(false);
  const [theme, setThemeState] = useState<Theme>(() => initialTheme());
  const [lang, setLangState] = useState<Lang>(() => initialLang());
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [location, setLocationState] = useState<Coords | null>(() =>
    readJson<Coords | null>(STORAGE.location, null),
  );
  const [radiusKm, setRadiusState] = useState<number>(() => {
    const stored = Number(readJson<number>(STORAGE.radius, 0));
    return Number.isFinite(stored) && stored >= 0 ? stored : 0;
  });
  const [cart, setCart] = useState<CartState>(() => readJson<CartState>(STORAGE.cart, EMPTY_CART));
  const toastId = useRef(1);

  const toast = useCallback((message: string, tone: Tone = "info") => {
    const id = toastId.current++;
    setToasts((current) => [...current.slice(-2), { id, message, tone }]);
    window.setTimeout(() => {
      setToasts((current) => current.filter((item) => item.id !== id));
    }, 3200);
  }, []);

  const dismissToast = useCallback((id: number) => {
    setToasts((current) => current.filter((item) => item.id !== id));
  }, []);

  const refreshMe = useCallback(async () => {
    try {
      const data = await api.me();
      setMe(data);
      if (data.user.theme === "dark" || data.user.theme === "light") {
        setThemeState(data.user.theme);
      }
      if (data.user.language === "mg" || data.user.language === "fr") {
        setLangState(data.user.language);
      }
    } catch (error) {
      if (!(error instanceof ApiError) || error.status !== 401) {
        console.warn("Session indisponible", error);
      }
      setMe(null);
    } finally {
      setReady(true);
    }
  }, []);

  useEffect(() => {
    void refreshMe();
  }, [refreshMe]);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", theme === "dark");
    document.documentElement.style.colorScheme = theme;
    localStorage.setItem(STORAGE.theme, theme);
  }, [theme]);

  useEffect(() => {
    localStorage.setItem(STORAGE.lang, lang);
    document.documentElement.lang = lang === "mg" ? "mg" : "fr";
  }, [lang]);

  useEffect(() => {
    writeJson(STORAGE.cart, cart);
  }, [cart]);

  const setTheme = useCallback(
    (value: Theme) => {
      setThemeState(value);
      if (me) void api.updateMe({ theme: value }).catch(() => undefined);
    },
    [me],
  );

  const setLang = useCallback(
    (value: Lang) => {
      setLangState(value);
      if (me) void api.updateMe({ language: value }).catch(() => undefined);
    },
    [me],
  );

  const setLocation = useCallback((coords: Coords | null) => {
    setLocationState(coords);
    writeJson(STORAGE.location, coords);
  }, []);

  const setRadiusKm = useCallback((value: number) => {
    const next = Number.isFinite(value) && value >= 0 ? value : 0;
    setRadiusState(next);
    writeJson(STORAGE.radius, next);
  }, []);

  const login = useCallback(
    async (email: string, password: string) => {
      const data = await api.login(email, password);
      setMe(data);
      toast(`Bienvenue ${data.user.name.split(" ")[0]} !`, "success");
    },
    [toast],
  );

  const register = useCallback(
    async (payload: { name: string; email: string; password: string; role?: string }) => {
      const data = await api.register(payload);
      setMe(data);
      toast("Compte cree, bienvenue sur MIHINANA !", "success");
    },
    [toast],
  );

  const logout = useCallback(async () => {
    try {
      await api.logout();
    } catch {
      /* deja deconnecte */
    }
    setMe(null);
    toast("Vous etes deconnecte.", "info");
  }, [toast]);

  const updateUser = useCallback(
    async (payload: Partial<Pick<User, "name" | "phone" | "city" | "theme" | "language">>) => {
      const data = await api.updateMe(payload);
      setMe((current) => (current ? { ...current, user: data.user } : current));
    },
    [],
  );

  const isFavorite = useCallback(
    (restaurantId: number) => Boolean(me?.favorites.includes(restaurantId)),
    [me],
  );

  const toggleFavorite = useCallback(
    async (slug: string) => {
      if (!me) {
        toast("Connectez-vous pour enregistrer vos favoris.", "error");
        return false;
      }
      const data = await api.toggleFavorite(slug);
      await refreshMe();
      toast(data.favorite ? "Ajoute a vos favoris." : "Retire de vos favoris.", "success");
      return data.favorite;
    },
    [me, refreshMe, toast],
  );

  const addToCart = useCallback<AppContextValue["addToCart"]>(
    ({ restaurantSlug, restaurantId, restaurantName, deliveryFee, item, choices }) => {
      setCart((current) => {
        if (current.restaurantSlug && current.restaurantSlug !== restaurantSlug) {
          const replace = window.confirm(
            `Votre panier contient des plats de ${current.restaurantName}. Voulez-vous le remplacer par une commande chez ${restaurantName} ?`,
          );
          if (!replace) return current;
        }
        const base =
          current.restaurantSlug === restaurantSlug
            ? current
            : { ...EMPTY_CART, restaurantSlug, restaurantId, restaurantName, deliveryFee };

        const labels: string[] = [];
        let extra = 0;
        item.options.forEach((option, index) => {
          const choiceIndex = choices[index];
          if (choiceIndex === undefined) return;
          const choice = option.choices[choiceIndex];
          if (!choice) return;
          labels.push(choice.label);
          extra += choice.extra;
        });
        const key = `${item.id}|${JSON.stringify(choices)}`;

        const existing = base.lines.find((line) => line.key === key);
        const lines = existing
          ? base.lines.map((line) => (line.key === key ? { ...line, qty: line.qty + 1 } : line))
          : [
              ...base.lines,
              {
                key,
                itemId: item.id,
                name: item.name,
                photo: item.photo,
                basePrice: item.price,
                extra,
                qty: 1,
                choices,
                optionsText: labels.join(", "),
              },
            ];
        return { ...base, lines };
      });
      toast(`${item.name} ajoute au panier.`, "success");
    },
    [toast],
  );

  const setQty = useCallback((key: string, qty: number) => {
    setCart((current) => ({
      ...current,
      lines:
        qty <= 0
          ? current.lines.filter((line) => line.key !== key)
          : current.lines.map((line) => (line.key === key ? { ...line, qty } : line)),
    }));
  }, []);

  const removeLine = useCallback((key: string) => {
    setCart((current) => ({ ...current, lines: current.lines.filter((line) => line.key !== key) }));
  }, []);

  const clearCart = useCallback(() => setCart({ ...EMPTY_CART }), []);

  const setNotes = useCallback((notes: string) => setCart((current) => ({ ...current, notes })), []);

  const cartSubtotal = useMemo(
    () => cart.lines.reduce((sum, line) => sum + (line.basePrice + line.extra) * line.qty, 0),
    [cart.lines],
  );

  const cartDiscount = useMemo(
    () => (cart.promo ? Math.round((cartSubtotal * cart.promo.percent) / 100) : 0),
    [cart.promo, cartSubtotal],
  );

  const cartTotal = useMemo(
    () =>
      cart.lines.length
        ? Math.max(0, cartSubtotal + cart.deliveryFee - cartDiscount)
        : 0,
    [cart.lines.length, cart.deliveryFee, cartDiscount, cartSubtotal],
  );

  const applyPromo = useCallback(
    async (code: string) => {
      if (!cart.restaurantId) throw new Error("Ajoutez d'abord un plat au panier.");
      const data = await api.validatePromotion(code, cartSubtotal, cart.restaurantId);
      setCart((current) => ({ ...current, promo: { code: data.code, percent: data.percent, label: data.label } }));
      toast(`Code ${data.code} applique : -${data.percent}%`, "success");
    },
    [cart.restaurantId, cartSubtotal, toast],
  );

  const clearPromo = useCallback(() => setCart((current) => ({ ...current, promo: null })), []);

  const cartCount = cart.lines.reduce((sum, line) => sum + line.qty, 0);

  const value: AppContextValue = {
    me,
    ready,
    theme,
    lang,
    setTheme,
    setLang,
    t: (key: string) => translate(lang, key),
    toasts,
    toast,
    dismissToast,
    login,
    register,
    logout,
    updateUser,
    refreshMe,
    toggleFavorite,
    isFavorite,
    location,
    setLocation,
    radiusKm,
    setRadiusKm,
    cart,
    cartCount,
    cartSubtotal,
    cartDiscount,
    cartTotal,
    addToCart,
    setQty,
    removeLine,
    clearCart,
    setNotes,
    applyPromo,
    clearPromo,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp(): AppContextValue {
  const context = useContext(AppContext);
  if (!context) throw new Error("useApp doit etre utilise dans AppProvider");
  return context;
}
