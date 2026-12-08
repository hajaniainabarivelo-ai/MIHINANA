import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import type { Restaurant } from "@shared/types";
import { AMBIENCES, CATEGORIES, OCCASIONS } from "@shared/types";
import { useApp } from "@/context/AppContext";
import { api } from "@/lib/api";
import { useAsync, useDebounced } from "@/lib/hooks";
import { categoryIcon, money } from "@/lib/format";
import { RestaurantRow, RestaurantVisualCard } from "@/components/RestaurantCard";
import { SearchSuggestions } from "@/components/SearchSuggestions";
import { Button, EmptyState, Field, Icon, SectionTitle, Sheet, Skeleton } from "@/components/ui";

const BUDGETS = [5000, 10000, 20000, 30000];
const SMART_FILTERS = [
  { key: "ouvert", label: "Ouvert maintenant" },
  { key: "parking", label: "Parking" },
  { key: "wifi", label: "Wi-Fi" },
  { key: "calme", label: "Calme pour travailler" },
  { key: "terrasse", label: "Terrasse" },
  { key: "vue", label: "Avec vue" },
  { key: "budget15", label: "Moins de 15 000 Ar" },
] as const;
const SMART_FACILITY: Record<string, string> = {
  parking: "Parking",
  wifi: "Wi-Fi",
  terrasse: "Terrasse",
  vue: "Belle vue",
};

function sortByPopularity(list: Restaurant[]): Restaurant[] {
  return [...list].sort((a, b) => b.reviewsCount - a.reviewsCount).slice(0, 6);
}

function sortByRating(list: Restaurant[]): Restaurant[] {
  return [...list].sort((a, b) => b.rating - a.rating).slice(0, 6);
}

