import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import type { Moment } from "@shared/types";
import { OCCASIONS } from "@shared/types";
import { timeAgo } from "@/lib/format";
import { api } from "@/lib/api";
import { Avatar, Badge, Button, Field, Icon, Sheet, Stars } from "@/components/ui";
import { PhotoPicker } from "@/components/Gallery";

export function MomentCard({
  moment,
  currentUserId,
  onReact,
  onComment,
  onReport,
}: {
  moment: Moment;
  currentUserId?: number | null;
  onReact: (moment: Moment) => void;
  onComment: (moment: Moment, text: string) => Promise<void>;
  onReport: (moment: Moment, reason: string) => Promise<void>;
}) {
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [reporting, setReporting] = useState(false);
  const [reported, setReported] = useState(false);

  const submitComment = async () => {
    const value = draft.trim();
    if (!value) return;
    setSending(true);
    try {
      await onComment(moment, value);
      setDraft("");
    } finally {
      setSending(false);
    }
  };

  const submitReport = async () => {
    if (reason.trim().length < 3) return;
    setReporting(true);
    try {
      await onReport(moment, reason.trim());
      setReason("");
      setReportOpen(false);
      setReported(true);
    } finally {
      setReporting(false);
    }
  };

  return (
    <article className="overflow-hidden rounded-[1.3rem] bg-white ring-1 ring-black/5 dark:bg-surface-dark dark:ring-white/10">
      <div className="flex items-center gap-2 px-3 pt-3">
        <Avatar name={moment.userName} src={moment.userAvatar} size={34} />
        <div className="min-w-0 flex-1">
          <p className="truncate text-[0.8rem] font-semibold">{moment.userName}</p>
          <p className="truncate text-[0.62rem] text-muted">
            {timeAgo(moment.createdAt)}
            {moment.visitDate ? ` · visite du ${moment.visitDate}` : ""}
          </p>
        </div>
        <Badge color="#B07CC6">{moment.occasion}</Badge>
      </div>

      {moment.photos.length ? (
        <div className="relative mt-2 space-y-1">
          <div className="h-52 w-full overflow-hidden bg-ink/10">
            <img
              src={moment.photos[0]}
              alt={`Moment de ${moment.userName}`}
              loading="lazy"
              className="h-full w-full object-cover"
            />
          </div>
          {moment.photos.length > 1 ? (
            <div className="grid grid-cols-3 gap-1 px-2">
              {moment.photos.slice(1, 4).map((url, index) => (
                <div key={`${url}-${index}`} className="h-20 overflow-hidden rounded-lg">
                  <img
                    src={url}
                    alt={`Moment de ${moment.userName}, photo ${index + 2}`}
                    loading="lazy"
                    className="h-full w-full object-cover"
                  />
                </div>
              ))}
              {moment.photos.length > 4 ? (
                <div className="grid h-20 place-items-center rounded-lg bg-black/5 text-[0.72rem] font-semibold text-muted dark:bg-white/10">
                  +{moment.photos.length - 4} photos
                </div>
              ) : null}
            </div>
          ) : null}
          <span className="absolute right-2 top-2 rounded-full bg-black/45 px-2 py-0.5 text-[0.6rem] font-semibold text-white backdrop-blur">
            {moment.photos.length} photo{moment.photos.length > 1 ? "s" : ""}
          </span>
        </div>
      ) : null}

      <div className="px-3 pt-2">
        {moment.text ? (
          <p className="text-[0.8rem] leading-relaxed text-body/90 dark:text-slate-200/90">
            {moment.text}
          </p>
        ) : null}
        <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[0.68rem] text-muted">
          {moment.rating > 0 ? (
            <span className="inline-flex items-center gap-1 font-semibold text-body dark:text-slate-200">
              <Stars value={moment.rating} size={11} /> {moment.rating.toFixed(1)}
            </span>
          ) : null}
          {moment.restaurantSlug ? (
            <Link
              to={`/restaurant/${moment.restaurantSlug}`}
              className="inline-flex items-center gap-1 font-semibold text-jade"
            >
              <Icon name="store" size={12} /> {moment.restaurantName}
            </Link>
          ) : null}
          <span>{moment.comments.length} commentaire{moment.comments.length > 1 ? "s" : ""}</span>
        </div>
      </div>

      <div className="mt-2 flex items-center gap-3 border-t border-black/5 px-3 py-2 dark:border-white/10">
        <button
          type="button"
          onClick={() => onReact(moment)}
          className={`inline-flex items-center gap-1 text-[0.72rem] font-semibold ${
            moment.reacted ? "text-danger" : "text-muted"
          }`}
          aria-label="J'aime ce moment"
        >
          <Icon name="heart" size={16} fill={moment.reacted} /> {moment.reactions}
        </button>
        <span className="inline-flex items-center gap-1 text-[0.72rem] text-muted">
          <Icon name="users" size={15} /> {moment.comments.length}
        </span>
        <button
          type="button"
          onClick={() => setReportOpen((value) => !value)}
          className="ml-auto inline-flex items-center gap-1 text-[0.66rem] font-semibold text-muted"
          aria-label="Signaler ce contenu"
        >
          <Icon name="shield" size={13} /> {reported ? "Signale" : "Signaler"}
        </button>
      </div>

      {reportOpen ? (
        <div className="space-y-1.5 border-t border-black/5 bg-sand px-3 py-2 dark:border-white/10 dark:bg-night/50">
          <p className="text-[0.62rem] leading-relaxed text-muted">
            Les photos de personnes ne doivent etre publiees qu'avec leur accord. La moderation
            MIHINANA traite les signalements avant toute suppression.
          </p>
          <div className="flex gap-1.5">
            <input
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              placeholder="Raison du signalement"
              className="field-input !py-1.5 !text-[0.72rem]"
              aria-label="Raison du signalement"
            />
            <Button
              variant="danger"
              className="btn-sm"
              disabled={reporting || reason.trim().length < 3}
              onClick={() => void submitReport()}
            >
              {reporting ? "..." : "Envoyer"}
            </Button>
          </div>
        </div>
      ) : null}

      {moment.comments.length ? (
        <div className="space-y-2 border-t border-black/5 px-3 py-2 dark:border-white/10">
          {moment.comments.map((comment) => (
            <div key={comment.id} className="flex items-start gap-2">
              <Avatar name={comment.userName} src={comment.userAvatar} size={24} />
              <div className="min-w-0 flex-1 rounded-xl bg-black/[0.04] px-2.5 py-1.5 dark:bg-white/[0.06]">
                <p className="text-[0.7rem] font-semibold">
                  {comment.userName}{" "}
                  <span className="font-normal text-muted">· {timeAgo(comment.createdAt)}</span>
                </p>
                <p className="text-[0.72rem] leading-snug">{comment.text}</p>
              </div>
            </div>
          ))}
        </div>
      ) : null}

      {currentUserId ? (
        <div className="flex items-center gap-1.5 border-t border-black/5 px-3 py-2 dark:border-white/10">
          <input
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") void submitComment();
            }}
            placeholder="Commenter ce moment..."
            className="field-input !py-1.5 !text-[0.74rem]"
            aria-label="Commentaire"
          />
          <button
            type="button"
            onClick={() => void submitComment()}
            disabled={sending}
            className="icon-btn !h-8 !w-8"
            aria-label="Envoyer le commentaire"
          >
            <Icon name="arrow-right" size={14} />
          </button>
        </div>
      ) : (
        <div className="border-t border-black/5 px-3 py-2 text-[0.68rem] text-muted dark:border-white/10">
          <Link to="/connexion" className="font-semibold text-jade">
            Connectez-vous
          </Link>{" "}
          pour commenter ce moment.
        </div>
      )}

    </article>
  );
}

