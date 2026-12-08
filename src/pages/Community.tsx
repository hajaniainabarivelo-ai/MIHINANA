import { useState } from "react";
import { Link } from "react-router-dom";
import type { Moment, Post } from "@shared/types";
import { OCCASIONS } from "@shared/types";
import { useApp } from "@/context/AppContext";
import { api } from "@/lib/api";
import { useAsync } from "@/lib/hooks";
import { timeAgo } from "@/lib/format";
import { Avatar, Button, EmptyState, Field, Icon, Skeleton } from "@/components/ui";
import { MomentCard, MomentComposer } from "@/components/Moments";
import { SponsoredPost, usePlacementAds } from "@/components/Ads";

const PHOTO_CHOICES = [
  "/images/food-1.jpg",
  "/images/food-2.jpg",
  "/images/food-3.jpg",
  "/images/food-4.jpg",
  "/images/food-5.jpg",
  "/images/food-6.jpg",
];

const SCOPES = [
  { key: "all", label: "Fil" },
  { key: "following", label: "Abonnements" },
  { key: "mine", label: "Mes publications" },
] as const;

export default function Community() {
  const { me, toast, t, location, radiusKm } = useApp();
  const [scope, setScope] = useState<(typeof SCOPES)[number]["key"]>("all");
  const [composerOpen, setComposerOpen] = useState(false);
  const [text, setText] = useState("");
  const [photo, setPhoto] = useState<string | null>(null);
  const [restaurantSlug, setRestaurantSlug] = useState("");
  const [posting, setPosting] = useState(false);
  const [drafts, setDrafts] = useState<Record<number, string>>({});
  const [followed, setFollowed] = useState<Record<number, boolean>>({});
  const [momentOpen, setMomentOpen] = useState(false);
  const [momentOccasion, setMomentOccasion] = useState("");

  const feed = useAsync(() => api.feed(scope), [scope]);
  const contributors = useAsync(() => api.contributors(), []);
  const restaurants = useAsync(() => api.restaurants({}), []);
  const momentsState = useAsync(
    () => api.moments({ scope, occasion: momentOccasion || undefined, limit: 12 }),
    [scope, momentOccasion],
  );
  const communityAds = usePlacementAds("community", {
    lat: location?.lat,
    lng: location?.lng,
    radiusKm: radiusKm || undefined,
    limit: 1,
  });

  const posts = feed.data?.posts ?? [];
  const moments = momentsState.data?.moments ?? [];

  const reactMoment = async (moment: Moment) => {
    if (!me) {
      toast("Connectez-vous pour aimer un moment.", "error");
      return;
    }
    try {
      await api.reactMoment(moment.id);
      momentsState.reload();
    } catch (error) {
      toast(error instanceof Error ? error.message : "Action impossible.", "error");
    }
  };

  const commentMoment = async (moment: Moment, value: string) => {
    if (!me) {
      toast("Connectez-vous pour commenter.", "error");
      return;
    }
    await api.commentMoment(moment.id, value);
    momentsState.reload();
  };

  const reportMoment = async (moment: Moment, reason: string) => {
    await api.report("moment", moment.id, reason);
    toast("Signalement envoye a la moderation.", "success");
  };

  const publish = async () => {
    if (!text.trim() && !photo) {
      toast("Ajoutez un texte ou une photo.", "error");
      return;
    }
    setPosting(true);
    try {
      await api.createPost({ text: text.trim(), photo: photo ?? undefined, restaurantSlug: restaurantSlug || undefined });
      setText("");
      setPhoto(null);
      setRestaurantSlug("");
      setComposerOpen(false);
      feed.reload();
      toast("Publication partagee avec la communaute.", "success");
    } catch (error) {
      toast(error instanceof Error ? error.message : "Publication impossible.", "error");
    } finally {
      setPosting(false);
    }
  };

  const like = async (post: Post) => {
    if (!me) {
      toast("Connectez-vous pour aimer une publication.", "error");
      return;
    }
    try {
      await api.likePost(post.id);
      feed.reload();
    } catch (error) {
      toast(error instanceof Error ? error.message : "Action impossible.", "error");
    }
  };

  const comment = async (post: Post) => {
    const value = (drafts[post.id] ?? "").trim();
    if (!value) return;
    try {
      await api.commentPost(post.id, value);
      setDrafts((current) => ({ ...current, [post.id]: "" }));
      feed.reload();
    } catch (error) {
      toast(error instanceof Error ? error.message : "Commentaire impossible.", "error");
    }
  };

  const follow = async (userId: number) => {
    if (!me) {
      toast("Connectez-vous pour suivre un membre.", "error");
      return;
    }
    try {
      const result = await api.follow(userId);
      setFollowed((current) => ({ ...current, [userId]: result.following }));
      toast(result.following ? "Vous suivez ce membre." : "Vous ne suivez plus ce membre.", "info");
    } catch (error) {
      toast(error instanceof Error ? error.message : "Action impossible.", "error");
    }
  };

  return (
    <div className="screen">
      <div className="screen-pad">
        <header className="flex items-end justify-between gap-2 pt-4">
          <div>
            <p className="text-[0.7rem] font-semibold uppercase tracking-[0.16em] text-jade">MIHINANA</p>
            <h1 className="mt-1 text-2xl font-extrabold tracking-tight">{t("nav.community")}</h1>
            <p className="mt-0.5 text-xs text-muted">Les bonnes adresses, partagees par la communaute.</p>
          </div>
          <button
            type="button"
            className="icon-btn"
            aria-label="Nouvelle publication"
            onClick={() => {
              if (!me) {
                toast("Connectez-vous pour publier.", "error");
                return;
              }
              setComposerOpen((value) => !value);
            }}
          >
            <Icon name={composerOpen ? "x" : "plus"} size={18} />
          </button>
        </header>

        <Link
          to="/experiences"
          className="mt-3 flex items-center justify-between gap-2 rounded-2xl bg-ink px-3 py-2.5 text-white"
        >
          <div>
            <p className="text-[0.78rem] font-bold">Listes, défis et événements</p>
            <p className="text-[0.6rem] text-white/65">Décidez ensemble et rejoignez les rendez-vous locaux.</p>
          </div>
          <Icon name="right" size={16} className="text-saffron" />
        </Link>

        <div className="mt-3 flex gap-1.5 overflow-x-auto pb-1 hide-scrollbar">
          {SCOPES.map((entry) => (
            <button
              key={entry.key}
              type="button"
              className={`chip ${scope === entry.key ? "chip-active" : ""}`}
              onClick={() => setScope(entry.key)}
            >
              {entry.label}
            </button>
          ))}
        </div>

        <section className="mt-3">
          <div className="mb-1.5 flex items-baseline justify-between gap-2">
            <div>
              <h2 className="text-[0.95rem] font-bold">Moments</h2>
              <p className="text-[0.64rem] text-muted">
                Les experiences et photos publiees par les visiteurs.
              </p>
            </div>
            <button
              type="button"
              className="text-[0.7rem] font-semibold text-jade"
              onClick={() => {
                if (!me) {
                  toast("Connectez-vous pour publier un moment.", "error");
                  return;
                }
                setMomentOpen(true);
              }}
            >
              Partager un moment
            </button>
          </div>

          <div className="flex gap-1.5 overflow-x-auto pb-1 hide-scrollbar">
            <button
              type="button"
              className={`chip ${momentOccasion === "" ? "chip-active" : ""}`}
              onClick={() => setMomentOccasion("")}
            >
              Toutes les occasions
            </button>
            {OCCASIONS.map((occasion) => (
              <button
                key={occasion}
                type="button"
                className={`chip ${momentOccasion === occasion ? "chip-active" : ""}`}
                onClick={() => setMomentOccasion(momentOccasion === occasion ? "" : occasion)}
              >
                {occasion}
              </button>
            ))}
          </div>

          <div className="mt-2 space-y-2">
            {momentsState.loading ? (
              [0, 1].map((index) => <Skeleton key={index} className="h-64 w-full" />)
            ) : moments.length ? (
              moments.map((moment) => (
                <MomentCard
                  key={moment.id}
                  moment={moment}
                  currentUserId={me?.user.id ?? null}
                  onReact={(value) => void reactMoment(value)}
                  onComment={(value, text) => commentMoment(value, text)}
                  onReport={(value, reason) => reportMoment(value, reason)}
                />
              ))
            ) : (
              <p className="rounded-2xl bg-white px-3 py-4 text-center text-[0.7rem] text-muted ring-1 ring-black/5 dark:bg-surface-dark dark:ring-white/10">
                Aucun moment pour cette occasion. Soyez le premier a partager.
              </p>
            )}
          </div>
        </section>

        <div className="mt-4 mb-1 flex items-baseline justify-between gap-2">
          <h2 className="text-[0.95rem] font-bold">Publications</h2>
          <span className="text-[0.64rem] text-muted">Discussions et recommandations</span>
        </div>

        {composerOpen ? (
          <div className="card mt-2 space-y-2">
            <Field label="Votre publication">
              <textarea
                value={text}
                onChange={(event) => setText(event.target.value)}
                rows={3}
                placeholder="Racontez votre derniere decouverte culinaire..."
                className="field-input resize-none"
              />
            </Field>
            <div>
              <span className="field-label">Photo (optionnel)</span>
              <div className="flex gap-1.5 overflow-x-auto pb-1 hide-scrollbar">
                <button
                  type="button"
                  onClick={() => setPhoto(null)}
                  className={`grid h-14 w-14 shrink-0 place-items-center rounded-xl text-[0.62rem] font-semibold ring-1 ${
                    photo === null
                      ? "bg-saffron/25 text-body ring-saffron dark:text-white"
                      : "bg-white text-muted ring-black/5 dark:bg-surface-dark dark:ring-white/10"
                  }`}
                >
                  <Icon name="camera" size={16} />
                  Aucune
                </button>
                {PHOTO_CHOICES.map((source) => (
                  <button
                    key={source}
                    type="button"
                    onClick={() => setPhoto(source)}
                    className={`h-14 w-14 shrink-0 overflow-hidden rounded-xl ring-2 ${
                      photo === source ? "ring-saffron" : "ring-transparent"
                    }`}
                  >
                    <img src={source} alt="Choix de photo" className="h-full w-full object-cover" />
                  </button>
                ))}
              </div>
              <p className="text-[0.62rem] text-muted">
                Photos de demonstration. L'envoi de photos personnelles sera disponible avec la
                bibliotheque d'images.
              </p>
            </div>
            <Field label="Associer un restaurant">
              <select
                value={restaurantSlug}
                onChange={(event) => setRestaurantSlug(event.target.value)}
                className="field-input"
              >
                <option value="">Aucun restaurant</option>
                {(restaurants.data?.restaurants ?? []).map((restaurant) => (
                  <option key={restaurant.id} value={restaurant.slug}>
                    {restaurant.name}
                  </option>
                ))}
              </select>
            </Field>
            <div className="flex gap-2">
              <Button variant="soft" className="flex-1" onClick={() => setComposerOpen(false)}>
                Annuler
              </Button>
              <Button className="flex-1" onClick={() => void publish()} disabled={posting}>
                {posting ? "Publication..." : "Publier"}
              </Button>
            </div>
          </div>
        ) : null}

        <section className="mt-4">
          <div className="mb-2 flex items-baseline justify-between">
            <h2 className="text-[0.92rem] font-bold">Top contributeurs</h2>
            <span className="text-[0.66rem] text-muted">Classement communaute</span>
          </div>
          <div className="flex gap-2 overflow-x-auto pb-1 hide-scrollbar">
            {contributors.loading
              ? [0, 1, 2].map((index) => <Skeleton key={index} className="h-16 w-36 shrink-0" />)
              : (contributors.data?.contributors ?? []).slice(0, 8).map((person, index) => (
                  <div
                    key={person.id}
                    className="flex w-[9.5rem] shrink-0 items-center gap-2 rounded-2xl bg-white p-2 ring-1 ring-black/5 dark:bg-surface-dark dark:ring-white/10"
                  >
                    <span className="relative">
                      <Avatar name={person.name} src={person.avatar} size={32} />
                      <span className="absolute -bottom-1 -left-1 grid h-4 w-4 place-items-center rounded-full bg-saffron text-[0.55rem] font-bold text-ink">
                        {index + 1}
                      </span>
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[0.72rem] font-semibold">{person.name.split(" ")[0]}</p>
                      <p className="text-[0.6rem] text-muted">{person.score} points</p>
                      <button
                        type="button"
                        onClick={() => void follow(person.id)}
                        className={`text-[0.6rem] font-semibold ${
                          followed[person.id] ? "text-muted" : "text-jade"
                        }`}
                      >
                        {followed[person.id] ? "Suivi" : "Suivre"}
                      </button>
                    </div>
                  </div>
                ))}
          </div>
        </section>

        <section className="mt-4 space-y-2">
          {communityAds.campaign ? <SponsoredPost campaign={communityAds.campaign} /> : null}
          {feed.loading ? (
            [0, 1, 2].map((index) => <Skeleton key={index} className="h-40 w-full" />)
          ) : feed.error ? (
            <EmptyState
              title="Fil indisponible"
              description={feed.error}
              action={<Button onClick={feed.reload}>Reessayer</Button>}
            />
          ) : posts.length ? (
            posts.map((post) => (
              <article
                key={post.id}
                className="overflow-hidden rounded-[1.3rem] bg-white ring-1 ring-black/5 dark:bg-surface-dark dark:ring-white/10"
              >
                <div className="flex items-center gap-2 px-3 pt-3">
                  <Avatar name={post.userName} src={post.userAvatar} size={34} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[0.8rem] font-semibold">{post.userName}</p>
                    <p className="text-[0.62rem] text-muted">
                      {timeAgo(post.createdAt)}
                      {post.restaurantName ? ` · ${post.restaurantName}` : ""}
                    </p>
                  </div>
                  {post.restaurantId ? (
                    <span className="rounded-full bg-jade/10 px-2 py-0.5 text-[0.6rem] font-semibold text-jade">
                      Restaurant
                    </span>
                  ) : null}
                </div>

                {post.text ? (
                  <p className="px-3 pt-2 text-[0.8rem] leading-relaxed text-body/90 dark:text-slate-200/90">
                    {post.text}
                  </p>
                ) : null}

                {post.photo ? (
                  <div className="mt-2 h-48 w-full overflow-hidden">
                    <img src={post.photo} alt="" loading="lazy" className="h-full w-full object-cover" />
                  </div>
                ) : null}

                <div className="flex items-center gap-3 px-3 py-2">
                  <button
                    type="button"
                    onClick={() => void like(post)}
                    className={`inline-flex items-center gap-1 text-[0.72rem] font-semibold ${
                      post.liked ? "text-danger" : "text-muted"
                    }`}
                  >
                    <Icon name="heart" size={16} fill={post.liked} /> {post.likes}
                  </button>
                  <span className="inline-flex items-center gap-1 text-[0.72rem] text-muted">
                    <Icon name="users" size={15} /> {post.comments.length}
                  </span>
                  {post.restaurantSlug ? (
                    <Link
                      to={`/restaurant/${post.restaurantSlug}`}
                      className="ml-auto text-[0.68rem] font-semibold text-jade"
                    >
                      Voir la fiche
                    </Link>
                  ) : null}
                </div>

                <div className="space-y-2 border-t border-black/5 px-3 py-2 dark:border-white/10">
                  {post.comments.map((comment) => (
                    <div key={comment.id} className="flex items-start gap-2">
                      <Avatar name={comment.userName} src={comment.userAvatar} size={24} />
                      <div className="min-w-0 flex-1 rounded-xl bg-black/[0.04] px-2.5 py-1.5 dark:bg-white/[0.06]">
                        <p className="text-[0.7rem] font-semibold">
                          {comment.userName} <span className="font-normal text-muted">· {timeAgo(comment.createdAt)}</span>
                        </p>
                        <p className="text-[0.72rem] leading-snug">{comment.text}</p>
                      </div>
                    </div>
                  ))}

                  {me ? (
                    <div className="flex items-center gap-1.5">
                      <input
                        value={drafts[post.id] ?? ""}
                        onChange={(event) =>
                          setDrafts((current) => ({ ...current, [post.id]: event.target.value }))
                        }
                        onKeyDown={(event) => {
                          if (event.key === "Enter") void comment(post);
                        }}
                        placeholder="Ajouter un commentaire..."
                        className="field-input !py-1.5 !text-[0.74rem]"
                      />
                      <button
                        type="button"
                        onClick={() => void comment(post)}
                        className="icon-btn !h-8 !w-8"
                        aria-label="Envoyer"
                      >
                        <Icon name="arrow-right" size={14} />
                      </button>
                    </div>
                  ) : (
                    <Link to="/connexion" className="text-[0.7rem] font-semibold text-jade">
                      Connectez-vous pour commenter
                    </Link>
                  )}
                </div>
              </article>
            ))
          ) : (
            <EmptyState
              icon="users"
              title={scope === "following" ? "Aucune publication suivie" : "Aucune publication"}
              description={
                scope === "following"
                  ? "Suivez des membres pour voir leurs decouvertes ici."
                  : "Soyez le premier a partager une adresse."
              }
              action={
                <Button variant="soft" onClick={() => setScope("all")}>
                  Voir le fil general
                </Button>
              }
            />
          )}
        </section>

        <p className="pb-2 text-center text-[0.62rem] leading-relaxed text-muted">
          La communaute MIHINANA est moderee. Tout contenu inapproprie peut etre signale et retire.
          Les photos de personnes ne doivent etre publiees qu'avec leur accord.
        </p>
      </div>

      <MomentComposer
        open={momentOpen}
        onClose={() => setMomentOpen(false)}
        onCreated={() => momentsState.reload()}
        restaurants={(restaurants.data?.restaurants ?? []).map((restaurant) => ({
          slug: restaurant.slug,
          name: restaurant.name,
        }))}
      />
    </div>
  );
}