export default function Explorer() {
  const { t, location } = useApp();
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("Tous");
  const [budget, setBudget] = useState(0);
  const [customBudget, setCustomBudget] = useState("");
  const [budgetOpen, setBudgetOpen] = useState(false);
  const [moodOpen, setMoodOpen] = useState(false);
  const [occasion, setOccasion] = useState("");
  const [ambience, setAmbience] = useState("");
  const [smart, setSmart] = useState("");

  const debounced = useDebounced(query, 280);

  const state = useAsync(
    () =>
      api.restaurants({
        q: debounced,
        category,
        lat: location?.lat,
        lng: location?.lng,
        sort: "proximite",
        open: smart === "ouvert" ? "1" : undefined,
        budget: smart === "budget15" ? 15000 : undefined,
        facility: SMART_FACILITY[smart],
        occasion: occasion || undefined,
        ambience: ambience || (smart === "calme" ? "Calme" : undefined),
      }),
    [debounced, category, location?.lat, location?.lng, occasion, ambience, smart],
  );

  const restaurants = state.data?.restaurants ?? [];
  const effectiveBudget = smart === "budget15" ? 15000 : budget;
  const filtered = useMemo(
    () =>
      effectiveBudget > 0
        ? restaurants.filter((item) => item.avgPrice <= effectiveBudget)
        : restaurants,
    [restaurants, effectiveBudget],
  );

  const popular = useMemo(() => sortByPopularity(filtered), [filtered]);
  const topRated = useMemo(() => sortByRating(filtered), [filtered]);
  const openNow = useMemo(() => filtered.filter((item) => item.isOpen).slice(0, 6), [filtered]);
  const newest = useMemo(() => [...filtered].sort((a, b) => b.id - a.id).slice(0, 6), [filtered]);
  const promo = useMemo(() => filtered.filter((item) => item.promo).slice(0, 6), [filtered]);
  const featured = useMemo(() => filtered.filter((item) => item.featured).slice(0, 6), [filtered]);

  const isFiltering = Boolean(
    debounced || category !== "Tous" || budget > 0 || occasion || ambience || smart,
  );
  const moodsCount = (occasion ? 1 : 0) + (ambience ? 1 : 0);

  const applyCustomBudget = () => {
    const value = Number.parseInt(customBudget.replace(/\D/g, ""), 10);
    if (!Number.isFinite(value) || value <= 0) return;
    setBudget(value);
    setBudgetOpen(false);
  };

  return (
    <div className="screen">
      <div className="screen-pad">
        <header className="flex items-end justify-between gap-2 pt-4">
          <div>
            <p className="text-[0.7rem] font-semibold uppercase tracking-[0.16em] text-jade">
              MIHINANA · Antananarivo
            </p>
            <h1 className="mt-1 text-2xl font-extrabold tracking-tight">{t("explore.title")}</h1>
            <p className="mt-1 text-xs text-muted">
              Trouvez le bon restaurant, le bon plat, au bon prix.
            </p>
          </div>
          <Link to="/decouvrir" className="btn btn-dark btn-sm shrink-0">
            <Icon name="compass" size={14} /> Autour de moi
          </Link>
        </header>

        <div className="mt-3 flex items-center gap-2 rounded-full bg-white px-3 py-1 shadow-card ring-1 ring-black/5 dark:bg-surface-dark dark:ring-white/10">
          <Icon name="search" size={16} className="text-muted" />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Nom, plat, cuisine, quartier..."
            className="min-w-0 flex-1 bg-transparent py-2 text-[0.85rem] outline-none placeholder:text-muted/80"
            aria-label="Rechercher"
          />
                      {query ? (
            <button type="button" onClick={() => setQuery("")} aria-label="Effacer" className="text-muted">
              <Icon name="x" size={14} />
            </button>
          ) : null}
        </div>
        <SearchSuggestions query={query} onPick={setQuery} lat={location?.lat} lng={location?.lng} />
        {state.data?.search?.intents?.length ? (
          <p className="mt-1 text-[0.66rem] font-semibold text-jade">
            Recherche comprise : {state.data.search.intents.join(" · ")}
          </p>
        ) : null}


        <div className="mt-3 flex gap-1.5 overflow-x-auto pb-1 hide-scrollbar">
          <button
            type="button"
            className={`chip ${category === "Tous" ? "chip-active" : ""}`}
            onClick={() => setCategory("Tous")}
          >
            Tous
          </button>
          {CATEGORIES.map((item) => (
            <button
              key={item}
              type="button"
              className={`chip ${category === item ? "chip-active" : ""}`}
              onClick={() => setCategory(item)}
            >
              {categoryIcon(item)} {item}
            </button>
          ))}
        </div>

        <div className="mt-2 flex gap-1.5 overflow-x-auto pb-1 hide-scrollbar">
          <span className="shrink-0 self-center text-[0.6rem] font-semibold uppercase tracking-wide text-muted">
            Recherche
          </span>
          {SMART_FILTERS.map((filter) => (
            <button
              key={filter.key}
              type="button"
              className={`chip ${smart === filter.key ? "chip-active" : ""}`}
              onClick={() => setSmart(smart === filter.key ? "" : filter.key)}
            >
              {filter.label}
            </button>
          ))}
        </div>

        <div className="mt-2 grid grid-cols-[1fr_auto] gap-2">
          <button
            type="button"
            onClick={() => setMoodOpen(true)}
            className="flex items-center justify-between gap-2 rounded-[1.2rem] bg-white px-3 py-2.5 text-left text-[0.78rem] shadow-card ring-1 ring-black/5 dark:bg-surface-dark dark:ring-white/10"
          >
            <span className="min-w-0">
              <span className="block text-[0.6rem] font-semibold uppercase tracking-wide text-muted">
                Ambiance & occasion
              </span>
              <span className="block truncate font-semibold">
                {ambience || occasion || "Quelle experience recherchez-vous ?"}
              </span>
            </span>
            <span className="relative grid h-8 w-8 shrink-0 place-items-center rounded-full bg-jade/10 text-jade">
              <Icon name="sparkles" size={16} />
              {moodsCount ? (
                <span className="absolute -right-1 -top-1 grid h-4 min-w-4 place-items-center rounded-full bg-jade px-1 text-[0.55rem] font-bold text-white">
                  {moodsCount}
                </span>
              ) : null}
            </span>
          </button>
          <button
            type="button"
            onClick={state.reload}
            className="icon-btn !h-full !w-11 !rounded-[1.2rem]"
            aria-label="Actualiser les resultats"
          >
            <Icon name="trending" size={17} />
          </button>
        </div>

        <button
          type="button"
          onClick={() => setBudgetOpen(true)}
          className="mt-2 flex w-full items-center justify-between gap-2 rounded-[1.2rem] bg-ink px-3.5 py-3 text-left text-white"
        >
          <div>
            <p className="text-[0.7rem] font-semibold uppercase tracking-wide text-white/60">
              {t("explore.budget")}
            </p>
            <p className="text-[0.86rem] font-bold">
              {budget > 0 ? `Jusqu'a ${money(budget)} par personne` : "Choisir mon budget"}
            </p>
          </div>
          <span className="grid h-9 w-9 place-items-center rounded-full bg-saffron text-ink">
            <Icon name="wallet" size={17} />
          </span>
        </button>

        {state.loading ? (
          <div className="mt-4 space-y-2">
            {[0, 1, 2, 3].map((index) => (
              <Skeleton key={index} className="h-[5.6rem] w-full" />
            ))}
          </div>
        ) : state.error ? (
          <EmptyState
            title="Impossible de charger les restaurants"
            description={state.error}
            action={<Button onClick={state.reload}>Reessayer</Button>}
          />
        ) : isFiltering ? (
          <div className="mt-4">
            <SectionTitle title={`${filtered.length} resultat${filtered.length > 1 ? "s" : ""}`} />
            {filtered.length ? (
              <div className="space-y-2">
                {filtered.map((restaurant) => (
                  <RestaurantRow key={restaurant.id} restaurant={restaurant} />
                ))}
              </div>
            ) : (
              <EmptyState
                icon="wallet"
                title="Aucun restaurant dans ce budget"
                description="Essayez un budget plus eleve ou une autre categorie."
                action={
                                      <Button
                    variant="soft"
                    onClick={() => {
                      setBudget(0);
                      setCategory("Tous");
                      setQuery("");
                      setAmbience("");
                      setOccasion("");
                      setSmart("");
                    }}
                  >
                    Tout afficher
                  </Button>
                }
              />
            )}
          </div>
        ) : (
          <div className="mt-4 space-y-5">
            <section>
              <div className="mb-2 flex items-baseline justify-between gap-2">
                <h2 className="text-[0.95rem] font-bold tracking-tight">Le restaurant en images</h2>
                <Link to="/decouvrir" className="text-[0.68rem] font-semibold text-jade">
                  Toute la galerie
                </Link>
              </div>
              <div className="flex gap-2 overflow-x-auto pb-1 hide-scrollbar">
                {popular.slice(0, 4).map((restaurant) => (
                  <div key={restaurant.id} className="w-[15.5rem] shrink-0">
                    <RestaurantVisualCard restaurant={restaurant} />
                  </div>
                ))}
              </div>
            </section>

            <section>
              <SectionTitle title={t("explore.popular")} />
              <div className="flex gap-2 overflow-x-auto pb-1 hide-scrollbar">
                {popular.map((restaurant) => (
                  <div key={restaurant.id} className="w-[17rem] shrink-0">
                    <RestaurantRow restaurant={restaurant} />
                  </div>
                ))}
              </div>
            </section>

            {featured.length ? (
              <section>
                <SectionTitle title={t("explore.featured")} />
                <div className="flex gap-2 overflow-x-auto pb-1 hide-scrollbar">
                  {featured.map((restaurant) => (
                    <div key={restaurant.id} className="w-[17rem] shrink-0">
                      <RestaurantRow restaurant={restaurant} />
                    </div>
                  ))}
                </div>
              </section>
            ) : null}

            <section>
              <SectionTitle title={t("explore.top")} />
              <div className="space-y-2">
                {topRated.slice(0, 3).map((restaurant) => (
                  <RestaurantRow key={restaurant.id} restaurant={restaurant} />
                ))}
              </div>
            </section>

            {openNow.length ? (
              <section>
                <SectionTitle title={t("explore.openNow")} action="Voir tout" onAction={() => setCategory("Tous")} />
                <div className="grid grid-cols-2 gap-2">
                  {openNow.slice(0, 4).map((restaurant) => (
                    <Link
                      key={restaurant.id}
                      to={`/restaurant/${restaurant.slug}`}
                      className="overflow-hidden rounded-2xl bg-white shadow-card ring-1 ring-black/5 dark:bg-surface-dark dark:ring-white/10"
                    >
                      <div className="h-20 w-full overflow-hidden">
                        <img
                          src={restaurant.photos[0] ?? "/images/food-1.jpg"}
                          alt={restaurant.name}
                          loading="lazy"
                          className="h-full w-full object-cover"
                        />
                      </div>
                      <div className="p-2">
                        <p className="truncate text-[0.75rem] font-semibold">{restaurant.name}</p>
                        <p className="text-[0.62rem] text-muted">
                          {restaurant.rating.toFixed(1)} ★ · {money(restaurant.avgPrice)}
                        </p>
                      </div>
                    </Link>
                  ))}
                </div>
              </section>
            ) : null}

            {promo.length ? (
              <section>
                <SectionTitle title={t("explore.promo")} />
                <div className="space-y-2">
                  {promo.slice(0, 3).map((restaurant) => (
                    <div key={restaurant.id} className="relative">
                      <span className="absolute right-3 top-3 z-10 rounded-full bg-saffron px-2 py-0.5 text-[0.6rem] font-bold text-ink">
                        {restaurant.promo}
                      </span>
                      <RestaurantRow restaurant={restaurant} />
                    </div>
                  ))}
                </div>
              </section>
            ) : null}

            <section>
              <SectionTitle title={t("explore.new")} />
              <div className="flex gap-2 overflow-x-auto pb-1 hide-scrollbar">
                {newest.map((restaurant) => (
                  <div key={restaurant.id} className="w-[17rem] shrink-0">
                    <RestaurantRow restaurant={restaurant} />
                  </div>
                ))}
              </div>
            </section>

            <p className="pb-2 text-center text-[0.65rem] leading-relaxed text-muted">
              Donnees de demonstration MIHINANA · cartographie OpenStreetMap. Verifiez toujours les
              informations d'un etablissement avant de choisir votre prochaine sortie.
            </p>
          </div>
        )}
      </div>

      <Sheet
        open={moodOpen}
        title="Ambiance & occasion"
        onClose={() => setMoodOpen(false)}
        footer={
          <div className="flex gap-2">
            <Button
              variant="soft"
              className="flex-1"
              onClick={() => {
                setAmbience("");
                setOccasion("");
              }}
            >
              Reinitialiser
            </Button>
            <Button className="flex-1" onClick={() => setMoodOpen(false)}>
              Voir les resultats
            </Button>
          </div>
        }
      >
        <p className="-mt-1 text-[0.7rem] leading-relaxed text-muted">
          Les recommandations s'appuient sur les ambiances et occasions reellement renseignees par
          les etablissements, leurs photos et les avis de la communaute. Une caracteristique non
          renseignee n'est jamais presentee comme certaine.
        </p>
        <div>
          <span className="field-label">Quelle ambiance ?</span>
          <div className="flex flex-wrap gap-1.5">
            {AMBIENCES.map((item) => (
              <button
                key={item}
                type="button"
                className={`chip ${ambience === item ? "chip-active" : ""}`}
                onClick={() => setAmbience(ambience === item ? "" : item)}
              >
                {item}
              </button>
            ))}
          </div>
        </div>
        <div>
          <span className="field-label">Pour quelle occasion ?</span>
          <div className="flex flex-wrap gap-1.5">
            {OCCASIONS.map((item) => (
              <button
                key={item}
                type="button"
                className={`chip ${occasion === item ? "chip-active" : ""}`}
                onClick={() => setOccasion(occasion === item ? "" : item)}
              >
                {item}
              </button>
            ))}
          </div>
        </div>
      </Sheet>

      <Sheet
        open={budgetOpen}
        title={t("explore.budget")}
        onClose={() => setBudgetOpen(false)}
        footer={
          <Button
            className="w-full"
            onClick={() => {
              setBudgetOpen(false);
              setBudget(0);
              setCustomBudget("");
            }}
          >
            Tous les budgets
          </Button>
        }
      >
        <p className="-mt-1 text-xs text-muted">
          Nous affichons les restaurants dont le prix moyen par personne tient dans votre budget.
        </p>
        <div className="grid grid-cols-2 gap-2">
          {BUDGETS.map((value) => (
            <button
              key={value}
              type="button"
              className={`rounded-2xl px-3 py-3 text-sm font-semibold ring-1 transition ${
                budget === value
                  ? "bg-saffron text-ink ring-saffron"
                  : "bg-white text-body ring-black/5 dark:bg-surface-dark dark:text-slate-100 dark:ring-white/10"
              }`}
              onClick={() => {
                setBudget(value);
                setBudgetOpen(false);
              }}
            >
              {money(value)}
            </button>
          ))}
        </div>
        <Field label="Budget personnalise">
          <div className="flex gap-2">
            <input
              value={customBudget}
              onChange={(event) => setCustomBudget(event.target.value)}
              inputMode="numeric"
              placeholder="Ex : 12 000"
              className="field-input"
            />
            <Button onClick={applyCustomBudget}>OK</Button>
          </div>
        </Field>
      </Sheet>
    </div>
  );
}
