import { useEffect } from "react";
import { Link } from "react-router-dom";
import type { AdCampaign } from "@shared/types";
import { api } from "@/lib/api";
import { useAsync } from "@/lib/hooks";
import { Icon } from "@/components/ui";

const seen = new Set<number>();

function claimImpression(campaign: AdCampaign): boolean {
  if (seen.has(campaign.id)) return false;
  const day = new Date().toISOString().slice(0, 10);
  const key = `mihinana_ad_${campaign.id}_${day}`;
  const count = Number(localStorage.getItem(key) ?? 0);
  if (count >= Math.max(1, campaign.dailyCap)) return false;
  localStorage.setItem(key, String(count + 1));
  seen.add(campaign.id);
  return true;
}

export function useAdImpression(campaign: AdCampaign | null | undefined) {
  useEffect(() => {
    if (!campaign || !claimImpression(campaign)) return;
    void api.trackAd(campaign.id, "impression").catch(() => undefined);
  }, [campaign?.id]);
}

export function usePlacementAds(
  placement: "home" | "map" | "community" | "discover",
  options: { lat?: number; lng?: number; radiusKm?: number; limit?: number; enabled?: boolean } = {},
) {
  const state = useAsync(
    () =>
      options.enabled === false
        ? Promise.resolve({ campaigns: [], pricing: { cpm: 0, cpc: 0 } })
        : api.ads({
            placement,
            lat: options.lat,
            lng: options.lng,
            radiusKm: options.radiusKm,
            limit: options.limit ?? 2,
          }),
    [placement, options.lat, options.lng, options.radiusKm, options.limit, options.enabled],
  );
  const campaigns = state.data?.campaigns ?? [];
  useAdImpression(campaigns[0]);
  return { campaigns, campaign: campaigns[0] ?? null, state };
}

export function SponsoredBanner({
  campaign,
  compact = false,
}: {
  campaign: AdCampaign;
  compact?: boolean;
}) {
  return (
    <Link
      to={`/restaurant/${campaign.restaurantSlug}`}
      onClick={() => void api.trackAd(campaign.id, "click").catch(() => undefined)}
      className={`group block overflow-hidden rounded-[1.2rem] bg-ink text-white shadow-card ring-1 ring-black/10 ${
        compact ? "h-[4.6rem]" : "h-32"
      }`}
    >
      <div className="relative h-full w-full">
        {campaign.photo ? (
          <img
            src={campaign.photo}
            alt={campaign.name}
            loading="lazy"
            className="h-full w-full object-cover opacity-80 transition duration-500 group-hover:scale-105"
          />
        ) : null}
        <div className="absolute inset-0 bg-gradient-to-r from-ink via-ink/70 to-transparent" />
        <div className="absolute inset-0 flex flex-col justify-center px-3">
          <div className="flex items-center gap-1.5">
            <span className="rounded-full bg-saffron px-1.5 py-0.5 text-[0.52rem] font-bold uppercase tracking-wide text-ink">
              Sponsorisé
            </span>
            <span className="truncate text-[0.55rem] text-white/70">
              {campaign.advertiserName}
            </span>
          </div>
          <p className={`mt-1 font-extrabold leading-tight ${compact ? "text-[0.78rem]" : "text-base"}`}>
            {campaign.name}
          </p>
          {!compact ? (
            <p className="line-clamp-1 text-[0.64rem] text-white/75">{campaign.description}</p>
          ) : null}
          <span className="mt-1 inline-flex items-center gap-1 text-[0.62rem] font-semibold text-saffron">
            {campaign.cta} <Icon name="right" size={11} />
          </span>
        </div>
      </div>
    </Link>
  );
}

export function SponsoredPost({ campaign }: { campaign: AdCampaign }) {
  useAdImpression(campaign);
  return (
    <article className="overflow-hidden rounded-[1.3rem] bg-white ring-1 ring-black/5 dark:bg-surface-dark dark:ring-white/10">
      <div className="flex items-center gap-2 px-3 pt-3">
        <span className="grid h-8 w-8 place-items-center rounded-full bg-saffron/25 text-[0.62rem] font-bold text-ink dark:text-white">
          {campaign.advertiserName.slice(0, 2).toUpperCase()}
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-[0.78rem] font-semibold">{campaign.advertiserName}</p>
          <p className="text-[0.6rem] text-muted">Sponsorisé · {campaign.name}</p>
        </div>
        <span className="rounded-full bg-saffron px-2 py-0.5 text-[0.52rem] font-bold uppercase tracking-wide text-ink">
          Sponsorisé
        </span>
      </div>
      <p className="px-3 pt-2 text-[0.76rem] leading-relaxed text-body/90 dark:text-slate-200/90">
        {campaign.description}
      </p>
      {campaign.photo ? (
        <Link
          to={`/restaurant/${campaign.restaurantSlug}`}
          onClick={() => void api.trackAd(campaign.id, "click").catch(() => undefined)}
          className="mt-2 block h-40 w-full overflow-hidden"
        >
          <img
            src={campaign.photo}
            alt={campaign.name}
            loading="lazy"
            className="h-full w-full object-cover"
          />
        </Link>
      ) : null}
      <div className="flex items-center justify-between gap-2 px-3 py-2">
        <span className="text-[0.6rem] text-muted">Annonce clairement identifiée</span>
        <Link
          to={`/restaurant/${campaign.restaurantSlug}`}
          onClick={() => void api.trackAd(campaign.id, "click").catch(() => undefined)}
          className="text-[0.7rem] font-semibold text-jade"
        >
          {campaign.cta}
        </Link>
      </div>
    </article>
  );
}
