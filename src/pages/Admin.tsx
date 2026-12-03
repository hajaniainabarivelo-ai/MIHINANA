import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import type { Role } from "@shared/types";
import { ORDER_STATUS_LABEL, RESTAURANT_STATUS_LABEL } from "@shared/types";
import { useApp } from "@/context/AppContext";
import { api } from "@/lib/api";
import { useAsync } from "@/lib/hooks";
import { dateTime, money, timeAgo, STATUS_TONE } from "@/lib/format";
import {
  Avatar,
  Badge,
  Button,
  EmptyState,
  Icon,
  PageHeader,
  Skeleton,
  StatCard,
} from "@/components/ui";

type Tab = "etablissements" | "livreurs" | "utilisateurs" | "avis" | "commandes" | "moderation" | "publicites";

const ROLES: Role[] = ["client", "restaurateur", "livreur", "admin"];

const RESTAURANT_STATUSES = ["non_verifie", "a_verifier", "verifie", "ferme"] as const;

export default function Admin() {
  const { me, ready, toast } = useApp();
  const navigate = useNavigate();
  const isAdmin = me?.user.role === "admin";
  const state = useAsync(() => (isAdmin ? api.admin() : Promise.resolve(null)), [me?.user.id]);
  const [tab, setTab] = useState<Tab>("etablissements");
  const [busy, setBusy] = useState<string | null>(null);
  const [adCpm, setAdCpm] = useState("4000");
  const [adCpc, setAdCpc] = useState("300");

  if (!ready) {
    return (
      <div className="screen">
        <PageHeader title="Administration" />
        <div className="screen-pad space-y-2 pt-4">
          <Skeleton className="h-20 w-full" />
          <Skeleton className="h-32 w-full" />
        </div>
      </div>
    );
  }

  if (!me) {
    return (
      <div className="screen">
        <PageHeader title="Administration" onBack={() => navigate(-1)} />
        <EmptyState
          icon="shield"
          title="Acces administrateur"
          description="Connectez-vous avec admin@mihinana.mg / demo1234 pour ouvrir le tableau de bord."
          action={<Link to="/connexion" className="btn btn-primary">Se connecter</Link>}
        />
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="screen">
        <PageHeader title="Administration" onBack={() => navigate(-1)} />
        <EmptyState
          icon="shield"
          title="Acces reserve aux administrateurs"
          description="Votre compte n'a pas les droits d'administration."
          action={<Link to="/" className="btn btn-soft">Retour a la carte</Link>}
        />
      </div>
    );
  }

  const data = state.data;

  const run = async (key: string, action: () => Promise<unknown>, message: string) => {
    setBusy(key);
    try {
      await action();
      state.reload();
      toast(message, "success");
    } catch (error) {
      toast(error instanceof Error ? error.message : "Action impossible.", "error");
    } finally {
      setBusy(null);
    }
  };

  if (state.loading) {
    return (
      <div className="screen">
        <PageHeader title="Administration" />
        <div className="screen-pad space-y-2 pt-4">
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-40 w-full" />
        </div>
      </div>
    );
  }

  if (state.error || !data) {
    return (
      <div className="screen">
        <PageHeader title="Administration" />
        <EmptyState
          title="Tableau de bord indisponible"
          description={state.error ?? "Reessayez dans un instant."}
          action={<Button onClick={state.reload}>Reessayer</Button>}
        />
      </div>
    );
  }

  return (
    <div className="screen">
      <PageHeader
        title="Administration"
        subtitle="MIHINANA · Antananarivo"
        onBack={() => navigate("/profil")}
        right={
          <button type="button" className="icon-btn" onClick={state.reload} aria-label="Actualiser">
            <Icon name="trending" size={16} />
          </button>
        }
      />

      <div className="screen-pad space-y-3">
        <div className="grid grid-cols-2 gap-2">
          <StatCard label="Utilisateurs" value={String(data.stats.users)} />
          <StatCard label="Restaurants" value={String(data.stats.restaurants)} tone="#3E7CB1" />
          <StatCard label="Commandes" value={String(data.stats.orders)} tone="#8C6239" hint={`${data.stats.pending} en cours`} />
          <StatCard
            label="Volume livre"
            value={money(data.stats.revenue)}
            tone="#167C63"
            hint={`commission ${money(data.stats.commission)}`}
          />
          <StatCard label="Livreurs" value={String(data.stats.couriers)} tone="#21976B" />
          <StatCard label="Panier moyen" value={money(data.stats.averageBasket)} tone="#E8A23A" hint={`${data.stats.cancelled} annulees`} />
        </div>

        <div className="flex gap-1.5 overflow-x-auto pb-1 hide-scrollbar">
          {[
            { key: "etablissements", label: `Etablissements (${data.restaurants.length})` },
            { key: "livreurs", label: `Livreurs (${data.couriers.length})` },
            { key: "utilisateurs", label: `Utilisateurs (${data.users.length})` },
            { key: "avis", label: `Avis (${data.reviews.length})` },
            { key: "commandes", label: "Commandes" },
            {
              key: "moderation",
              label: `Moderation (${data.pendingPhotos.length + data.pendingSpots.length + data.reports.length})`,
            },
            { key: "publicites", label: `Publicite (${data.adCampaigns.length})` },
          ].map((entry) => (
            <button
              key={entry.key}
              type="button"
              className={`chip ${tab === entry.key ? "chip-active" : ""}`}
              onClick={() => setTab(entry.key as Tab)}
            >
              {entry.label}
            </button>
          ))}
        </div>

        {tab === "etablissements" ? (
          <div className="space-y-2">
            {data.restaurants.map((restaurant) => (
              <div
                key={restaurant.id}
                className="rounded-[1.2rem] bg-white p-3 ring-1 ring-black/5 dark:bg-surface-dark dark:ring-white/10"
              >
                <div className="flex items-start gap-2.5">
                  <div className="h-11 w-11 shrink-0 overflow-hidden rounded-xl">
                    <img
                      src={restaurant.photos[0] ?? "/images/food-1.jpg"}
                      alt={restaurant.name}
                      className="h-full w-full object-cover"
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[0.84rem] font-bold">{restaurant.name}</p>
                    <p className="truncate text-[0.64rem] text-muted">
                      {restaurant.category} · {restaurant.address.split(",")[0]}
                    </p>
                    <p className="text-[0.62rem] text-muted">
                      Proprietaire : {restaurant.ownerName ?? "non rattache"}
                    </p>
                  </div>
                  <Badge color={restaurant.status === "verifie" ? "#21976B" : "#E8A23A"}>
                    {RESTAURANT_STATUS_LABEL[restaurant.status]}
                  </Badge>
                </div>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {RESTAURANT_STATUSES.filter((status) => status !== restaurant.status).map((status) => (
                    <Button
                      key={status}
                      variant={status === "verifie" ? "primary" : "soft"}
                      className="btn-sm"
                      disabled={busy === `resto-${restaurant.id}`}
                      onClick={() =>
                        void run(
                          `resto-${restaurant.id}`,
                          () => api.adminSetRestaurantStatus(restaurant.id, status),
                          `${restaurant.name} · ${RESTAURANT_STATUS_LABEL[status].toLowerCase()}`,
                        )
                      }
                    >
                      {RESTAURANT_STATUS_LABEL[status]}
                    </Button>
                  ))}
                  <Link
                    to={`/restaurant/${restaurant.slug}`}
                    className="btn btn-ghost btn-sm !px-2 !py-1 text-[0.7rem]"
                  >
                    Voir la fiche
                  </Link>
                </div>
              </div>
            ))}
          </div>
        ) : null}

        {tab === "livreurs" ? (
          <div className="space-y-2">
            {data.couriers.map((courier) => (
              <div
                key={courier.userId}
                className="rounded-[1.2rem] bg-white p-3 ring-1 ring-black/5 dark:bg-surface-dark dark:ring-white/10"
              >
                <div className="flex items-center gap-2.5">
                  <Avatar name={courier.name} size={38} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[0.82rem] font-bold">{courier.name}</p>
                    <p className="truncate text-[0.64rem] text-muted">
                      {courier.email} · {courier.vehicle}
                    </p>
                  </div>
                  <Badge color={courier.verified ? "#21976B" : "#E8A23A"}>
                    {courier.verified ? "Verifie" : "A verifier"}
                  </Badge>
                </div>
                <p className="mt-1.5 text-[0.64rem] text-muted">
                  {courier.deliveries} livraison{courier.deliveries > 1 ? "s" : ""} terminee
                  {courier.deliveries > 1 ? "s" : ""} ·{" "}
                  {courier.available ? "disponible" : "indisponible"}
                </p>
                <Button
                  variant={courier.verified ? "soft" : "primary"}
                  className="btn-sm mt-2"
                  disabled={busy === `courier-${courier.userId}`}
                  onClick={() =>
                    void run(
                      `courier-${courier.userId}`,
                      () => api.adminVerifyCourier(courier.userId, !courier.verified),
                      courier.verified ? "Livreur suspendu." : "Livreur verifie.",
                    )
                  }
                >
                  {courier.verified ? "Retirer la verification" : "Verifier le livreur"}
                </Button>
              </div>
            ))}
            {!data.couriers.length ? <EmptyState icon="bike" title="Aucun livreur inscrit" /> : null}
          </div>
        ) : null}

        {tab === "utilisateurs" ? (
          <div className="space-y-2">
            {data.users.map((user) => (
              <div
                key={user.id}
                className="rounded-[1.2rem] bg-white p-3 ring-1 ring-black/5 dark:bg-surface-dark dark:ring-white/10"
              >
                <div className="flex items-center gap-2.5">
                  <Avatar name={user.name} src={user.avatar} size={36} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[0.8rem] font-semibold">{user.name}</p>
                    <p className="truncate text-[0.64rem] text-muted">{user.email}</p>
                  </div>
                  <Badge color={user.role === "admin" ? "#D94D4D" : user.role === "restaurateur" ? "#3E7CB1" : "#167C63"}>
                    {user.role}
                  </Badge>
                </div>
                {user.id !== me.user.id ? (
                  <div className="mt-2 flex flex-wrap gap-1">
                    {ROLES.filter((role) => role !== user.role).map((role) => (
                      <button
                        key={role}
                        type="button"
                        disabled={busy === `user-${user.id}`}
                        onClick={() =>
                          void run(`user-${user.id}`, () => api.adminSetRole(user.id, role), `Role : ${role}`)
                        }
                        className="chip !px-2 !py-0.5 !text-[0.62rem]"
                      >
                        {role}
                      </button>
                    ))}
                  </div>
                ) : (
                  <p className="mt-1.5 text-[0.62rem] text-muted">Votre compte administrateur</p>
                )}
              </div>
            ))}
          </div>
        ) : null}

        {tab === "avis" ? (
          <div className="space-y-2">
            {data.reviews.map((review) => (
              <div
                key={review.id}
                className="rounded-[1.2rem] bg-white p-3 ring-1 ring-black/5 dark:bg-surface-dark dark:ring-white/10"
              >
                <div className="flex items-center gap-2">
                  <Avatar name={review.userName} src={review.userAvatar} size={28} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[0.76rem] font-semibold">{review.userName}</p>
                    <p className="truncate text-[0.62rem] text-muted">
                      {review.restaurantName} · {timeAgo(review.createdAt)}
                    </p>
                  </div>
                  <Badge color={review.rating >= 4 ? "#21976B" : review.rating === 3 ? "#E8A23A" : "#D94D4D"}>
                    {review.rating} / 5
                  </Badge>
                </div>
                <p className="mt-1.5 text-[0.72rem] leading-snug text-muted">{review.text}</p>
                <Button
                  variant={review.hidden ? "soft" : "danger"}
                  className="btn-sm mt-2"
                  disabled={busy === `review-${review.id}`}
                  onClick={() =>
                    void run(
                      `review-${review.id}`,
                      () => api.moderateReview(review.id, !review.hidden),
                      review.hidden ? "Avis republie." : "Avis masque.",
                    )
                  }
                >
                  {review.hidden ? "Republier l'avis" : "Masquer l'avis"}
                </Button>
              </div>
            ))}
            {!data.reviews.length ? <EmptyState icon="star" title="Aucun avis" /> : null}
          </div>
        ) : null}

        {tab === "moderation" ? (
          <div className="space-y-2.5">
            <div className="card space-y-2">
              <p className="text-[0.82rem] font-bold">
                Photos proposees ({data.pendingPhotos.length})
              </p>
              {data.pendingPhotos.length ? (
                data.pendingPhotos.map((photo) => (
                  <div
                    key={photo.id}
                    className="flex gap-2.5 rounded-xl bg-sand p-2 dark:bg-night/50"
                  >
                    <img
                      src={photo.url}
                      alt={photo.caption ?? "Photo proposee"}
                      className="h-16 w-16 shrink-0 rounded-lg object-cover"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[0.72rem] font-semibold">
                        {photo.caption ?? "Sans legende"}
                      </p>
                      <p className="text-[0.62rem] text-muted">
                        {photo.authorName} · {photo.category} · restaurant #{photo.restaurantId}
                      </p>
                      <div className="mt-1 flex gap-1.5">
                        <Button
                          variant="soft"
                          className="btn-sm"
                          disabled={busy === `photo-${photo.id}`}
                          onClick={() =>
                            void run(
                              `photo-${photo.id}`,
                              () => api.moderateGalleryPhoto(photo.id, true),
                              "Photo publiee dans la galerie.",
                            )
                          }
                        >
                          Valider
                        </Button>
                        <Button
                          variant="danger"
                          className="btn-sm"
                          disabled={busy === `photo-${photo.id}`}
                          onClick={() =>
                            void run(
                              `photo-${photo.id}`,
                              () => api.moderateGalleryPhoto(photo.id, false),
                              "Photo retiree.",
                            )
                          }
                        >
                          Refuser
                        </Button>
                      </div>
                    </div>
                  </div>
                ))
              ) : (
                <p className="text-[0.66rem] text-muted">Aucune photo en attente.</p>
              )}
            </div>

            <div className="card space-y-2">
              <p className="text-[0.82rem] font-bold">
                Spots proposes ({data.pendingSpots.length})
              </p>
              {data.pendingSpots.length ? (
                data.pendingSpots.map((spot) => (
                  <div
                    key={spot.id}
                    className="flex gap-2.5 rounded-xl bg-sand p-2 dark:bg-night/50"
                  >
                    {spot.photo ? (
                      <img
                        src={spot.photo}
                        alt={spot.name}
                        className="h-16 w-16 shrink-0 rounded-lg object-cover"
                      />
                    ) : null}
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[0.72rem] font-semibold">{spot.name}</p>
                      <p className="line-clamp-2 text-[0.62rem] text-muted">
                        {spot.description}
                      </p>
                      <p className="text-[0.6rem] text-muted">
                        {spot.authorName ?? "Communaute"} · {spot.restaurantName}
                      </p>
                      <div className="mt-1 flex gap-1.5">
                        <Button
                          variant="soft"
                          className="btn-sm"
                          disabled={busy === `spot-${spot.id}`}
                          onClick={() =>
                            void run(
                              `spot-${spot.id}`,
                              () => api.moderateSpot(spot.id, true),
                              "Spot valide.",
                            )
                          }
                        >
                          Valider
                        </Button>
                        <Button
                          variant="danger"
                          className="btn-sm"
                          disabled={busy === `spot-${spot.id}`}
                          onClick={() =>
                            void run(
                              `spot-${spot.id}`,
                              () => api.moderateSpot(spot.id, false),
                              "Spot retire.",
                            )
                          }
                        >
                          Refuser
                        </Button>
                      </div>
                    </div>
                  </div>
                ))
              ) : (
                <p className="text-[0.66rem] text-muted">Aucun spot en attente.</p>
              )}
            </div>

            <div className="card space-y-2">
              <p className="text-[0.82rem] font-bold">
                Signalements ({data.reports.length})
              </p>
              {data.reports.length ? (
                data.reports.map((report) => (
                  <div
                    key={report.id}
                    className="rounded-xl bg-sand p-2 text-[0.72rem] dark:bg-night/50"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="font-semibold">
                        {report.kind} #{report.targetId}
                      </p>
                      <span className="text-[0.6rem] text-muted">
                        {timeAgo(report.createdAt)}
                      </span>
                    </div>
                    <p className="mt-0.5 text-[0.66rem] text-muted">{report.reason}</p>
                    <p className="text-[0.6rem] text-muted">
                      Signale par {report.reporterName ?? "un visiteur"}
                    </p>
                    <div className="mt-1 flex gap-1.5">
                      <Button
                        variant="soft"
                        className="btn-sm"
                        disabled={busy === `report-${report.id}`}
                        onClick={() =>
                          void run(
                            `report-${report.id}`,
                            () => api.resolveReport(report.id, false),
                            "Signalement clos.",
                          )
                        }
                      >
                        Conserver
                      </Button>
                      <Button
                        variant="danger"
                        className="btn-sm"
                        disabled={busy === `report-${report.id}`}
                        onClick={() =>
                          void run(
                            `report-${report.id}`,
                            () => api.resolveReport(report.id, true),
                            "Contenu masque.",
                          )
                        }
                      >
                        Masquer le contenu
                      </Button>
                    </div>
                  </div>
                ))
              ) : (
                <p className="text-[0.66rem] text-muted">Aucun signalement en attente.</p>
              )}
            </div>

            <p className="text-center text-[0.62rem] leading-relaxed text-muted">
              La moderation traite les photos, spots et signalements. Les contenus des personnes
              ne sont publies qu'avec leur accord.
            </p>
          </div>
        ) : null}

        {tab === "publicites" ? (
          <div className="space-y-2.5">
            <div className="grid grid-cols-3 gap-2">
              <StatCard label="Annonceurs" value={String(data.adTotals.advertisers)} />
              <StatCard label="Campagnes actives" value={String(data.adTotals.active)} tone="#3E7CB1" />
              <StatCard label="Budget total" value={money(data.adTotals.budget)} tone="#E8A23A" />
              <StatCard label="Depenses" value={money(data.adTotals.spent)} tone="#D94D4D" />
              <StatCard label="Impressions" value={String(data.adTotals.impressions)} />
              <StatCard label="Clics" value={String(data.adTotals.clicks)} tone="#21976B" />
            </div>

            <div className="card space-y-2">
              <p className="text-[0.82rem] font-bold">Tarifs publicitaires</p>
              <p className="text-[0.62rem] text-muted">
                Tarif actuel : CPM {money(data.adPricing.cpm)} · CPC {money(data.adPricing.cpc)}
              </p>
              <div className="grid grid-cols-2 gap-2">
                <label className="block">
                  <span className="field-label">CPM (Ar / 1000 impressions)</span>
                  <input value={adCpm} onChange={(event) => setAdCpm(event.target.value)} inputMode="numeric" className="field-input" />
                </label>
                <label className="block">
                  <span className="field-label">CPC (Ar / clic)</span>
                  <input value={adCpc} onChange={(event) => setAdCpc(event.target.value)} inputMode="numeric" className="field-input" />
                </label>
              </div>
              <Button
                variant="soft"
                className="w-full"
                disabled={busy === "ad-pricing"}
                onClick={() =>
                  void run(
                    "ad-pricing",
                    () => api.adminUpdateAdPricing({ cpm: Number(adCpm) || 4000, cpc: Number(adCpc) || 300 }),
                    "Tarifs publicitaires mis a jour.",
                  )
                }
              >
                Enregistrer les tarifs
              </Button>
            </div>

            <div className="card space-y-2">
              <p className="text-[0.82rem] font-bold">Annonceurs</p>
              {data.advertisers.map((advertiser) => (
                <div key={advertiser.id} className="flex items-center justify-between gap-2 rounded-xl bg-sand p-2 dark:bg-night/50">
                  <div className="min-w-0">
                    <p className="truncate text-[0.72rem] font-semibold">{advertiser.name}</p>
                    <p className="truncate text-[0.6rem] text-muted">
                      {advertiser.contactEmail} · {advertiser.campaigns} campagne{advertiser.campaigns > 1 ? "s" : ""}
                    </p>
                  </div>
                  <Badge color={advertiser.status === "actif" ? "#21976B" : "#D94D4D"}>
                    {advertiser.status}
                  </Badge>
                  <Button
                    variant={advertiser.status === "actif" ? "danger" : "soft"}
                    className="btn-sm"
                    disabled={busy === `adv-${advertiser.id}`}
                    onClick={() =>
                      void run(
                        `adv-${advertiser.id}`,
                        () =>
                          api.adminUpdateAdvertiser(
                            advertiser.id,
                            advertiser.status === "actif" ? "suspendu" : "actif",
                          ),
                        "Annonceur mis a jour.",
                      )
                    }
                  >
                    {advertiser.status === "actif" ? "Suspendre" : "Valider"}
                  </Button>
                </div>
              ))}
            </div>

            <div className="space-y-2">
              <p className="text-[0.82rem] font-bold">Campagnes</p>
              {data.adCampaigns.map((campaign) => (
                <div key={campaign.id} className="card space-y-1.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-[0.82rem] font-bold">{campaign.name}</p>
                      <p className="text-[0.62rem] text-muted">
                        {campaign.advertiserName} · {campaign.restaurantName} · {campaign.format} / {campaign.placement}
                      </p>
                    </div>
                    <Badge color={campaign.status === "active" ? "#21976B" : campaign.status === "refusee" ? "#D94D4D" : "#E8A23A"}>
                      {campaign.status}
                    </Badge>
                  </div>
                  <p className="text-[0.64rem] leading-snug text-muted">{campaign.description}</p>
                  <p className="text-[0.6rem] text-muted">
                    Zone {campaign.zone} · {campaign.audience} · {new Date(campaign.startAt).toLocaleDateString("fr-FR")} -{" "}
                    {new Date(campaign.endAt).toLocaleDateString("fr-FR")}
                  </p>
                  <div className="grid grid-cols-3 gap-1 text-center text-[0.6rem]">
                    <div className="rounded-lg bg-sand py-1 dark:bg-night/50">
                      <p className="font-bold">{campaign.stats.impressions}</p>
                      <p className="text-muted">Impressions</p>
                    </div>
                    <div className="rounded-lg bg-sand py-1 dark:bg-night/50">
                      <p className="font-bold">{campaign.stats.clicks}</p>
                      <p className="text-muted">Clics</p>
                    </div>
                    <div className="rounded-lg bg-sand py-1 dark:bg-night/50">
                      <p className="font-bold">{money(campaign.stats.spent)}</p>
                      <p className="text-muted">Depense</p>
                    </div>
                  </div>
                  <p className="text-[0.6rem] text-muted">
                    Budget {money(campaign.budget)} · {campaign.paid ? "payee" : "paiement en attente"}
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {campaign.status !== "active" ? (
                      <Button
                        className="btn-sm"
                        disabled={busy === `ad-${campaign.id}`}
                        onClick={() =>
                          void run(
                            `ad-${campaign.id}`,
                            () => api.adminUpdateAd(campaign.id, { status: "active", paid: true }),
                            "Campagne validee et publiee.",
                          )
                        }
                      >
                        Valider / activer
                      </Button>
                    ) : (
                      <Button
                        variant="soft"
                        className="btn-sm"
                        disabled={busy === `ad-${campaign.id}`}
                        onClick={() =>
                          void run(
                            `ad-${campaign.id}`,
                            () => api.adminUpdateAd(campaign.id, { status: "pausee" }),
                            "Campagne suspendue.",
                          )
                        }
                      >
                        Suspendre
                      </Button>
                    )}
                    {!campaign.paid ? (
                      <Button
                        variant="soft"
                        className="btn-sm"
                        disabled={busy === `ad-${campaign.id}`}
                        onClick={() =>
                          void run(
                            `ad-${campaign.id}`,
                            () => api.adminUpdateAd(campaign.id, { paid: true }),
                            "Paiement publicitaire enregistre.",
                          )
                        }
                      >
                        Marquer payee
                      </Button>
                    ) : null}
                    <Button
                      variant="danger"
                      className="btn-sm"
                      disabled={busy === `ad-${campaign.id}`}
                      onClick={() =>
                        void run(
                          `ad-${campaign.id}`,
                          () => api.adminUpdateAd(campaign.id, { status: "refusee" }),
                          "Contenu sponsorise refuse.",
                        )
                      }
                    >
                      Refuser
                    </Button>
                  </div>
                </div>
              ))}
            </div>

            <div className="card space-y-2">
              <p className="text-[0.82rem] font-bold">Abonnements professionnels</p>
              {data.professionalSubscriptions.length ? (
                data.professionalSubscriptions.map((subscription) => (
                  <div key={subscription.restaurantId} className="flex items-center justify-between gap-2 rounded-xl bg-sand p-2 dark:bg-night/50">
                    <div className="min-w-0">
                      <p className="truncate text-[0.72rem] font-semibold">{subscription.restaurantName}</p>
                      <p className="text-[0.6rem] text-muted">
                        {subscription.plan} · echeance {new Date(subscription.renewalAt).toLocaleDateString("fr-FR")}
                      </p>
                    </div>
                    <Badge color={subscription.status === "actif" ? "#21976B" : "#D94D4D"}>
                      {subscription.status}
                    </Badge>
                    <Button
                      variant={subscription.status === "actif" ? "danger" : "soft"}
                      className="btn-sm"
                      disabled={busy === `sub-${subscription.restaurantId}`}
                      onClick={() =>
                        void run(
                          `sub-${subscription.restaurantId}`,
                          () =>
                            api.adminUpdateSubscription(subscription.restaurantId, {
                              status: subscription.status === "actif" ? "suspendu" : "actif",
                            }),
                          "Abonnement mis a jour.",
                        )
                      }
                    >
                      {subscription.status === "actif" ? "Suspendre" : "Reactiver"}
                    </Button>
                  </div>
                ))
              ) : (
                <p className="text-[0.66rem] text-muted">Aucun abonnement professionnel.</p>
              )}
            </div>

            <p className="text-center text-[0.62rem] leading-relaxed text-muted">
              Les campagnes payantes restent separees des classements organiques. Elles ne peuvent jamais
              modifier les notes, masquer des resultats ou contourner la frequence publicitaire.
            </p>
          </div>
        ) : null}

        {tab === "commandes" ? (
          <div className="space-y-2">
            {data.orders.map((order) => (
              <Link
                key={order.id}
                to={`/commandes/${order.code}`}
                className="block rounded-[1.2rem] bg-white p-3 ring-1 ring-black/5 dark:bg-surface-dark dark:ring-white/10"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-[0.8rem] font-bold">{order.restaurantName}</p>
                    <p className="text-[0.64rem] text-muted">
                      {order.code} · {order.userName} · {dateTime(order.createdAt)}
                    </p>
                  </div>
                  <Badge color={STATUS_TONE[order.status]}>{ORDER_STATUS_LABEL[order.status]}</Badge>
                </div>
                <div className="mt-1 flex items-center justify-between text-[0.7rem]">
                  <span className="truncate text-muted">{order.address.split(",")[0]}</span>
                  <span className="font-bold text-jade">{money(order.total)}</span>
                </div>
              </Link>
            ))}
          </div>
        ) : null}

        <div className="card space-y-1.5">
          <p className="text-[0.8rem] font-bold">Promotions de la plateforme</p>
          {data.promotions.map((promotion) => (
            <div key={promotion.id} className="flex items-center justify-between gap-2 text-[0.74rem]">
              <div className="min-w-0">
                <p className="truncate font-semibold">{promotion.code}</p>
                <p className="truncate text-[0.62rem] text-muted">
                  {promotion.restaurantName ?? "Toute la plateforme"} · -{promotion.percent}%
                </p>
              </div>
              <button
                type="button"
                disabled={busy === `promo-${promotion.id}`}
                onClick={() =>
                  void run(
                    `promo-${promotion.id}`,
                    () => api.togglePromotion(promotion.id, !promotion.active),
                    promotion.active ? "Promotion desactivee." : "Promotion activee.",
                  )
                }
                className={`rounded-full px-2.5 py-1 text-[0.64rem] font-semibold ${
                  promotion.active ? "bg-success/15 text-success" : "bg-muted/20 text-muted"
                }`}
              >
                {promotion.active ? "Active" : "Inactive"}
              </button>
            </div>
          ))}
        </div>

        <p className="text-center text-[0.62rem] leading-relaxed text-muted">
          Les donnees de ce tableau de bord proviennent de la base de demonstration MIHINANA.
        </p>
      </div>
    </div>
  );
}