export function MomentComposer({
  open,
  onClose,
  onCreated,
  defaultRestaurantSlug = "",
  restaurants,
}: {
  open: boolean;
  onClose: () => void;
  onCreated: () => void;
  defaultRestaurantSlug?: string;
  restaurants: { slug: string; name: string }[];
}) {
  const [text, setText] = useState("");
  const [occasion, setOccasion] = useState<string>(OCCASIONS[1]);
  const [restaurantSlug, setRestaurantSlug] = useState(defaultRestaurantSlug);
  const [visitDate, setVisitDate] = useState("");
  const [rating, setRating] = useState(5);
  const [photos, setPhotos] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (open) setRestaurantSlug(defaultRestaurantSlug);
  }, [open, defaultRestaurantSlug]);

  return (
    <Sheet
      open={open}
      title="Raconter un moment"
      onClose={onClose}
      footer={
        <Button
          className="w-full"
          disabled={busy || (!text.trim() && photos.length === 0)}
          onClick={async () => {
            setBusy(true);
            try {
              await api.createMoment({
                text: text.trim(),
                occasion,
                restaurantSlug: restaurantSlug || undefined,
                visitDate: visitDate || undefined,
                rating,
                photos,
              });
              setText("");
              setPhotos([]);
              setVisitDate("");
              onCreated();
              onClose();
            } finally {
              setBusy(false);
            }
          }}
        >
          {busy ? "Publication..." : "Publier mon moment"}
        </Button>
      }
    >
      <Field label="Votre experience">
        <textarea
          value={text}
          onChange={(event) => setText(event.target.value)}
          rows={3}
          placeholder="Ce que vous avez vecu, aime, partage..."
          className="field-input resize-none"
        />
      </Field>
      <div className="grid grid-cols-2 gap-2">
        <Field label="Occasion">
          <select
            value={occasion}
            onChange={(event) => setOccasion(event.target.value)}
            className="field-input"
          >
            {OCCASIONS.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Date de visite">
          <input
            type="date"
            value={visitDate}
            onChange={(event) => setVisitDate(event.target.value)}
            className="field-input"
          />
        </Field>
      </div>
      <Field label="Restaurant">
        <select
          value={restaurantSlug}
          onChange={(event) => setRestaurantSlug(event.target.value)}
          className="field-input"
        >
          <option value="">Aucun restaurant</option>
          {restaurants.map((restaurant) => (
            <option key={restaurant.slug} value={restaurant.slug}>
              {restaurant.name}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Appreciation">
        <div className="flex gap-1">
          {[1, 2, 3, 4, 5].map((value) => (
            <button
              key={value}
              type="button"
              onClick={() => setRating(value)}
              aria-label={`${value} etoiles`}
              className="p-0.5"
            >
              <Icon
                name="star"
                size={22}
                fill={value <= rating}
                className={value <= rating ? "text-warning" : "text-muted/50"}
              />
            </button>
          ))}
        </div>
      </Field>
      <Field label="Photos (jusqu'a 6)">
        <PhotoPicker value={photos} onChange={setPhotos} multiple max={6} />
      </Field>
    </Sheet>
  );
}
