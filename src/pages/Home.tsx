import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import type { Map as MapLibreMap } from "maplibre-gl";
import type { Restaurant, Spot } from "@shared/types";
import { CATEGORIES } from "@shared/types";
import { useApp, DEFAULT_CENTER } from "@/context/AppContext";
import { api } from "@/lib/api";
import { useAsync, useDebounced } from "@/lib/hooks";
import { PLACE_KINDS, money } from "@/lib/format";
import MapView from "@/components/MapView";
import { SponsoredBanner, usePlacementAds } from "@/components/Ads";
import {
  RestaurantPreview,
  RestaurantRow,
  RestaurantVisualCard,
} from "@/components/RestaurantCard";
import { Button, EmptyState, Field, Icon, Sheet, Skeleton } from "@/components/ui";

export default function Home() {
  const { t, theme, setTheme, location, setLocation, cartCount, toast, ready } = useApp();
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<string>("Tous");
  const [openOnly, setOpenOnly] = useState(false);
  const [budget, setBudget] = useState(0);
  const [sort, setSort] = useState("proximite");
  const [mode, setMode] = useState<"map" | "list">("map");
  const [selected, setSelected] = useState<Restaurant | null>(null);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [center, setCenter] = useState(location ?? DEFAULT_CENTER);
  const [locating, setLocating] = useState(false);
  const [zone, setZone] = useState<{ ids: number[]; center: { lat: number; lng: number } } | null>(null);
  const [zoneOpen, setZoneOpen] = useState(false);
  const [zoneOnly, setZoneOnly] = useState(false);
  const [kindsOpen, setKindsOpen] = useState(false);
  const [spotPreview, setSpotPreview] = useState<Spot | null>(null);
  const mapRef = useRef<MapLibreMap | null>(null);

  const debouncedQuery = useDebounced(query, 280);

  const locate = useCallback(
    (silent = false) => {
      if (!navigator.geolocation) {
        if (!silent) toast("La geolocalisation n'est pas disponible sur cet appareil.", "error");
        return;
      }
      setLocating(true);
      navigator.geolocation.getCurrentPosition(
        (position) => {
          const coords = { lat: position.coords.latitude, lng: position.coords.longitude };
          setLocation(coords);
          setCenter(coords);
          setLocating(false);
          mapRef.current?.flyTo({ center: [coords.lng, coords.lat], zoom: 14.6, duration: 900 });
        },
        () => {
          setLocating(false);
          if (!silent) {
            toast("Position indisponible. La carte reste centree sur Antananarivo.", "info");
          }
        },
        { enableHighAccuracy: true, timeout: 8000, maximumAge: 60000 },
      );
    },
    [mapRef, setLocation, toast],
  );

  useEffect(() => {
    if (!ready) return;
    if (location) setCenter(location);
    else locate(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready]);

  const state = useAsync(
    () =>
      api.restaurants({
        q: debouncedQuery,
        category,
        open: openOnly ? "1" : "",
        budget: budget || undefined,
        sort,
        lat: location?.lat,
        lng: location?.lng,
      }),
    [debouncedQuery, category, openOnly, budget, sort, location?.lat, location?.lng],
  );

  const spotsState = useAsync(() => api.spots(80), []);
  const spots = spotsState.data?.spots ?? [];
  const homeAds = usePlacementAds("home", {
    lat: location?.lat,
    lng: location?.lng,
    limit: 1,
  });
  const mapAds = useAsync(
    () => api.ads({ placement: "map", lat: location?.lat, lng: location?.lng, limit: 4 }),
    [location?.lat, location?.lng],
  );
  const sponsoredIds = useMemo(
    () => (mapAds.data?.campaigns ?? []).map((campaign) => campaign.restaurantId),
    [mapAds.data?.campaigns],
  );
  const restaurants = state.data?.restaurants ?? [];
  const nearby = useMemo(() => restaurants.slice(0, 10), [restaurants]);
  const zoneRestaurants = useMemo(
    () =>
      zoneOnly && zone
        ? restaurants.filter((restaurant) => zone.ids.includes(restaurant.id))
        : restaurants,
    [restaurants, zone, zoneOnly],
  );
  const zoneItems = useMemo(
    () => (zone ? restaurants.filter((restaurant) => zone.ids.includes(restaurant.id)) : []),
    [restaurants, zone],
  );

  useEffect(() => {
    if (!selected) return;
    const fresh = restaurants.find((item) => item.id === selected.id);
    if (fresh && fresh !== selected) setSelected(fresh);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [restaurants]);

  const filtersCount = (openOnly ? 1 : 0) + (budget ? 1 : 0) + (sort !== "proximite" ? 1 : 0);

  return (
    <div className="absolute inset-0 overflow-hidden">
      {mode === "map" ? (
        <MapView
          restaurants={restaurants}
          spots={spots}
          center={center}
          theme={theme}
          selectedId={selected?.id ?? null}
          sponsoredIds={sponsoredIds}
          onSelect={setSelected}
          onSpot={setSpotPreview}
          onViewport={({ ids, center: viewCenter }) => setZone({ ids, center: viewCenter })}
          userLocation={location}
          mapRef={mapRef}
        />
      ) : (
        <div className="screen absolute inset-0 pb-[11rem] pt-[9.5rem]">
          <div className="space-y-2 px-3">
            {homeAds.campaign ? (
              <SponsoredBanner campaign={homeAds.campaign} compact />
            ) : null}
            {zoneOnly ? (
              <div className="flex items-center justify-between gap-2 rounded-2xl bg-jade/10 px-3 py-2 text-[0.7rem] font-semibold text-jade">
                <span>
                  Zone exploree : {zoneRestaurants.length} adresse{zoneRestaurants.length > 1 ? "s" : ""}
                </span>
                <button type="button" onClick={() => setZoneOnly(false)} className="font-bold">
                  Tout afficher
                </button>
              </div>
            ) : null}
            {state.loading ? (
              [0, 1, 2].map((index) => <Skeleton key={index} className="h-[5.6rem] w-full" />)
            ) : zoneRestaurants.length ? (
              zoneRestaurants.map((restaurant) => (
                <RestaurantRow key={restaurant.id} restaurant={restaurant} />
              ))
            ) : (
              <EmptyState
                title="Aucun restaurant trouve"
                description="Essayez une autre recherche ou ajustez vos filtres."
                action={
                  <Button
                    variant="soft"
                    onClick={() => {
                      setQuery("");
                      setCategory("Tous");
                      setBudget(0);
                      setOpenOnly(false);
                      setZoneOnly(false);
                    }}
                  >
                    Reinitialiser
                  </Button>
                }
              />
            )}
          </div>
        </div>
      )}

      {/* En-tete flottant */}
      <header className="pointer-events-none absolute inset-x-0 top-0 z-20 px-3 pt-3">
        <div className="pointer-events-auto flex items-center justify-between gap-2">
          <Link
            to="/"
            className="flex items-center gap-2 rounded-full bg-white/95 px-3 py-1.5 shadow-card ring-1 ring-black/5 dark:bg-surface-dark/95 dark:ring-white/10"
          >
            <span className="grid h-6 w-6 place-items-center rounded-full bg-ink text-[0.7rem] font-extrabold text-saffron dark:bg-saffron dark:text-ink">
              M
            </span>
            <span className="text-[0.95rem] font-extrabold tracking-tight">MIHINANA</span>
          </Link>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              className="icon-btn"
              aria-label="Changer de theme"
              onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
            >
              <Icon name={theme === "dark" ? "sun" : "moon"} size={17} />
            </button>
            <button
              type="button"
              className="icon-btn relative"
              aria-label="Mon panier"
              onClick={() => navigate("/panier")}
            >
              <Icon name="bag" size={17} />
              {cartCount > 0 ? (
                <span className="absolute -right-0.5 -top-0.5 grid h-4 min-w-4 place-items-center rounded-full bg-saffron px-1 text-[0.55rem] font-bold text-ink">
                  {cartCount}
                </span>
              ) : null}
            </button>
          </div>
        </div>

        <div className="pointer-events-auto mt-2 flex items-center gap-1.5 rounded-full bg-white/95 px-3 py-1 shadow-card ring-1 ring-black/5 dark:bg-surface-dark/95 dark:ring-white/10">
          <Icon name="search" size={16} className="text-muted" />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={t("home.search")}
            className="min-w-0 flex-1 bg-transparent py-2 text-[0.82rem] outline-none placeholder:text-muted/80"
            aria-label={t("home.search")}
          />
          {query ? (
            <button type="button" className="text-muted" onClick={() => setQuery("")} aria-label="Effacer">
              <Icon name="x" size={14} />
            </button>
          ) : null}
          <span className="h-4 w-px bg-black/10 dark:bg-white/15" />
          <button
            type="button"
            onClick={() => setFiltersOpen(true)}
            className="relative flex items-center gap-1 py-1 pl-0.5 text-[0.72rem] font-semibold text-body dark:text-slate-200"
            aria-label="Filtres"
          >
            <Icon name="filter" size={15} />
            Filtres
            {filtersCount > 0 ? (
              <span className="grid h-3.5 min-w-3.5 place-items-center rounded-full bg-jade px-1 text-[0.55rem] font-bold text-white">
                {filtersCount}
              </span>
            ) : null}
          </button>
        </div>

        <div className="pointer-events-auto mt-2 flex gap-1.5 overflow-x-auto pb-1 hide-scrollbar">
          <button
            type="button"
            className={`chip ${category === "Tous" ? "chip-active" : ""}`}
            onClick={() => setCategory("Tous")}
          >
            {t("home.all")}
          </button>
          {CATEGORIES.map((item) => (
            <button
              key={item}
              type="button"
              className={`chip ${category === item ? "chip-active" : ""}`}
              onClick={() => setCategory(item)}
            >
              {item}
            </button>
          ))}
        </div>
      </header>

      <button
        type="button"
        onClick={() => locate()}
        className="icon-btn absolute right-3 top-1/2 z-10 -translate-y-1/2"
        aria-label={t("home.recenter")}
        title={t("home.recenter")}
      >
        {locating ? (
          <span className="h-4 w-4 animate-spin rounded-full border-2 border-jade border-t-transparent" />
        ) : (
          <Icon name="locate" size={18} className="text-jade" />
        )}
      </button>

      <button
        type="button"
        onClick={() => setKindsOpen(true)}
        className="icon-btn absolute right-3 top-[60%] z-10"
        aria-label="Types de lieux sur la carte"
        title="Types de lieux"
      >
        <Icon name="map" size={18} className="text-jade" />
      </button>

      <div className="absolute inset-x-2 bottom-[4.6rem] z-20">
        {mode === "map" && homeAds.campaign && !selected ? (
          <div className="mb-2">
            <SponsoredBanner campaign={homeAds.campaign} compact />
          </div>
        ) : null}
        {mode === "map" && zone ? (
          <div className="mb-2 flex justify-center">
            <button
              type="button"
              onClick={() => setZoneOpen(true)}
              className="flex items-center gap-1.5 rounded-full bg-ink px-3 py-1.5 text-[0.7rem] font-semibold text-white shadow-card dark:bg-white dark:text-ink"
            >
              <Icon name="compass" size={14} className="text-saffron" />
              Explorer cette zone ({zoneItems.length})
            </button>
          </div>
        ) : null}
        {selected ? (
          <RestaurantPreview
            restaurant={selected}
            onClose={() => setSelected(null)}
            onDetails={() => navigate(`/restaurant/${selected.slug}`)}
            onOrder={() => navigate(`/restaurant/${selected.slug}`)}
          />
        ) : (
          <div className="animate-fade-up rounded-[1.5rem] bg-white/95 p-3 shadow-[0_20px_50px_-25px_rgba(17,24,32,0.75)] ring-1 ring-black/5 backdrop-blur dark:bg-surface-dark/95 dark:ring-white/10">
            <div className="flex items-center justify-between gap-2">
              <div>
                <p className="text-[0.9rem] font-extrabold">{t("home.nearby")}</p>
                <p className="text-[0.68rem] text-muted">
                  {state.loading
                    ? "Recherche des restaurants..."
                    : `${restaurants.length} ${t("home.restaurants")} · ${money(
                        restaurants.length
                          ? Math.round(
                              restaurants.reduce((sum, item) => sum + item.avgPrice, 0) / restaurants.length,
                            )
                          : 0,
                      )} en moyenne`}
                </p>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  className="chip !px-2 !py-1"
                  onClick={() => setMode(mode === "map" ? "list" : "map")}
                >
                  <Icon name={mode === "map" ? "list" : "map"} size={12} />
                  {mode === "map" ? t("home.list") : t("home.map")}
                </button>
                <Link to="/decouvrir" className="text-[0.7rem] font-semibold text-jade">
                  Decouvrir
                </Link>
              </div>
            </div>

            <div className="mt-2 flex gap-2 overflow-x-auto pb-0.5 hide-scrollbar">
              {state.loading
                ? [0, 1, 2].map((index) => <Skeleton key={index} className="h-[5.1rem] w-[9.5rem] shrink-0" />)
                : state.error
                  ? (
                      <div className="flex w-full items-center justify-between gap-2 rounded-2xl bg-danger/10 p-2 text-[0.7rem] text-danger">
                        <span>{state.error}</span>
                        <Button variant="soft" className="btn-sm" onClick={state.reload}>
                          Reessayer
                        </Button>
                      </div>
                    )
                  : nearby.length
                    ? nearby
                        .slice(0, 6)
                        .map((restaurant) => (
                          <button
                            key={restaurant.id}
                            type="button"
                            onClick={() => {
                              setSelected(restaurant);
                              mapRef.current?.flyTo({
                                center: [restaurant.lng, restaurant.lat],
                                zoom: 15,
                                duration: 700,
                              });
                            }}
                            className="w-[9.6rem] shrink-0 overflow-hidden rounded-2xl bg-sand text-left ring-1 ring-black/5 dark:bg-night/60 dark:ring-white/10"
                          >
                            <div className="h-12 w-full overflow-hidden">
                              <img
                                src={restaurant.photos[0] ?? "/images/food-1.jpg"}
                                alt={restaurant.name}
                                loading="lazy"
                                className="h-full w-full object-cover"
                              />
                            </div>
                            <div className="px-2 py-1.5">
                              <p className="truncate text-[0.72rem] font-semibold">{restaurant.name}</p>
                              <p className="text-[0.6rem] text-muted">
                                {restaurant.rating.toFixed(1)} ★ · {money(restaurant.avgPrice)}
                              </p>
                            </div>
                          </button>
                        ))
                    : (
                        <p className="text-[0.72rem] text-muted">
                          Aucun restaurant pour ces filtres. Ajustez la recherche ou le budget.
                        </p>
                      )}
            </div>
          </div>
        )}
      </div>

      <Sheet
        open={filtersOpen}
        title="Filtres"
        onClose={() => setFiltersOpen(false)}
        footer={
          <div className="flex gap-2">
            <Button
              variant="soft"
              className="flex-1"
              onClick={() => {
                setOpenOnly(false);
                setBudget(0);
                setSort("proximite");
              }}
            >
              Reinitialiser
            </Button>
            <Button className="flex-1" onClick={() => setFiltersOpen(false)}>
              Voir les {restaurants.length} restaurants
            </Button>
          </div>
        }
      >
        <Field label="Ouverts maintenant">
          <button
            type="button"
            onClick={() => setOpenOnly(!openOnly)}
            className={`flex w-full items-center justify-between rounded-2xl px-3 py-2.5 text-sm ${
              openOnly ? "bg-jade text-white" : "bg-white text-body dark:bg-surface-dark dark:text-slate-100"
            }`}
          >
            {openOnly ? "Uniquement les restaurants ouverts" : "Tous les restaurants"}
            <Icon name={openOnly ? "check" : "chevron-down"} size={16} />
          </button>
        </Field>

        <Field label="Budget maximum par personne">
          <div className="flex flex-wrap gap-1.5">
            {[0, 5000, 10000, 20000, 30000].map((value) => (
              <button
                key={value}
                type="button"
                className={`chip ${budget === value ? "chip-active" : ""}`}
                onClick={() => setBudget(value)}
              >
                {value === 0 ? "Tous budgets" : `≤ ${money(value)}`}
              </button>
            ))}
          </div>
        </Field>

        <Field label="Trier par">
          <div className="flex flex-wrap gap-1.5">
            {[
              { value: "proximite", label: "Proximite" },
              { value: "note", label: "Note" },
              { value: "prix", label: "Prix" },
              { value: "populaire", label: "Popularite" },
            ].map((option) => (
              <button
                key={option.value}
                type="button"
                className={`chip ${sort === option.value ? "chip-active" : ""}`}
                onClick={() => setSort(option.value)}
              >
                {option.label}
              </button>
            ))}
          </div>
        </Field>

        <div className="rounded-2xl bg-saffron/15 p-3 text-[0.7rem] leading-relaxed text-body/80 dark:text-slate-200/80">
          Les restaurants affiches proviennent de la base de demonstration MIHINANA. Les donnees
          cartographiques sont fournies par OpenStreetMap : certains etablissements du quartier peuvent
          ne pas y figurer.
        </div>
      </Sheet>

      <Sheet
        open={zoneOpen}
        title="Explorer cette zone"
        onClose={() => setZoneOpen(false)}
        footer={
          <div className="flex gap-2">
            <Button variant="soft" className="flex-1" onClick={() => setZoneOpen(false)}>
              Rester sur la carte
            </Button>
            <Button
              className="flex-1"
              onClick={() => {
                setZoneOnly(true);
                setMode("list");
                setSelected(null);
                setZoneOpen(false);
              }}
            >
              Afficher la liste
            </Button>
          </div>
        }
      >
        <p className="-mt-1 text-[0.7rem] leading-relaxed text-muted">
          {zoneItems.length} adresse{zoneItems.length > 1 ? "s" : ""} visible
          {zoneItems.length > 1 ? "s" : ""} dans cette zone. Les etablissements les mieux
          notes et les lieux les plus apprecies sont mis en avant.
        </p>
        {zoneItems.length ? (
          <div className="grid grid-cols-2 gap-2">
            {[...zoneItems]
              .sort((a, b) => b.rating - a.rating)
              .map((restaurant) => (
                <RestaurantVisualCard key={restaurant.id} restaurant={restaurant} compact />
              ))}
          </div>
        ) : (
          <EmptyState
            icon="map"
            title="Aucune adresse dans cette zone"
            description="Deplacez la carte vers un autre quartier ou elargissez vos filtres."
          />
        )}
      </Sheet>

      <Sheet open={kindsOpen} title="Types de lieux" onClose={() => setKindsOpen(false)}>
        <p className="-mt-1 text-[0.7rem] leading-relaxed text-muted">
          Les marqueurs de la carte sont differencies pour distinguer les lieux sans la surcharger.
          Les spots photo apparaissent a partir d'un zoom de quartier.
        </p>
        <div className="grid grid-cols-2 gap-2">
          {(Object.keys(PLACE_KINDS) as (keyof typeof PLACE_KINDS)[]).map((kind) => (
            <div
              key={kind}
              className="flex items-center gap-2 rounded-2xl bg-white px-2.5 py-2 text-[0.74rem] ring-1 ring-black/5 dark:bg-surface-dark dark:ring-white/10"
            >
              <span
                className="grid h-8 w-8 place-items-center rounded-full"
                style={{ backgroundColor: `${PLACE_KINDS[kind].tone}22`, color: PLACE_KINDS[kind].tone }}
                dangerouslySetInnerHTML={{ __html: PLACE_KINDS[kind].icon }}
              />
              <span className="font-semibold">{PLACE_KINDS[kind].label}</span>
            </div>
          ))}
        </div>
        <p className="text-[0.62rem] leading-relaxed text-muted">
          Les spots photo sont ajoutes par les restaurateurs ou proposes par la communaute puis
          valides. MIHINANA n'invente pas de spot automatiquement.
        </p>
      </Sheet>

      <Sheet
        open={Boolean(spotPreview)}
        title={spotPreview?.name ?? "Spot photo"}
        onClose={() => setSpotPreview(null)}
        footer={
          spotPreview ? (
            <Link
              to={`/restaurant/${spotPreview.restaurantSlug}`}
              className="btn btn-primary w-full"
              onClick={() => setSpotPreview(null)}
            >
              <Icon name="store" size={15} /> Voir {spotPreview.restaurantName}
            </Link>
          ) : null
        }
      >
        {spotPreview?.photo ? (
          <img
            src={spotPreview.photo}
            alt={spotPreview.name}
            className="h-44 w-full rounded-2xl object-cover"
          />
        ) : null}
        <p className="text-[0.76rem] leading-relaxed text-muted">{spotPreview?.description}</p>
        <p className="text-[0.66rem] text-muted">
          {spotPreview?.photos.length ?? 0} photo{(spotPreview?.photos.length ?? 0) > 1 ? "s" : ""}{" "}
          de la communaute · {spotPreview?.restaurantName}
        </p>
      </Sheet>
    </div>
  );
}
