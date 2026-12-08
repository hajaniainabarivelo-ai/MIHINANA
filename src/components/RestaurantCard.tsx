import { Link } from "react-router-dom";
import type { Restaurant } from "@shared/types";
import { categoryIcon, categoryTone, distance, money, priceLevel } from "@/lib/format";
import { useApp } from "@/context/AppContext";
import { Badge, Icon, Stars } from "@/components/ui";

function useOpenLabel(restaurant: Restaurant) {
  return restaurant.isOpen ? "Ouvert" : "Ferme";
}

export function RestaurantTile({ restaurant }: { restaurant: Restaurant }) {
  return (
    <Link
      to={`/restaurant/${restaurant.slug}`}
      className="group relative block w-[13.5rem] shrink-0 overflow-hidden rounded-[1.3rem] bg-white text-left shadow-card ring-1 ring-black/5 transition active:scale-[0.99] dark:bg-surface-dark dark:ring-white/10"
    >
      <div className="relative h-28 overflow-hidden">
        <img
          src={restaurant.photos[0] ?? "/images/food-1.jpg"}
          alt={restaurant.name}
          loading="lazy"
          className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
        />
        <div className="absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-black/55 to-transparent" />
        <span className="absolute left-2 top-2 rounded-full bg-black/45 px-2 py-0.5 text-[0.62rem] font-semibold text-white backdrop-blur">
          {restaurant.isOpen ? "Ouvert" : "Ferme"}
        </span>
        {restaurant.promo ? (
          <span className="absolute right-2 top-2 rounded-full bg-saffron px-2 py-0.5 text-[0.6rem] font-bold text-ink">
            {restaurant.promo}
          </span>
        ) : null}
        <p className="absolute inset-x-2 bottom-2 truncate text-[0.86rem] font-bold text-white">
          {restaurant.name}
        </p>
      </div>
      <div className="space-y-1 px-3 py-2.5">
        <div className="flex items-center gap-1.5 text-[0.68rem] text-muted">
          <Stars value={restaurant.rating} size={11} />
          <span className="font-semibold text-body dark:text-slate-200">{restaurant.rating.toFixed(1)}</span>
          <span>({restaurant.reviewsCount})</span>
        </div>
        <p className="truncate text-[0.7rem] text-muted">
          {categoryIcon(restaurant.category)} {restaurant.cuisine}
        </p>
        <div className="flex items-center justify-between text-[0.68rem] text-muted">
          <span className="font-semibold text-body dark:text-slate-200">{money(restaurant.avgPrice)}</span>
          <span>{distance(restaurant.distanceKm)}</span>
        </div>
      </div>
    </Link>
  );
}

export function RestaurantRow({ restaurant }: { restaurant: Restaurant }) {
  const { isFavorite } = useApp();
  return (
    <Link
      to={`/restaurant/${restaurant.slug}`}
      className="flex gap-3 rounded-[1.3rem] bg-white p-2.5 text-left shadow-card ring-1 ring-black/5 transition active:scale-[0.995] dark:bg-surface-dark dark:ring-white/10"
    >
      <div className="relative h-[5.1rem] w-[5.1rem] shrink-0 overflow-hidden rounded-2xl">
        <img
          src={restaurant.photos[0] ?? "/images/food-1.jpg"}
          alt={restaurant.name}
          loading="lazy"
          className="h-full w-full object-cover"
        />
      </div>
      <div className="min-w-0 flex-1 py-0.5">
        <div className="flex items-start justify-between gap-2">
          <p className="truncate text-[0.9rem] font-bold">{restaurant.name}</p>
          {isFavorite(restaurant.id) ? (
            <Icon name="heart" size={14} className="mt-0.5 text-danger" fill />
          ) : null}
        </div>
        <p className="mt-0.5 flex items-center gap-1.5 text-[0.68rem] text-muted">
          <Stars value={restaurant.rating} size={10} />
          <span className="font-semibold text-body dark:text-slate-200">{restaurant.rating.toFixed(1)}</span>
          <span>({restaurant.reviewsCount})</span>
          <span>·</span>
          <span>{priceLevel(restaurant.priceLevel)}</span>
        </p>
        <p className="mt-0.5 truncate text-[0.7rem] text-muted">
          {categoryIcon(restaurant.category)} {restaurant.cuisine} · {restaurant.address.split(",")[0]}
        </p>
        {restaurant.ambiences.length ? (
          <p className="truncate text-[0.64rem] text-jade">
            {restaurant.ambiences.slice(0, 3).join(" · ")}
          </p>
        ) : null}
        <div className="mt-1 flex items-center gap-2 text-[0.68rem]">
          <span
            className={`inline-flex items-center gap-1 font-semibold ${
              restaurant.isOpen ? "text-success" : "text-danger"
            }`}
          >
            <span className={`h-1.5 w-1.5 rounded-full ${restaurant.isOpen ? "bg-success" : "bg-danger"}`} />
            {useOpenLabel(restaurant)}
          </span>
          <span className="text-muted">·</span>
          <span className="text-muted">{distance(restaurant.distanceKm)}</span>
          <span className="text-muted">·</span>
          <span className="text-muted">Fiche decouverte</span>
        </div>
      </div>
    </Link>
  );
}

