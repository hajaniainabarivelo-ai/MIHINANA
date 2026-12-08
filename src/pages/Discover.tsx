import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import type {
  AdCampaign,
  DiscoveryCollection,
  DiscoveryCollectionDetail,
  NeighborhoodGuide,
} from "@shared/types";
import { AMBIENCES, OCCASIONS } from "@shared/types";
import { useApp } from "@/context/AppContext";
import { api } from "@/lib/api";
import { useAsync } from "@/lib/hooks";
import { distance, money } from "@/lib/format";
import { RestaurantRow, RestaurantVisualCard } from "@/components/RestaurantCard";
import { SponsoredBanner, usePlacementAds } from "@/components/Ads";
import {
  Button,
  EmptyState,
  Field,
  Icon,
  PageHeader,
  SectionTitle,
  Sheet,
  Skeleton,
  Stars,
} from "@/components/ui";

const BUDGETS = [0, 5000, 10000, 20000, 30000];
const COLLECTION_COVERS = ["/images/terrace-1.jpg", "/images/spot-1.jpg", "/images/food-2.jpg"];

export default function Discover() {
  const { location, radiusKm, me, toast } = useApp();
  const [ambience, setAmbience] = useState("");
  const [occasion, setOccasion] = useState("");
  const [budget, setBudget] = useState(0);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [neighborhood, setNeighborhood] = useState("");
  const [collectionOpen, setCollectionOpen] = useState(false);
  const [selectedCollection, setSelectedCollection] = useState<DiscoveryCollection | null>(null);
  const [selectedGuide, setSelectedGuide] = useState<NeighborhoodGuide | null>(null);
  const [collectionDetail, setCollectionDetail] = useState<DiscoveryCollectionDetail | null>(null);
  const [collectionBusy, setCollectionBusy] = useState(false);
  const [collectionFormOpen, setCollectionFormOpen] = useState(false);
  const [collectionTitle, setCollectionTitle] = useState("");
  const [collectionSubtitle, setCollectionSubtitle] = useState("");
  const [collectionCover, setCollectionCover] = useState(COLLECTION_COVERS[0]);
  const [collectionRestaurant, setCollectionRestaurant] = useState("");
  const [addRestaurant, setAddRestaurant] = useState("");

  const discover = useAsync(
    () => api.discover(location?.lat, location?.lng, neighborhood || undefined),
    [location?.lat, location?.lng, neighborhood],
  );
  const collectionsState = useAsync(() => api.collections(), []);
  const ads = usePlacementAds("discover", {
    lat: location?.lat,
    lng: location?.lng,
    radiusKm: radiusKm || undefined,
    limit: 5,
  });
  const featuredAd = ads.campaigns.find((campaign) => campaign.format === "featured") ?? null;
  const offers = ads.campaigns.filter((campaign) => campaign.format === "offer").slice(0, 3);
  const recommended = useAsync(
    () =>
      api.recommendations({
        lat: location?.lat,
        lng: location?.lng,
        ambience: ambience || undefined,
        occasion: occasion || undefined,
        budget: budget || undefined,
      }),
    [location?.lat, location?.lng, ambience, occasion, budget],
  );

  const sections = discover.data?.sections ?? [];
  const spots = discover.data?.spots ?? [];
  const collections = collectionsState.data?.collections ?? [];
  const guides = discover.data?.guides ?? [];
  const neighborhoods = discover.data?.neighborhoods ?? [];
  const allRestaurants = useMemo(
    () => sections.flatMap((section) => section.restaurants),
    [sections],
  );
  const openCollection = async (collection: DiscoveryCollection) => {
    setSelectedCollection(collection);
    setCollectionDetail(null);
    setCollectionOpen(true);
    try {
      setCollectionDetail(await api.collection(collection.slug));
    } catch (error) {
      toast(error instanceof Error ? error.message : "Collection indisponible.", "error");
    }
  };
  const createCollection = async () => {
    if (!me) {
      toast("Connectez-vous pour creer une collection.", "error");
      return;
    }
    if (collectionTitle.trim().length < 3) {
      toast("Donnez un titre a votre collection.", "error");
      return;
    }
    setCollectionBusy(true);
    try {
      const created = await api.createCollection({
        title: collectionTitle.trim(),
        subtitle: collectionSubtitle.trim(),
        cover: collectionCover,
        restaurantSlug: collectionRestaurant || undefined,
      });
      setCollectionTitle("");
      setCollectionSubtitle("");
      setCollectionRestaurant("");
      setCollectionFormOpen(false);
      collectionsState.reload();
      await openCollection(created.collection);
      toast("Collection creee.", "success");
    } catch (error) {
      toast(error instanceof Error ? error.message : "Creation impossible.", "error");
    } finally {
      setCollectionBusy(false);
    }
  };
  const addToCollection = async () => {
    if (!collectionDetail || !addRestaurant) return;
    setCollectionBusy(true);
    try {
      setCollectionDetail(await api.addCollectionItem(collectionDetail.collection.slug, addRestaurant));
      setAddRestaurant("");
      collectionsState.reload();
      toast("Adresse ajoutee a la collection.", "success");
    } catch (error) {
      toast(error instanceof Error ? error.message : "Ajout impossible.", "error");
    } finally {
      setCollectionBusy(false);
    }
  };
  const suggestions = recommended.data?.recommendations ?? [];
  const hero = useMemo(() => sections[0]?.restaurants[0] ?? null, [sections]);
  const filtersCount =
    (ambience ? 1 : 0) + (occasion ? 1 : 0) + (budget ? 1 : 0);

  return (
    <div className="screen">
      <PageHeader
        title="Decouvrir autour de moi"
        subtitle="Lieux, ambiances et experiences a Antananarivo"
        right={
          <button
            type="button"
            className="icon-btn"
            aria-label="Filtres de decouverte"
            onClick={() => setFiltersOpen(true)}
          >
            <span className="relative">
              <Icon name="filter" size={16} />
              {filtersCount ? (
                <span className="absolute -right-1 -top-1 grid h-3.5 min-w-3.5 place-items-center rounded-full bg-jade px-1 text-[0.55rem] font-bold text-white">
                  {filtersCount}
                </span>
              ) : null}
            </span>
          </button>
        }
      />

      <div className="screen-pad space-y-4">
        {discover.loading ? (
          <div className="space-y-2">
            <Skeleton className="h-40 w-full" />
            <Skeleton className="h-24 w-full" />
            <Skeleton className="h-24 w-full" />
          </div>
        ) : discover.error ? (
          <EmptyState
            title="Decouverte indisponible"
            description={discover.error}
            action={<Button onClick={discover.reload}>Reessayer</Button>}
          />
        ) : (
          <>
            {neighborhoods.length ? (
              <div className="-mt-1 flex gap-1.5 overflow-x-auto pb-1 hide-scrollbar">
                <button
                  type="button"
                  className={`chip ${neighborhood === "" ? "chip-active" : ""}`}
                  onClick={() => setNeighborhood("")}
                >
                  Tous les quartiers
                </button>
                {neighborhoods.map((item) => (
                  <button
                    key={item}
                    type="button"
                    className={`chip ${neighborhood === item ? "chip-active" : ""}`}
                    onClick={() => setNeighborhood(neighborhood === item ? "" : item)}
                  >
                    {item}
                  </button>
                ))}
              </div>
            ) : null}

            {hero ? (
              <Link
                to={`/restaurant/${hero.slug}`}
                className="group relative block h-52 overflow-hidden rounded-[1.5rem] bg-ink shadow-card"
              >
                <img
                  src={hero.photos[0] ?? "/images/food-1.jpg"}
                  alt={hero.name}
                  className="h-full w-full object-cover transition duration-700 group-hover:scale-105"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-ink via-ink/25 to-transparent" />
                <div className="absolute inset-x-3 bottom-3">
                  <span className="rounded-full bg-saffron px-2 py-0.5 text-[0.6rem] font-bold text-ink">
                    Selection MIHINANA
                  </span>
                  <p className="mt-1.5 text-lg font-extrabold leading-tight text-white">
                    {hero.name}
                  </p>
                  <p className="mt-0.5 line-clamp-1 text-[0.7rem] text-white/75">
                    {hero.ambiences.join(" · ") || hero.cuisine}
                  </p>
                  <div className="mt-1 flex items-center gap-2 text-[0.66rem] text-white/75">
                    <Stars value={hero.rating} size={11} />
                    <span className="font-semibold text-white">{hero.rating.toFixed(1)}</span>
                    <span>· {money(hero.avgPrice)}</span>
                    {hero.distanceKm !== undefined ? <span>· {distance(hero.distanceKm)}</span> : null}
                  </div>
                </div>
              </Link>
            ) : null}

            {featuredAd ? (
              <section>
                <SectionTitle title="À la une" action="Sponsorisé" />
                <SponsoredBanner campaign={featuredAd} />
              </section>
            ) : null}

            {collections.length ? (
              <section>
                <div className="mb-1 flex items-baseline justify-between gap-2">
                  <h2 className="text-[0.95rem] font-bold tracking-tight">Collections thématiques</h2>
                  <button
                    type="button"
                    className="text-xs font-semibold text-jade"
                    onClick={() =>
                      me
                        ? setCollectionFormOpen(true)
                        : toast("Connectez-vous pour creer une collection.", "error")
                    }
                  >
                    Créer
                  </button>
                </div>
                <p className="-mt-1 mb-2 text-[0.62rem] text-muted">
                  Des sélections éditoriales ou créées par la communauté.
                </p>
                <div className="flex gap-2 overflow-x-auto pb-1 hide-scrollbar">
                  {collections.map((collection) => (
                    <button
                      key={collection.id}
                      type="button"
                      onClick={() => void openCollection(collection)}
                      className="group w-[13.5rem] shrink-0 overflow-hidden rounded-[1.2rem] bg-white text-left ring-1 ring-black/5 dark:bg-surface-dark dark:ring-white/10"
                    >
                      <div className="relative h-28 w-full overflow-hidden bg-ink">
                        <img
                          src={collection.cover ?? "/images/terrace-1.jpg"}
                          alt={collection.title}
                          loading="lazy"
                          className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                        />
                        <span className="absolute right-2 top-2 rounded-full bg-ink/75 px-2 py-0.5 text-[0.56rem] font-semibold text-white">
                          {collection.itemCount} adresse{collection.itemCount > 1 ? "s" : ""}
                        </span>
                      </div>
                      <div className="px-2.5 py-2">
                        <p className="line-clamp-1 text-[0.78rem] font-bold">{collection.title}</p>
                        <p className="line-clamp-1 text-[0.62rem] text-muted">{collection.curator}</p>
                      </div>
                    </button>
                  ))}
                </div>
              </section>
            ) : null}

            {guides.length ? (
              <section>
                <SectionTitle title="Guides de quartier" />
                <p className="-mt-1 mb-2 text-[0.62rem] text-muted">
                  Des sélections courtes pour choisir rapidement, quartier par quartier.
                </p>
                <div className="flex gap-2 overflow-x-auto pb-1 hide-scrollbar">
                  {guides.map((guide) => (
                    <button
                      key={guide.key}
                      type="button"
                      onClick={() => setSelectedGuide(guide)}
                      className="group w-[14rem] shrink-0 overflow-hidden rounded-[1.2rem] bg-white text-left ring-1 ring-black/5 dark:bg-surface-dark dark:ring-white/10"
                    >
                      <div className="relative h-28 w-full overflow-hidden bg-ink">
                        <img
                          src={guide.cover}
                          alt={guide.title}
                          loading="lazy"
                          className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                        />
                        <span className="absolute right-2 top-2 rounded-full bg-ink/75 px-2 py-0.5 text-[0.56rem] font-semibold text-white">
                          {guide.restaurants.length} adresses
                        </span>
                      </div>
                      <div className="px-2.5 py-2">
                        <p className="line-clamp-1 text-[0.78rem] font-bold">{guide.title}</p>
                        <p className="line-clamp-1 text-[0.62rem] text-muted">{guide.subtitle}</p>
                      </div>
                    </button>
                  ))}
                </div>
              </section>
            ) : null}

            {offers.length ? (
              <section>
                <SectionTitle title="Offres à durée limitée" action="Sponsorisé" />
                <p className="-mt-1 mb-2 text-[0.62rem] text-muted">
                  Promotions clairement identifiées, sans effet sur les notes ni le classement.
                </p>
                <div className="space-y-2">
                  {offers.map((campaign) => (
                    <Link
                      key={campaign.id}
                      to={`/restaurant/${campaign.restaurantSlug}`}
                      onClick={() =>
                        void api.trackAd(campaign.id, "click").catch(() => undefined)
                      }
                      className="flex gap-2.5 rounded-[1.2rem] bg-saffron/15 p-2.5 ring-1 ring-saffron/40"
                    >
                      <div className="h-16 w-16 shrink-0 overflow-hidden rounded-xl bg-ink">
                        {campaign.photo ? (
                          <img
                            src={campaign.photo}
                            alt={campaign.name}
                            loading="lazy"
                            className="h-full w-full object-cover"
                          />
                        ) : null}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-[0.6rem] font-bold uppercase tracking-wide text-warning">
                          Sponsorisé · {campaign.advertiserName}
                        </p>
                        <p className="truncate text-[0.8rem] font-bold">{campaign.name}</p>
                        <p className="line-clamp-1 text-[0.64rem] text-muted">
                          {campaign.description}
                        </p>
                        <p className="text-[0.6rem] text-muted">
                          Jusqu'au {new Date(campaign.endAt).toLocaleDateString("fr-FR")}
                        </p>
                      </div>
                      <Icon name="right" size={15} className="self-center text-warning" />
                    </Link>
                  ))}
                </div>
              </section>
            ) : null}

            {sections.map((section) => (
              <section key={section.key}>
                <SectionTitle title={section.title} />
                <p className="-mt-1 mb-2 text-[0.62rem] text-muted">{section.subtitle}</p>
                <div className="flex gap-2 overflow-x-auto pb-1 hide-scrollbar">
                  {section.restaurants.map((restaurant) => (
                    <div key={restaurant.id} className="w-[14.5rem] shrink-0">
                      <RestaurantVisualCard restaurant={restaurant} compact />
                    </div>
                  ))}
                </div>
              </section>
            ))}

            <section>
              <SectionTitle title="Les endroits les plus photogeniques" />
              <p className="-mt-1 mb-2 text-[0.62rem] text-muted">
                Spots ajoutes par les restaurateurs et la communaute, valides par MIHINANA.
              </p>
              {spots.length ? (
                <div className="flex gap-2 overflow-x-auto pb-1 hide-scrollbar">
                  {spots.map((spot) => (
                    <Link
                      key={spot.id}
                      to={`/restaurant/${spot.restaurantSlug}`}
                      className="group w-[12.5rem] shrink-0 overflow-hidden rounded-[1.2rem] bg-white ring-1 ring-black/5 dark:bg-surface-dark dark:ring-white/10"
                    >
                      <div className="h-32 w-full overflow-hidden">
                        <img
                          src={spot.photo ?? "/images/spot-1.jpg"}
                          alt={spot.name}
                          loading="lazy"
                          className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                        />
                      </div>
                      <div className="px-2.5 py-2">
                        <p className="truncate text-[0.78rem] font-bold">{spot.name}</p>
                        <p className="truncate text-[0.64rem] text-muted">
                          {spot.restaurantName}
                        </p>
                        <p className="mt-0.5 text-[0.6rem] text-muted">
                          {spot.photos.length} photo{spot.photos.length > 1 ? "s" : ""} communaute
                        </p>
                      </div>
                    </Link>
                  ))}
                </div>
              ) : (
                <p className="rounded-2xl bg-white px-3 py-3 text-[0.7rem] text-muted ring-1 ring-black/5 dark:bg-surface-dark dark:ring-white/10">
                  Aucun spot valide pour le moment.
                </p>
              )}
            </section>

            <section>
              <SectionTitle title="Suggestions personnalisees" />
              <p className="-mt-1 mb-2 text-[0.62rem] text-muted">
                Selon votre position, votre budget, l'ambiance et l'occasion recherchees.
              </p>
              <div className="mb-2 flex flex-wrap gap-1">
                {ambience ? (
                  <button
                    type="button"
                    className="chip chip-active"
                    onClick={() => setAmbience("")}
                  >
                    {ambience} <Icon name="x" size={11} />
                  </button>
                ) : null}
                {occasion ? (
                  <button
                    type="button"
                    className="chip chip-active"
                    onClick={() => setOccasion("")}
                  >
                    {occasion} <Icon name="x" size={11} />
                  </button>
                ) : null}
                {budget ? (
                  <button
                    type="button"
                    className="chip chip-active"
                    onClick={() => setBudget(0)}
                  >
                    ≤ {money(budget)} <Icon name="x" size={11} />
                  </button>
                ) : null}
                <button
                  type="button"
                  className="chip"
                  onClick={() => setFiltersOpen(true)}
                >
                  <Icon name="filter" size={12} /> Affiner
                </button>
              </div>

              {recommended.loading ? (
                <Skeleton className="h-24 w-full" />
              ) : suggestions.length ? (
                <div className="space-y-2">
                  {suggestions.map((entry) => (
                    <Link
                      key={entry.restaurant.id}
                      to={`/restaurant/${entry.restaurant.slug}`}
                      className="flex gap-2.5 rounded-[1.2rem] bg-white p-2.5 ring-1 ring-black/5 dark:bg-surface-dark dark:ring-white/10"
                    >
                      <div className="h-16 w-16 shrink-0 overflow-hidden rounded-xl">
                        <img
                          src={entry.restaurant.photos[0] ?? "/images/food-1.jpg"}
                          alt={entry.restaurant.name}
                          loading="lazy"
                          className="h-full w-full object-cover"
                        />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[0.82rem] font-bold">
                          {entry.restaurant.name}
                        </p>
                        <p className="truncate text-[0.66rem] text-muted">
                          {entry.reason}
                        </p>
                        <p className="mt-0.5 text-[0.64rem] text-muted">
                          {entry.restaurant.rating.toFixed(1)} ★ ·{" "}
                          {money(entry.restaurant.avgPrice)}
                          {entry.restaurant.distanceKm !== undefined
                            ? ` · ${distance(entry.restaurant.distanceKm)}`
                            : ""}
                        </p>
                      </div>
                      <Icon name="right" size={15} className="self-center text-muted" />
                    </Link>
                  ))}
                </div>
              ) : (
                <EmptyState
                  icon="sparkles"
                  title="Aucune suggestion pour ces criteres"
                  description="Essayez une autre ambiance, une autre occasion ou un budget plus large."
                  action={
                    <Button
                      variant="soft"
                      onClick={() => {
                        setAmbience("");
                        setOccasion("");
                        setBudget(0);
                      }}
                    >
                      Tout reinitialiser
                    </Button>
                  }
                />
              )}
            </section>

            <Link
              to="/experiences"
              className="flex items-center justify-between gap-2 rounded-[1.2rem] bg-ink px-3 py-2.5 text-white"
            >
              <div>
                <p className="text-[0.78rem] font-bold">Listes collaboratives et expériences</p>
                <p className="text-[0.6rem] text-white/65">Invitez vos amis, votez, rejoignez défis et événements.</p>
              </div>
              <Icon name="right" size={16} className="text-saffron" />
            </Link>

            <p className="pb-2 text-center text-[0.62rem] leading-relaxed text-muted">
              Les classements s'appuient sur les consultations, les avis et les contributions
              reellement enregistres. Les emplacements sponsorises eventuels seront toujours
              identifies comme tels.
            </p>
          </>
        )}
      </div>

      <Sheet
        open={collectionFormOpen}
        title="Creer une collection"
        onClose={() => setCollectionFormOpen(false)}
        footer={
          <Button className="w-full" onClick={() => void createCollection()} disabled={collectionBusy}>
            {collectionBusy ? "Creation..." : "Creer la collection"}
          </Button>
        }
      >
        <Field label="Titre">
          <input
            value={collectionTitle}
            onChange={(event) => setCollectionTitle(event.target.value)}
            placeholder="Ex : Mes adresses du dimanche"
            className="field-input"
          />
        </Field>
        <Field label="Description">
          <textarea
            value={collectionSubtitle}
            onChange={(event) => setCollectionSubtitle(event.target.value)}
            rows={2}
            placeholder="Ce qui rassemble ces adresses..."
            className="field-input resize-none"
          />
        </Field>
        <Field label="Premiere adresse (optionnel)">
          <select
            value={collectionRestaurant}
            onChange={(event) => setCollectionRestaurant(event.target.value)}
            className="field-input"
          >
            <option value="">Aucune pour le moment</option>
            {[...new Map(allRestaurants.map((item) => [item.id, item])).values()].map((restaurant) => (
              <option key={restaurant.id} value={restaurant.slug}>
                {restaurant.name}
              </option>
            ))}
          </select>
        </Field>
        <div>
          <span className="field-label">Visuel</span>
          <div className="flex gap-1.5">
            {COLLECTION_COVERS.map((cover) => (
              <button
                key={cover}
                type="button"
                onClick={() => setCollectionCover(cover)}
                className={`h-16 w-16 shrink-0 overflow-hidden rounded-xl ring-2 ${
                  collectionCover === cover ? "ring-saffron" : "ring-transparent"
                }`}
              >
                <img src={cover} alt="Visuel de collection" className="h-full w-full object-cover" />
              </button>
            ))}
          </div>
        </div>
        <p className="text-[0.62rem] leading-relaxed text-muted">
          Votre collection sera visible par la communauté et pourra être enrichie par son auteur.
        </p>
      </Sheet>

      <Sheet
        open={collectionOpen}
        title={selectedCollection?.title ?? "Collection"}
        onClose={() => setCollectionOpen(false)}
        footer={
          collectionDetail &&
          (collectionDetail.collection.authorId === me?.user.id || me?.user.role === "admin") ? (
            <div className="space-y-2">
              <select
                value={addRestaurant}
                onChange={(event) => setAddRestaurant(event.target.value)}
                className="field-input"
              >
                <option value="">Ajouter une adresse...</option>
                {[...new Map(allRestaurants.map((item) => [item.id, item])).values()]
                  .filter(
                    (restaurant) =>
                      !collectionDetail.restaurants.some((item) => item.id === restaurant.id),
                  )
                  .map((restaurant) => (
                    <option key={restaurant.id} value={restaurant.slug}>
                      {restaurant.name}
                    </option>
                  ))}
              </select>
              <Button
                className="w-full"
                disabled={!addRestaurant || collectionBusy}
                onClick={() => void addToCollection()}
              >
                {collectionBusy ? "Ajout..." : "Ajouter a la collection"}
              </Button>
            </div>
          ) : (
            <p className="text-center text-[0.66rem] text-muted">
              {collectionDetail?.collection.curator ?? "Selection MIHINANA"}
            </p>
          )
        }
      >
        {selectedCollection ? (
          <div className="flex items-center gap-2.5">
            <img
              src={selectedCollection.cover ?? "/images/terrace-1.jpg"}
              alt={selectedCollection.title}
              className="h-16 w-16 rounded-xl object-cover"
            />
            <div className="min-w-0">
              <p className="text-[0.76rem] font-semibold">{selectedCollection.subtitle}</p>
              <p className="text-[0.62rem] text-muted">
                {selectedCollection.curator} · {selectedCollection.itemCount} adresse
                {selectedCollection.itemCount > 1 ? "s" : ""}
              </p>
            </div>
          </div>
        ) : null}
        {collectionDetail ? (
          collectionDetail.restaurants.length ? (
            <div className="space-y-2">
              {collectionDetail.restaurants.map((restaurant) => (
                <RestaurantVisualCard key={restaurant.id} restaurant={restaurant} compact />
              ))}
            </div>
          ) : (
            <EmptyState
              icon="sparkles"
              title="Collection vide pour le moment"
              description="Son auteur peut y ajouter des adresses depuis cette fiche."
            />
          )
        ) : (
          <p className="py-6 text-center text-[0.72rem] text-muted">Chargement des adresses...</p>
        )}
      </Sheet>

      <Sheet
        open={Boolean(selectedGuide)}
        title={selectedGuide?.title ?? "Guide de quartier"}
        onClose={() => setSelectedGuide(null)}
      >
        <p className="-mt-1 text-[0.7rem] leading-relaxed text-muted">
          {selectedGuide?.subtitle}. Un classement adapté à l'heure, à la qualité des fiches et à la
          diversité des adresses.
        </p>
        <div className="space-y-2">
          {selectedGuide?.restaurants.map((restaurant) => (
            <RestaurantRow key={restaurant.id} restaurant={restaurant} />
          ))}
        </div>
      </Sheet>

      <Sheet
        open={filtersOpen}
        title="Affiner la decouverte"
        onClose={() => setFiltersOpen(false)}
        footer={
          <div className="flex gap-2">
            <Button
              variant="soft"
              className="flex-1"
              onClick={() => {
                setAmbience("");
                setOccasion("");
                setBudget(0);
              }}
            >
              Reinitialiser
            </Button>
            <Button className="flex-1" onClick={() => setFiltersOpen(false)}>
              Voir les suggestions
            </Button>
          </div>
        }
      >
        <div>
          <span className="field-label">Ambiance</span>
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
          <span className="field-label">Occasion</span>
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
        <Field label="Budget maximum par personne">
          <div className="flex flex-wrap gap-1.5">
            {BUDGETS.map((value) => (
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
        <p className="text-[0.62rem] leading-relaxed text-muted">
          Les recommandations restent indicatives et ne garantissent pas une table disponible.
          Elles s'appuient sur les criteres reellement renseignes par les etablissements.
        </p>
      </Sheet>
    </div>
  );
}
