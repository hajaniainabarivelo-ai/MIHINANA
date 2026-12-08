import { Fragment, useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import type { MenuItem, Moment, Review, Spot } from "@shared/types";
import { GALLERY_SECTIONS } from "@shared/types";
import { useApp } from "@/context/AppContext";
import { api } from "@/lib/api";
import { useAsync } from "@/lib/hooks";
import { matchesSearch } from "@/lib/search";
import {
  categoryIcon,
  categoryTone,
  distance,
  initials,
  money,
  timeAgo,
} from "@/lib/format";
import { Avatar, Badge, Button, EmptyState, Field, Icon, Sheet, Skeleton, Stars } from "@/components/ui";
import { GallerySections, GalleryUploadSheet, Lightbox, PhotoPicker } from "@/components/Gallery";
import { MomentCard, MomentComposer } from "@/components/Moments";

const DAY_LABELS = ["Dim", "Lun", "Mar", "Mer", "Jeu", "Ven", "Sam"];
const REVIEW_ASPECTS = [
  { key: "food", label: "Nourriture" },
  { key: "service", label: "Service" },
  { key: "ambience", label: "Ambiance" },
  { key: "decor", label: "Decoration" },
  { key: "value", label: "Qualite / prix" },
  { key: "cleanliness", label: "Proprete" },
] as const;
type ReviewAspect = (typeof REVIEW_ASPECTS)[number]["key"];
type Tab = "posts" | "menu" | "photos" | "avis" | "infos";

function isTab(value: string | null): value is Tab {
  return value === "posts" || value === "menu" || value === "photos" || value === "avis" || value === "infos";
}

function hoursToday(hours: { days: number[]; open: string; close: string }): string {
  const today = new Date().getDay();
  return hours.days.includes(today) ? `${hours.open} - ${hours.close}` : "Ferme aujourd'hui";
}

export default function RestaurantPage() {
  const { slug = "" } = useParams();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const requestedTab = searchParams.get("tab");
  const { me, isFavorite, toggleFavorite, toast } = useApp();
  const state = useAsync(() => api.restaurant(slug), [slug]);
  const [tab, setTab] = useState<Tab>(() => (isTab(requestedTab) ? requestedTab : "menu"));
  const [lightbox, setLightbox] = useState<number | null>(null);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [spotOpen, setSpotOpen] = useState(false);
  const [spotName, setSpotName] = useState("");
  const [spotDescription, setSpotDescription] = useState("");
  const [spotPhoto, setSpotPhoto] = useState<string[]>([]);
  const [spotPhotoTarget, setSpotPhotoTarget] = useState<Spot | null>(null);
  const [newSpotPhoto, setNewSpotPhoto] = useState<string[]>([]);
  const [momentOpen, setMomentOpen] = useState(false);
  const [spotBusy, setSpotBusy] = useState(false);
  const [activeCategory, setActiveCategory] = useState<number | "all">("all");
  const [menuQuery, setMenuQuery] = useState("");
  const [selectedDish, setSelectedDish] = useState<MenuItem | null>(null);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewAspects, setReviewAspects] = useState<Record<ReviewAspect, number>>({
    food: 5,
    service: 5,
    ambience: 5,
    decor: 5,
    value: 5,
    cleanliness: 5,
  });
  const [reviewText, setReviewText] = useState("");
  const [reviewError, setReviewError] = useState<string | null>(null);
  const [savingReview, setSavingReview] = useState(false);
  const [reservationOpen, setReservationOpen] = useState(false);
  const [reservationDate, setReservationDate] = useState(
    new Date(Date.now() + 86400000).toISOString().slice(0, 10),
  );
  const [reservationTime, setReservationTime] = useState("19:30");
  const [reservationParty, setReservationParty] = useState("2");
  const [reservationNote, setReservationNote] = useState("");
  const [reservationBusy, setReservationBusy] = useState(false);

  const detail = state.data;
  const restaurant = detail?.restaurant;

  useEffect(() => {
    if (!detail) return;
    setActiveCategory((current) => (current === "all" ? "all" : current));
  }, [detail]);

  useEffect(() => {
    if (isTab(requestedTab)) setTab(requestedTab);
  }, [requestedTab]);

  const menuCategories = detail?.menu ?? [];
  const totalDishes = menuCategories.reduce((sum, category) => sum + category.items.length, 0);

  const menuItems = useMemo(() => {
    const term = menuQuery.trim().toLowerCase();
    return menuCategories
      .filter((category) => activeCategory === "all" || category.id === activeCategory)
      .flatMap((category) =>
        category.items
          .filter(
            (item) =>
              !term || matchesSearch(`${item.name} ${item.description}`, term),
          )
          .map((item) => ({ item, categoryName: category.name })),
      );
  }, [menuCategories, activeCategory, menuQuery]);

  const reviews = detail?.reviews ?? [];
  const gallery = detail?.gallery ?? [];
  const spots = detail?.spots ?? [];
  const moments = detail?.moments ?? [];
  const posts = detail?.posts ?? [];

  useEffect(() => {
    if (!restaurant) return;
    void api.trackView(restaurant.slug, "view").catch(() => undefined);
  }, [restaurant?.slug]);

  useEffect(() => {
    if (!restaurant) return;
    const kind = tab === "photos" ? "gallery" : tab === "menu" ? "menu" : "";
    if (kind) void api.trackView(restaurant.slug, kind).catch(() => undefined);
  }, [tab, restaurant?.slug]);

  const reactMoment = async (moment: Moment) => {
    if (!me) {
      navigate("/connexion");
      return;
    }
    try {
      await api.reactMoment(moment.id);
      state.reload();
    } catch (error) {
      console.warn("Reaction impossible", error);
    }
  };

  const addSpot = async () => {
    if (!restaurant || spotName.trim().length < 2) return;
    setSpotBusy(true);
    try {
      await api.createSpot(restaurant.slug, {
        name: spotName.trim(),
        description: spotDescription.trim(),
        photo: spotPhoto[0],
        lat: restaurant.lat,
        lng: restaurant.lng,
      });
      setSpotName("");
      setSpotDescription("");
      setSpotPhoto([]);
      setSpotOpen(false);
      state.reload();
    } finally {
      setSpotBusy(false);
    }
  };

  const share = async () => {
    if (!restaurant) return;
    const url = window.location.href;
    try {
      if (navigator.share) {
        await navigator.share({ title: restaurant.name, text: restaurant.description, url });
        return;
      }
      await navigator.clipboard.writeText(url);
      toast("Lien du restaurant copie.", "success");
    } catch {
      /* partage annule */
    }
  };

  const copyAddress = async () => {
    if (!restaurant) return;
    try {
      await navigator.clipboard.writeText(`${restaurant.name}, ${restaurant.address}`);
      toast("Adresse copiee.", "success");
    } catch {
      toast("Impossible de copier l'adresse.", "error");
    }
  };

  const reserve = async () => {
    if (!me) {
      navigate("/connexion");
      return;
    }
    setReservationBusy(true);
    try {
      await api.createReservation(slug, {
        date: reservationDate,
        time: reservationTime,
        partySize: Number(reservationParty) || 2,
        note: reservationNote.trim(),
      });
      setReservationOpen(false);
      setReservationNote("");
      toast("Demande de reservation envoyee au restaurant.", "success");
    } catch (error) {
      toast(error instanceof Error ? error.message : "Reservation impossible.", "error");
    } finally {
      setReservationBusy(false);
    }
  };

  const submitReview = async () => {
    setReviewError(null);
    if (reviewText.trim().length < 3) {
      setReviewError("Ecrivez au moins quelques mots.");
      return;
    }
    setSavingReview(true);
    try {
      await api.addReview(slug, reviewRating, reviewText.trim(), reviewAspects);
      setReviewText("");
      state.reload();
    } catch (error) {
      setReviewError(error instanceof Error ? error.message : "Impossible d'envoyer l'avis.");
    } finally {
      setSavingReview(false);
    }
  };

  if (state.loading) {
    return (
      <div className="screen">
        <Skeleton className="h-60 w-full" />
        <div className="space-y-2 px-4 pt-4">
          <Skeleton className="h-6 w-2/3" />
          <Skeleton className="h-4 w-1/2" />
          <Skeleton className="h-20 w-full" />
          <Skeleton className="h-24 w-full" />
        </div>
      </div>
    );
  }

  if (state.error || !restaurant) {
    return (
      <div className="screen screen-pad">
        <EmptyState
          icon="store"
          title="Restaurant introuvable"
          description={state.error ?? "Cet etablissement n'existe pas ou plus."}
          action={
            <Button variant="soft" onClick={() => navigate("/explorer")}>
              Retour a l'explorateur
            </Button>
          }
        />
      </div>
    );
  }

  const favorite = isFavorite(restaurant.id);
  const isOwner = me?.user.role === "admin" || (me && restaurant.ownerId === me.user.id);
  const tabEntries: { key: Tab; label: string }[] = [
    { key: "posts", label: "Posts" },
    { key: "menu", label: `Menu · ${totalDishes}` },
    { key: "photos", label: `Photos · ${gallery.length}` },
    { key: "avis", label: `Avis · ${reviews.length}` },
    { key: "infos", label: "A propos" },
  ];

  return (
    <Fragment>
      <div className="screen">
        <div className="relative h-60 w-full bg-ink">
          {restaurant.photos[0] ? (
            <img
              src={restaurant.photos[0]}
              alt={`${restaurant.name}, photo de couverture`}
              className="h-full w-full object-cover"
            />
          ) : (
            <div className="grid h-full place-items-center text-6xl">
              {categoryIcon(restaurant.category)}
            </div>
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-black/65 via-black/5 to-black/25" />
          <div className="absolute inset-x-0 top-0 flex items-center justify-between p-3">
            <button type="button" className="icon-btn" onClick={() => navigate(-1)} aria-label="Retour">
              <Icon name="left" size={18} />
            </button>
            <div className="flex gap-1.5">
              <button
                type="button"
                className={`icon-btn ${favorite ? "!text-danger" : ""}`}
                onClick={() => void toggleFavorite(restaurant.slug)}
                aria-label="Favori"
              >
                <Icon name="heart" size={17} fill={favorite} />
              </button>
              <button type="button" className="icon-btn" onClick={() => void share()} aria-label="Partager">
                <Icon name="share" size={16} />
              </button>
            </div>
          </div>
          <div className="absolute -bottom-12 left-4">
            <div className="rounded-full bg-sand p-1 shadow-[0_10px_30px_-12px_rgba(17,24,32,0.8)] dark:bg-night">
              <div className="grid h-[5.6rem] w-[5.6rem] place-items-center overflow-hidden rounded-full bg-jade text-2xl font-extrabold text-white ring-1 ring-black/10 dark:ring-white/20">
                {restaurant.logo ? (
                  <img
                    src={restaurant.logo}
                    alt={`Logo de ${restaurant.name}`}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  initials(restaurant.name)
                )}
              </div>
            </div>
          </div>
        </div>

        <div className="screen-pad pt-[4.1rem]">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <h1 className="truncate text-[1.45rem] font-extrabold leading-tight tracking-tight">
                  {restaurant.name}
                </h1>
                {restaurant.status === "verifie" ? (
                  <span
                    className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-sky-500 text-white"
                    title="Etablissement verifie"
                  >
                    <Icon name="check" size={12} />
                  </span>
                ) : null}
              </div>
              <p className="mt-0.5 text-[0.78rem] text-muted">
                {restaurant.cuisine} · {restaurant.category}
              </p>
              <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[0.72rem] text-muted">
                <span className="inline-flex items-center gap-1 font-semibold text-body dark:text-slate-200">
                  <Stars value={restaurant.rating} size={12} /> {restaurant.rating.toFixed(1)}
                </span>
                <span>({restaurant.reviewsCount} avis)</span>
                <span>·</span>
                <span>{money(restaurant.avgPrice)} / pers.</span>
              </p>
            </div>
            <span
              className="shrink-0 rounded-xl px-2 py-1 text-[0.7rem] font-bold"
              style={{
                backgroundColor: `${categoryTone(restaurant.category)}1f`,
                color: categoryTone(restaurant.category),
              }}
            >
              {"$".repeat(restaurant.priceLevel)}
            </span>
          </div>

          <div className="mt-2 flex flex-wrap gap-1.5">
            <Badge color={restaurant.isOpen ? "#21976B" : "#D94D4D"}>
              {restaurant.isOpen ? "Ouvert maintenant" : "Ferme"}
            </Badge>
            <Badge color="#167C63">{totalDishes} plats a la carte</Badge>
            {gallery.length ? <Badge color="#B07CC6">{gallery.length} photos</Badge> : null}
          </div>

          <div className="mt-3 space-y-1 text-[0.74rem] text-muted">
            <p className="flex items-start gap-1.5">
              <Icon name="pin" size={14} className="mt-0.5 shrink-0" />
              <span>
                {restaurant.address}
                {restaurant.distanceKm !== undefined ? ` · ${distance(restaurant.distanceKm)}` : ""}
              </span>
            </p>
            <p className="flex items-center gap-1.5">
              <Icon name="clock" size={14} /> {hoursToday(restaurant.hours)}
            </p>
          </div>

          <div className="mt-3 grid grid-cols-3 gap-2">
            <a
              className="btn btn-soft btn-sm"
              href={`https://www.openstreetmap.org/directions?from=&to=${restaurant.lat}%2C${restaurant.lng}`}
              target="_blank"
              rel="noreferrer"
              onClick={() => void api.trackView(restaurant.slug, "directions").catch(() => undefined)}
            >
              <Icon name="map" size={14} /> Itineraire
            </a>
            <button type="button" className="btn btn-soft btn-sm" onClick={() => void share()}>
              <Icon name="share" size={14} /> Partager
            </button>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => (me ? setReservationOpen(true) : navigate("/connexion"))}
            >
              <Icon name="clock" size={14} /> Reserver
            </button>
          </div>

          {isOwner ? (
            <Link to="/console" className="btn btn-dark btn-sm mt-2.5 w-full">
              <Icon name="store" size={14} /> Gerer cet etablissement
            </Link>
          ) : null}

          <div className="mt-4 flex gap-1 overflow-x-auto rounded-full bg-black/5 p-1 hide-scrollbar dark:bg-white/10">
            {tabEntries.map((entry) => (
              <button
                key={entry.key}
                type="button"
                onClick={() => setTab(entry.key)}
                className={`shrink-0 rounded-full px-3 py-1.5 text-[0.72rem] font-semibold transition ${
                  tab === entry.key
                    ? "bg-white text-ink shadow-sm dark:bg-surface-dark dark:text-white"
                    : "text-muted"
                }`}
              >
                {entry.label}
              </button>
            ))}
          </div>

          {tab === "posts" ? (
            <div className="mt-3 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="text-[0.9rem] font-bold">Publications du restaurant</p>
                  <p className="text-[0.66rem] text-muted">Nouveautes, plats et vie de l'etablissement</p>
                </div>
                <span className="rounded-full bg-jade/10 px-2 py-1 text-[0.62rem] font-semibold text-jade">
                  {posts.length} post{posts.length > 1 ? "s" : ""}
                </span>
              </div>

              {posts.length ? (
                posts.map((post) => (
                  <article
                    key={post.id}
                    className="overflow-hidden rounded-[1.4rem] bg-white ring-1 ring-black/5 dark:bg-surface-dark dark:ring-white/10"
                  >
                    <div className="flex items-center gap-2 px-3.5 pt-3.5">
                      <div className="grid h-10 w-10 shrink-0 place-items-center overflow-hidden rounded-full bg-jade text-sm font-extrabold text-white">
                        {restaurant.logo ? (
                          <img src={restaurant.logo} alt="" className="h-full w-full object-cover" />
                        ) : (
                          initials(restaurant.name)
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[0.8rem] font-bold">{restaurant.name}</p>
                        <p className="text-[0.62rem] text-muted">
                          Publication du restaurant · {timeAgo(post.createdAt)}
                        </p>
                      </div>
                      <span className="grid h-7 w-7 place-items-center rounded-full bg-sky-500/10 text-sky-600">
                        <Icon name="store" size={13} />
                      </span>
                    </div>
                    <p className="px-3.5 pt-2.5 text-[0.8rem] leading-relaxed text-body/90 dark:text-slate-200/90">
                      {post.text}
                    </p>
                    {post.photo ? (
                      <div className="mt-2.5 h-52 w-full overflow-hidden">
                        <img
                          src={post.photo}
                          alt=""
                          loading="lazy"
                          className="h-full w-full object-cover"
                        />
                      </div>
                    ) : null}
                    <div className="flex items-center gap-4 px-3.5 py-2.5 text-[0.7rem] text-muted">
                      <span className="inline-flex items-center gap-1 font-semibold">
                        <Icon name="heart" size={15} /> {post.likes}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Icon name="users" size={15} /> {post.comments} commentaires
                      </span>
                      <button type="button" className="ml-auto text-jade" onClick={() => void share()}>
                        Partager
                      </button>
                    </div>
                  </article>
                ))
              ) : (
                <EmptyState
                  icon="store"
                  title="Aucune publication"
                  description="Le restaurant n'a pas encore publie de nouveaute."
                />
              )}

              <div className="card space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-[0.88rem] font-bold">Moments de la communaute</p>
                    <p className="text-[0.66rem] text-muted">Photos et avis de visiteurs</p>
                  </div>
                  <Button
                    variant="soft"
                    className="btn-sm"
                    onClick={() => (me ? setMomentOpen(true) : navigate("/connexion"))}
                  >
                    <Icon name="camera" size={13} /> Ajouter
                  </Button>
                </div>
                <p className="text-[0.68rem] leading-relaxed text-muted">
                  Partagez votre experience : anniversaire, dejeuner entre amis, moment en famille.
                </p>
              </div>

              {moments.length ? (
                moments.map((moment) => (
                  <MomentCard
                    key={moment.id}
                    moment={moment}
                    currentUserId={me?.user.id ?? null}
                    onReact={(value) => void reactMoment(value)}
                    onComment={async (value, text) => {
                      await api.commentMoment(value.id, text);
                      state.reload();
                    }}
                    onReport={async (value, reason) => {
                      await api.report("moment", value.id, reason);
                    }}
                  />
                ))
              ) : (
                <EmptyState
                  icon="users"
                  title="Aucun moment partage"
                  description="Soyez le premier a raconter votre visite."
                />
              )}
            </div>
          ) : null}

          {tab === "menu" ? (
            <div className="mt-3 space-y-3">
              <div className="rounded-[1.4rem] bg-gradient-to-br from-jade via-[#1f8f73] to-[#0f5f4c] p-4 text-white shadow-[0_18px_35px_-24px_rgba(15,95,76,0.9)]">
                <p className="text-[0.62rem] font-semibold uppercase tracking-[0.18em] text-white/75">
                  La carte
                </p>
                <h2 className="mt-0.5 text-lg font-extrabold">{totalDishes} plats a decouvrir</h2>
                <p className="mt-1 text-[0.7rem] leading-relaxed text-white/80">
                  Prix indicatifs, specialties maison et suggestions du restaurant. Aucune commande
                  en ligne : cette fiche sert uniquement a la decouverte.
                </p>
              </div>

              <label className="flex items-center gap-2 rounded-2xl bg-white px-3 py-2 ring-1 ring-black/5 dark:bg-surface-dark dark:ring-white/10">
                <Icon name="search" size={16} className="text-muted" />
                <input
                  value={menuQuery}
                  onChange={(event) => setMenuQuery(event.target.value)}
                  placeholder="Rechercher un plat, une specialite..."
                  className="min-w-0 flex-1 bg-transparent text-[0.8rem] outline-none placeholder:text-muted"
                />
                {menuQuery ? (
                  <button type="button" onClick={() => setMenuQuery("")} aria-label="Effacer la recherche">
                    <Icon name="x" size={14} className="text-muted" />
                  </button>
                ) : null}
              </label>

              <div className="flex gap-1.5 overflow-x-auto pb-1 hide-scrollbar">
                <button
                  type="button"
                  className={`chip ${activeCategory === "all" ? "chip-active" : ""}`}
                  onClick={() => setActiveCategory("all")}
                >
                  Tout · {totalDishes}
                </button>
                {menuCategories.map((category) => (
                  <button
                    key={category.id}
                    type="button"
                    className={`chip ${activeCategory === category.id ? "chip-active" : ""}`}
                    onClick={() => setActiveCategory(category.id)}
                  >
                    {category.name} · {category.items.length}
                  </button>
                ))}
              </div>

              <div className="space-y-2">
                {menuItems.length ? (
                  menuItems.map(({ item, categoryName }) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setSelectedDish(item)}
                      className="flex w-full gap-3 rounded-[1.25rem] bg-white p-2.5 text-left ring-1 ring-black/5 transition active:scale-[0.995] dark:bg-surface-dark dark:ring-white/10"
                    >
                      <div className="h-[5.4rem] w-[5.4rem] shrink-0 overflow-hidden rounded-2xl bg-black/5">
                        {item.photo ? (
                          <img
                            src={item.photo}
                            alt={item.name}
                            loading="lazy"
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <div className="grid h-full place-items-center text-2xl">
                            {categoryIcon(restaurant.category)}
                          </div>
                        )}
                      </div>
                      <div className="min-w-0 flex-1 py-0.5">
                        <div className="flex items-start justify-between gap-2">
                          <p className="text-[0.86rem] font-bold leading-tight">{item.name}</p>
                          <p className="shrink-0 text-[0.84rem] font-extrabold text-jade">
                            {money(item.price)}
                          </p>
                        </div>
                        <p className="mt-0.5 text-[0.62rem] font-semibold uppercase tracking-wide text-muted">
                          {categoryName}
                        </p>
                        <p className="line-clamp-2 mt-1 text-[0.7rem] leading-snug text-muted">
                          {item.description}
                        </p>
                        <div className="mt-1.5 flex items-center justify-between gap-2">
                          <span className="text-[0.62rem] text-muted">
                            {item.available ? "Disponible" : "Indisponible"}
                          </span>
                          <span className="inline-flex items-center gap-0.5 text-[0.68rem] font-semibold text-jade">
                            Voir le plat <Icon name="right" size={12} />
                          </span>
                        </div>
                      </div>
                    </button>
                  ))
                ) : (
                  <EmptyState
                    icon="search"
                    title="Aucun plat trouve"
                    description="Essayez un autre mot ou choisissez une autre categorie."
                  />
                )}
              </div>

              <p className="rounded-2xl bg-saffron/15 px-3 py-2 text-[0.66rem] leading-relaxed text-warning">
                Les prix et disponibilites sont ceux de la carte de demonstration. Aucun paiement,
                panier ou service de livraison n'est propose sur cette fiche.
              </p>
            </div>
          ) : null}

          {tab === "photos" ? (
            <div className="mt-3 space-y-3">
              <div className="card space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <p className="text-[0.84rem] font-bold">Le restaurant en images</p>
                    <p className="text-[0.66rem] text-muted">
                      Exterieur, interieur, espaces et nourriture
                    </p>
                  </div>
                  <Button
                    variant="soft"
                    className="btn-sm"
                    onClick={() => (me ? setUploadOpen(true) : navigate("/connexion"))}
                  >
                    <Icon name="camera" size={14} /> Ajouter
                  </Button>
                </div>
                <div className="flex flex-wrap gap-1">
                  {GALLERY_SECTIONS.map((section) => (
                    <span
                      key={section.key}
                      className="rounded-full bg-black/5 px-2 py-0.5 text-[0.62rem] font-semibold text-muted dark:bg-white/10"
                    >
                      {section.label} · {gallery.filter((photo) => photo.category === section.key).length}
                    </span>
                  ))}
                </div>
              </div>

              {gallery.length ? (
                <GallerySections
                  photos={gallery}
                  onOpen={(photo) => setLightbox(gallery.findIndex((item) => item.id === photo.id))}
                />
              ) : (
                <EmptyState
                  icon="camera"
                  title="Pas encore de photo"
                  description="Le restaurateur ou la communaute peut alimenter la galerie."
                />
              )}

              <section>
                <div className="mb-1.5 flex items-center justify-between gap-2">
                  <div>
                    <p className="text-[0.88rem] font-bold">Spots photogeniques</p>
                    <p className="text-[0.64rem] text-muted">Les endroits a photographier sur place</p>
                  </div>
                  {isOwner ? (
                    <Button variant="soft" className="btn-sm" onClick={() => setSpotOpen(true)}>
                      <Icon name="plus" size={13} /> Ajouter un spot
                    </Button>
                  ) : null}
                </div>
                {spots.length ? (
                  <div className="space-y-2">
                    {spots.map((spot) => (
                      <div
                        key={spot.id}
                        className="flex gap-2.5 rounded-2xl bg-white p-2 ring-1 ring-black/5 dark:bg-surface-dark dark:ring-white/10"
                      >
                        {spot.photo ? (
                          <img
                            src={spot.photo}
                            alt={spot.name}
                            loading="lazy"
                            className="h-16 w-16 shrink-0 rounded-xl object-cover"
                          />
                        ) : null}
                        <div className="min-w-0 flex-1">
                          <p className="text-[0.78rem] font-bold">{spot.name}</p>
                          <p className="line-clamp-2 text-[0.66rem] leading-snug text-muted">
                            {spot.description}
                          </p>
                          <p className="mt-0.5 text-[0.62rem] text-muted">
                            {spot.photos.length} photo{spot.photos.length > 1 ? "s" : ""} de la communaute
                          </p>
                        </div>
                        <button
                          type="button"
                          className="self-center text-muted"
                          aria-label="Ajouter une photo a ce spot"
                          onClick={() => {
                            if (!me) {
                              navigate("/connexion");
                              return;
                            }
                            setSpotPhotoTarget(spot);
                            setNewSpotPhoto([]);
                          }}
                        >
                          <Icon name="camera" size={16} />
                        </button>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="rounded-2xl bg-black/[0.04] px-3 py-2 text-[0.7rem] text-muted dark:bg-white/[0.06]">
                    Aucun spot valide pour ce lieu. Les spots proposes par la communaute sont affiches
                    apres verification par MIHINANA.
                  </p>
                )}
              </section>
            </div>
          ) : null}

          {tab === "avis" ? (
            <div className="mt-3 space-y-3">
              <div className="card">
                <div className="flex items-center gap-3">
                  <p className="text-3xl font-extrabold">{restaurant.rating.toFixed(1)}</p>
                  <div>
                    <Stars value={restaurant.rating} size={15} />
                    <p className="text-[0.68rem] text-muted">{restaurant.reviewsCount} avis</p>
                  </div>
                </div>
              </div>

              {me ? (
                <div className="card space-y-2">
                  <p className="text-[0.8rem] font-bold">Donner mon avis</p>
                  <div className="flex gap-1">
                    {[1, 2, 3, 4, 5].map((value) => (
                      <button
                        key={value}
                        type="button"
                        onClick={() => setReviewRating(value)}
                        aria-label={`${value} etoiles`}
                        className="p-0.5"
                      >
                        <Icon
                          name="star"
                          size={22}
                          fill={value <= reviewRating}
                          className={value <= reviewRating ? "text-warning" : "text-muted/50"}
                        />
                      </button>
                    ))}
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {REVIEW_ASPECTS.map((aspect) => (
                      <label
                        key={aspect.key}
                        className="flex items-center justify-between gap-1 rounded-xl bg-sand px-2 py-1.5 text-[0.68rem] dark:bg-night/50"
                      >
                        <span className="truncate text-muted">{aspect.label}</span>
                        <select
                          value={reviewAspects[aspect.key]}
                          onChange={(event) =>
                            setReviewAspects((current) => ({
                              ...current,
                              [aspect.key]: Number(event.target.value),
                            }))
                          }
                          className="rounded-lg bg-white px-1 py-0.5 text-[0.68rem] font-semibold outline-none dark:bg-surface-dark"
                        >
                          {[5, 4, 3, 2, 1].map((value) => (
                            <option key={value} value={value}>
                              {value} / 5
                            </option>
                          ))}
                        </select>
                      </label>
                    ))}
                  </div>
                  <textarea
                    value={reviewText}
                    onChange={(event) => setReviewText(event.target.value)}
                    rows={3}
                    placeholder="Ce que vous avez aime : les plats, le service, l'ambiance..."
                    className="field-input resize-none"
                  />
                  {reviewError ? <p className="text-[0.7rem] text-danger">{reviewError}</p> : null}
                  <Button className="w-full" onClick={() => void submitReview()} disabled={savingReview}>
                    {savingReview ? "Envoi..." : "Publier mon avis"}
                  </Button>
                </div>
              ) : (
                <Link to="/connexion" className="btn btn-soft w-full">
                  <Icon name="user" size={15} /> Connectez-vous pour noter ce restaurant
                </Link>
              )}

              <div className="space-y-2">
                {reviews.map((review: Review) => (
                  <div key={review.id} className="card">
                    <div className="flex items-center gap-2">
                      <Avatar name={review.userName} src={review.userAvatar} size={32} />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[0.78rem] font-semibold">{review.userName}</p>
                        <p className="text-[0.62rem] text-muted">{timeAgo(review.createdAt)}</p>
                      </div>
                      <Stars value={review.rating} size={11} />
                    </div>
                    <p className="mt-2 text-[0.76rem] leading-relaxed text-body/90 dark:text-slate-200/90">
                      {review.text}
                    </p>
                    {review.food ? (
                      <p className="mt-1 flex flex-wrap gap-x-2 gap-y-0.5 text-[0.58rem] text-muted">
                        <span>Nourriture {review.food}/5</span>
                        <span>Service {review.service}/5</span>
                        <span>Ambiance {review.ambience}/5</span>
                        <span>Decor {review.decor}/5</span>
                        <span>Qualite/prix {review.value}/5</span>
                        <span>Proprete {review.cleanliness}/5</span>
                      </p>
                    ) : null}
                  </div>
                ))}
                {!reviews.length ? (
                  <EmptyState
                    icon="star"
                    title="Pas encore d'avis"
                    description="Soyez le premier a partager votre experience."
                  />
                ) : null}
              </div>
            </div>
          ) : null}

          {tab === "infos" ? (
            <div className="mt-3 space-y-2">
              <div className="card space-y-2">
                <p className="text-[0.8rem] font-bold">A propos</p>
                <p className="text-[0.76rem] leading-relaxed text-muted">{restaurant.description}</p>
                <div className="flex flex-wrap gap-1.5 pt-1">
                  <Badge color={categoryTone(restaurant.category)}>
                    {restaurant.category}
                  </Badge>
                  <Badge color="#8C6239">{restaurant.cuisine}</Badge>
                  <Badge color="#167C63">{money(restaurant.avgPrice)} / pers.</Badge>
                </div>
              </div>

              <div className="card space-y-2">
                <p className="text-[0.8rem] font-bold">Horaires</p>
                {DAY_LABELS.map((label, day) => {
                  const closed = !restaurant.hours.days.includes(day);
                  const today = new Date().getDay() === day;
                  return (
                    <div
                      key={label}
                      className={`flex items-center justify-between text-[0.74rem] ${
                        today ? "font-semibold text-body dark:text-white" : "text-muted"
                      }`}
                    >
                      <span>
                        {label}
                        {today ? " · aujourd'hui" : ""}
                      </span>
                      <span>{closed ? "Ferme" : `${restaurant.hours.open} - ${restaurant.hours.close}`}</span>
                    </div>
                  );
                })}
              </div>

              <div className="card space-y-2 text-[0.76rem]">
                <p className="text-[0.8rem] font-bold">Coordonnees</p>
                <p className="flex items-start gap-2 text-muted">
                  <Icon name="pin" size={14} className="mt-0.5 shrink-0" /> {restaurant.address}
                </p>
                <p className="flex items-center gap-2 text-muted">
                  <Icon name="phone" size={14} /> {restaurant.phone ?? "Telephone non renseigne"}
                </p>
                <p className="flex items-center gap-2 text-muted">
                  <Icon name="clock" size={14} /> {hoursToday(restaurant.hours)}
                </p>
                <p className="flex items-center gap-2 text-muted">
                  <Icon name="shield" size={14} /> Fiche de demonstration MIHINANA
                </p>
                <div className="grid grid-cols-2 gap-2 pt-1">
                  <a
                    className="btn btn-soft btn-sm"
                    href={`https://www.openstreetmap.org/directions?from=&to=${restaurant.lat}%2C${restaurant.lng}`}
                    target="_blank"
                    rel="noreferrer"
                  >
                    <Icon name="map" size={14} /> Itineraire
                  </a>
                  <button type="button" className="btn btn-soft btn-sm" onClick={() => void copyAddress()}>
                    <Icon name="pin" size={14} /> Copier l'adresse
                  </button>
                </div>
              </div>

              <div className="card space-y-2">
                <p className="text-[0.8rem] font-bold">Ambiances & equipements</p>
                <div className="flex flex-wrap gap-1">
                  {restaurant.ambiences.map((ambience) => (
                    <span
                      key={ambience}
                      className="rounded-full bg-jade/10 px-2 py-0.5 text-[0.66rem] font-semibold text-jade"
                    >
                      {ambience}
                    </span>
                  ))}
                  {restaurant.facilities.map((facility) => (
                    <span
                      key={facility}
                      className="rounded-full bg-saffron/20 px-2 py-0.5 text-[0.66rem] font-semibold text-warning"
                    >
                      {facility}
                    </span>
                  ))}
                </div>
                <p className="text-[0.64rem] leading-relaxed text-muted">
                  Ces informations sont renseignees par l'etablissement et verifiees lors de la
                  validation de la fiche.
                </p>
                <Link to="/decouvrir" className="btn btn-soft btn-sm w-full">
                  <Icon name="compass" size={14} /> Decouvrir les lieux autour de moi
                </Link>
              </div>
            </div>
          ) : null}

          <p className="mt-4 text-center text-[0.62rem] leading-relaxed text-muted">
            Etablissement de demonstration. Adresse et position indicatives a Antananarivo.
          </p>
        </div>

        <Sheet
          open={reservationOpen}
          title={`Reserver chez ${restaurant.name}`}
          onClose={() => setReservationOpen(false)}
          footer={
            <Button className="w-full" disabled={reservationBusy} onClick={() => void reserve()}>
              {reservationBusy ? "Envoi..." : "Envoyer la demande"}
            </Button>
          }
        >
          <p className="rounded-2xl bg-jade/10 px-3 py-2 text-[0.68rem] leading-relaxed text-jade">
            La demande est transmise au restaurant. La confirmation reste a sa main : elle apparaitra
            dans votre espace reservations.
          </p>
          <div className="grid grid-cols-2 gap-2">
            <Field label="Date">
              <input
                type="date"
                value={reservationDate}
                min={new Date().toISOString().slice(0, 10)}
                onChange={(event) => setReservationDate(event.target.value)}
                className="field-input"
              />
            </Field>
            <Field label="Heure">
              <input
                type="time"
                value={reservationTime}
                onChange={(event) => setReservationTime(event.target.value)}
                className="field-input"
              />
            </Field>
          </div>
          <Field label="Nombre de personnes">
            <input
              type="number"
              min={1}
              max={20}
              value={reservationParty}
              onChange={(event) => setReservationParty(event.target.value)}
              className="field-input"
            />
          </Field>
          <Field label="Note (optionnel)">
            <textarea
              value={reservationNote}
              onChange={(event) => setReservationNote(event.target.value)}
              rows={2}
              placeholder="Table en terrasse, occasion speciale..."
              className="field-input resize-none"
            />
          </Field>
        </Sheet>

        <Sheet
          open={Boolean(selectedDish)}
          title={selectedDish?.name ?? ""}
          onClose={() => setSelectedDish(null)}
          footer={
            <Button variant="soft" className="w-full" onClick={() => setSelectedDish(null)}>
              Fermer
            </Button>
          }
        >
          {selectedDish?.photo ? (
            <img
              src={selectedDish.photo}
              alt={selectedDish.name}
              className="h-44 w-full rounded-2xl object-cover"
            />
          ) : null}
          <div className="flex items-center justify-between gap-3">
            <p className="text-lg font-extrabold text-jade">{money(selectedDish?.price ?? 0)}</p>
            <Badge color={selectedDish?.available ? "#21976B" : "#D94D4D"}>
              {selectedDish?.available ? "Disponible" : "Indisponible"}
            </Badge>
          </div>
          <p className="text-[0.78rem] leading-relaxed text-muted">{selectedDish?.description}</p>
          {selectedDish?.options.length ? (
            <div className="space-y-2">
              <p className="text-[0.7rem] font-semibold uppercase tracking-wide text-muted">
                Options proposees
              </p>
              {selectedDish.options.map((option) => (
                <div key={option.name} className="rounded-2xl bg-white p-3 ring-1 ring-black/5 dark:bg-surface-dark dark:ring-white/10">
                  <p className="text-[0.76rem] font-semibold">{option.name}</p>
                  <p className="mt-1 text-[0.7rem] text-muted">
                    {option.choices
                      .map((choice) =>
                        choice.extra ? `${choice.label} (+ ${money(choice.extra)})` : choice.label,
                      )
                      .join(" · ")}
                  </p>
                </div>
              ))}
            </div>
          ) : null}
          <p className="rounded-2xl bg-saffron/15 px-3 py-2 text-[0.66rem] leading-relaxed text-warning">
            Plat presente pour la decouverte. Aucune commande ni livraison n'est disponible depuis
            cette fiche.
          </p>
        </Sheet>

        <Sheet
          open={spotOpen}
          title="Nouveau spot photogenique"
          onClose={() => setSpotOpen(false)}
          footer={
            <Button
              className="w-full"
              onClick={() => void addSpot()}
              disabled={spotBusy || spotName.trim().length < 2}
            >
              {spotBusy ? "Ajout..." : "Ajouter le spot"}
            </Button>
          }
        >
          <p className="rounded-2xl bg-jade/10 px-3 py-2 text-[0.68rem] leading-relaxed text-jade">
            Presentez un endroit particulierement photogenique : mur decore, terrasse, coin photo,
            vue panoramique. Le spot sera publie sur votre fiche.
          </p>
          <Field label="Nom du spot">
            <input
              value={spotName}
              onChange={(event) => setSpotName(event.target.value)}
              placeholder="Ex : Mur de fleurs de la salle"
              className="field-input"
            />
          </Field>
          <Field label="Description">
            <textarea
              value={spotDescription}
              onChange={(event) => setSpotDescription(event.target.value)}
              rows={2}
              placeholder="Ce qui rend l'endroit unique..."
              className="field-input resize-none"
            />
          </Field>
          <div>
            <span className="field-label">Photo</span>
            <PhotoPicker value={spotPhoto} onChange={setSpotPhoto} />
          </div>
        </Sheet>

        <Sheet
          open={Boolean(spotPhotoTarget)}
          title={`Photo · ${spotPhotoTarget?.name ?? ""}`}
          onClose={() => setSpotPhotoTarget(null)}
          footer={
            <Button
              className="w-full"
              disabled={!newSpotPhoto[0]}
              onClick={async () => {
                if (!spotPhotoTarget || !newSpotPhoto[0]) return;
                try {
                  await api.addSpotPhoto(spotPhotoTarget.id, newSpotPhoto[0]);
                  setSpotPhotoTarget(null);
                  setNewSpotPhoto([]);
                  state.reload();
                } catch (error) {
                  toast(error instanceof Error ? error.message : "Envoi impossible.", "error");
                }
              }}
            >
              Publier la photo
            </Button>
          }
        >
          <p className="text-[0.68rem] leading-relaxed text-muted">
            Votre photo sera visible apres validation si vous n'etes pas le restaurateur. Les photos
            de personnes ne doivent etre publiees qu'avec leur accord.
          </p>
          <PhotoPicker value={newSpotPhoto} onChange={setNewSpotPhoto} />
        </Sheet>

        <GalleryUploadSheet
          open={uploadOpen}
          onClose={() => setUploadOpen(false)}
          hint={
            isOwner
              ? "Votre photo rejoint directement la galerie professionnelle de l'etablissement."
              : "Votre photo sera proposee a la galerie du restaurant puis validee par MIHINANA."
          }
          onSubmit={async (payload) => {
            try {
              await api.addGalleryPhoto(restaurant.slug, payload);
              state.reload();
              toast(
                isOwner
                  ? "Photo ajoutee a la galerie."
                  : "Photo envoyee, en attente de validation.",
                "success",
              );
            } catch (error) {
              toast(error instanceof Error ? error.message : "Ajout impossible.", "error");
            }
          }}
        />

        <MomentComposer
          open={momentOpen}
          onClose={() => setMomentOpen(false)}
          onCreated={() => state.reload()}
          defaultRestaurantSlug={restaurant.slug}
          restaurants={[{ slug: restaurant.slug, name: restaurant.name }]}
        />
      </div>

      {lightbox !== null && gallery[lightbox] ? (
        <Lightbox
          photos={gallery}
          index={lightbox}
          onClose={() => setLightbox(null)}
          onIndex={setLightbox}
        />
      ) : null}
    </Fragment>
  );
}