export function RestaurantPreview({
  restaurant,
  onClose,
  onDetails,
  onOrder,
  spotCount = 0,
  sponsored = false,
  onSpots,
}: {
  restaurant: Restaurant;
  onClose: () => void;
  onDetails: () => void;
  onOrder: () => void;
  spotCount?: number;
  sponsored?: boolean;
  onSpots?: () => void;
}) {
  const second = restaurant.photos[1] ?? restaurant.photos[0] ?? "/images/food-2.jpg";
  const first = restaurant.photos[0] ?? "/images/food-1.jpg";
  return (
    <div className="animate-sheet-in rounded-[1.5rem] bg-white p-2.5 shadow-[0_20px_50px_-25px_rgba(17,24,32,0.75)] ring-1 ring-black/5 dark:bg-surface-dark dark:ring-white/10">
      <div className="flex gap-3">
        <div className="relative h-[5.9rem] w-[5.9rem] shrink-0">
          <div className="absolute inset-0 overflow-hidden rounded-2xl">
            <img src={first} alt={restaurant.name} className="h-full w-full object-cover" />
          </div>
          <div className="absolute -bottom-2 -right-2 h-11 w-11 overflow-hidden rounded-xl ring-2 ring-white dark:ring-surface-dark">
            <img src={second} alt={`${restaurant.name}, autre vue`} className="h-full w-full object-cover" />
          </div>
        </div>
        <div className="min-w-0 flex-1 py-0.5">
          <div className="flex items-start justify-between gap-2">
            <button type="button" onClick={onDetails} className="min-w-0 text-left">
              <p className="truncate text-[0.95rem] font-extrabold">{restaurant.name}</p>
              <p className="truncate text-[0.68rem] text-muted">
                {categoryIcon(restaurant.category)} {restaurant.cuisine}
              </p>
              <p className="line-clamp-1 text-[0.64rem] text-muted">{restaurant.description}</p>
            </button>
            <button
              type="button"
              className="icon-btn !h-7 !w-7 shrink-0"
              onClick={onClose}
              aria-label="Fermer la fiche"
            >
              <Icon name="x" size={14} />
            </button>
          </div>
          <div className="mt-1 flex items-center gap-1.5 text-[0.7rem]">
            <Stars value={restaurant.rating} size={11} />
            <span className="font-semibold">{restaurant.rating.toFixed(1)}</span>
            <span className="text-muted">({restaurant.reviewsCount})</span>
            <span className="text-muted">·</span>
            <span className="text-muted">{money(restaurant.avgPrice)}</span>
            {sponsored ? (
              <span className="rounded-full bg-saffron/20 px-1.5 py-0.5 text-[0.55rem] font-bold uppercase tracking-wide text-warning">
                Sponsorisé local
              </span>
            ) : null}
          </div>
          <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[0.68rem] text-muted">
            <span className="inline-flex items-center gap-1">
              <Icon name="pin" size={12} /> {distance(restaurant.distanceKm)}
            </span>
            <span className="inline-flex items-center gap-1">
              <Icon name="pin" size={12} /> {restaurant.address.split(",")[0]}
            </span>
            <Badge color={restaurant.isOpen ? "#21976B" : "#D94D4D"}>{useOpenLabel(restaurant)}</Badge>
          </div>
          {restaurant.ambiences.length ? (
            <div className="mt-1.5 flex flex-wrap gap-1">
              {restaurant.ambiences.slice(0, 3).map((ambience) => (
                <span
                  key={ambience}
                  className="rounded-full bg-jade/10 px-1.5 py-0.5 text-[0.58rem] font-semibold text-jade"
                >
                  {ambience}
                </span>
              ))}
            </div>
          ) : null}
          {spotCount > 0 && onSpots ? (
            <button
              type="button"
              onClick={onSpots}
              className="mt-1.5 inline-flex items-center gap-1 rounded-full bg-[#B07CC6]/10 px-2 py-1 text-[0.62rem] font-semibold text-[#8A5AA6]"
            >
              <Icon name="camera" size={12} /> {spotCount} spot{spotCount > 1 ? "s" : ""} photo
            </button>
          ) : null}
        </div>
      </div>
      <div className="mt-2.5 flex gap-2">
        <button type="button" className="btn btn-soft btn-sm flex-1" onClick={onDetails}>
          <Icon name="camera" size={14} /> Decouvrir
        </button>
        <button type="button" className="btn btn-primary btn-sm flex-1" onClick={onOrder}>
          <Icon name="list" size={14} /> Decouvrir le menu
        </button>
      </div>
    </div>
  );
}

export function RestaurantVisualCard({
  restaurant,
  compact = false,
}: {
  restaurant: Restaurant;
  compact?: boolean;
}) {
  return (
    <Link
      to={`/restaurant/${restaurant.slug}`}
      className="group block overflow-hidden rounded-[1.3rem] bg-white text-left shadow-card ring-1 ring-black/5 transition active:scale-[0.99] dark:bg-surface-dark dark:ring-white/10"
    >
      <div className={`relative overflow-hidden ${compact ? "h-32" : "h-40"}`}>
        <img
          src={restaurant.photos[0] ?? "/images/food-1.jpg"}
          alt={restaurant.name}
          loading="lazy"
          className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
        />
        <div className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-black/60 to-transparent" />
        <p className="absolute inset-x-2 bottom-2 truncate text-[0.9rem] font-bold text-white">
          {restaurant.name}
        </p>
        <span className="absolute left-2 top-2 rounded-full bg-black/45 px-2 py-0.5 text-[0.6rem] font-semibold text-white backdrop-blur">
          {restaurant.isOpen ? "Ouvert" : "Ferme"}
        </span>
        <span className="absolute right-2 top-2 rounded-full bg-saffron px-2 py-0.5 text-[0.6rem] font-bold text-ink">
          {categoryIcon(restaurant.category)}
        </span>
      </div>
      <div className="space-y-1 px-3 py-2.5">
        <div className="flex items-center gap-1.5 text-[0.68rem] text-muted">
          <Stars value={restaurant.rating} size={11} />
          <span className="font-semibold text-body dark:text-slate-200">
            {restaurant.rating.toFixed(1)}
          </span>
          <span>({restaurant.reviewsCount})</span>
          <span>·</span>
          <span>{priceLevel(restaurant.priceLevel)}</span>
          {restaurant.distanceKm !== undefined ? (
            <>
              <span>·</span>
              <span>{distance(restaurant.distanceKm)}</span>
            </>
          ) : null}
        </div>
        {restaurant.ambiences.length ? (
          <p className="truncate text-[0.66rem] text-muted">
            {restaurant.ambiences.slice(0, 3).join(" · ")}
          </p>
        ) : (
          <p className="truncate text-[0.66rem] text-muted">{restaurant.cuisine}</p>
        )}
      </div>
    </Link>
  );
}

export function RestaurantMini({
  restaurant,
  onClick,
}: {
  restaurant: Restaurant;
  onClick?: () => void;
}) {
  const content = (
    <>
      <div className="h-10 w-10 shrink-0 overflow-hidden rounded-xl">
        <img
          src={restaurant.photos[0] ?? "/images/food-1.jpg"}
          alt={restaurant.name}
          loading="lazy"
          className="h-full w-full object-cover"
        />
      </div>
      <div className="min-w-0 flex-1">
        <p className="truncate text-[0.8rem] font-semibold">{restaurant.name}</p>
        <p className="truncate text-[0.66rem] text-muted">
          {restaurant.rating.toFixed(1)} ★ · {money(restaurant.avgPrice)}
        </p>
      </div>
      <Icon name="right" size={15} className="text-muted" />
    </>
  );

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        className="flex w-full items-center gap-2.5 rounded-2xl bg-white p-2 text-left ring-1 ring-black/5 dark:bg-surface-dark dark:ring-white/10"
      >
        {content}
      </button>
    );
  }

  return (
    <Link
      to={`/restaurant/${restaurant.slug}`}
      className="flex items-center gap-2.5 rounded-2xl bg-white p-2 ring-1 ring-black/5 dark:bg-surface-dark dark:ring-white/10"
    >
      {content}
    </Link>
  );
}
