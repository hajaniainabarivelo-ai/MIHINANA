import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import type { Address } from "@shared/types";
import { PAYMENT_LABEL } from "@shared/types";
import { useApp } from "@/context/AppContext";
import { api } from "@/lib/api";
import { useAsync } from "@/lib/hooks";
import { money } from "@/lib/format";
import {
  Avatar,
  Badge,
  Button,
  EmptyState,
  Field,
  Icon,
  PageHeader,
  Sheet,
  Skeleton,
} from "@/components/ui";

export default function Profile() {
  const {
    me,
    ready,
    logout,
    updateUser,
    theme,
    setTheme,
    lang,
    setLang,
    toast,
  } = useApp();
  const navigate = useNavigate();
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [city, setCity] = useState("");
  const [saving, setSaving] = useState(false);
  const [addresses, setAddresses] = useState<Address[]>([]);
  const [addressOpen, setAddressOpen] = useState(false);
  const [label, setLabel] = useState("");
  const [line, setLine] = useState("");

  const favorites = useAsync(
    () => (me ? api.restaurants({}) : Promise.resolve({ restaurants: [] })),
    [me?.favorites.join(",")],
  );
  const orders = useAsync(
    () => (me ? api.orders("mine") : Promise.resolve({ orders: [] })),
    [me?.user.id],
  );
  const contributions = useAsync(
    () => (me ? api.contributions(me.user.id) : Promise.resolve(null)),
    [me?.user.id],
  );

  useEffect(() => {
    if (!me) return;
    setName(me.user.name);
    setPhone(me.user.phone ?? "");
    setCity(me.user.city ?? "Antananarivo");
    api
      .addresses()
      .then((data) => setAddresses(data.addresses))
      .catch(() => setAddresses([]));
  }, [me]);

  if (!ready) {
    return (
      <div className="screen">
        <div className="screen-pad space-y-2 pt-6">
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-16 w-full" />
        </div>
      </div>
    );
  }

  if (!me) {
    return (
      <div className="screen">
        <PageHeader title="Profil" subtitle="Votre compte MIHINANA" />
        <div className="screen-pad">
          <div className="card space-y-2">
            <div className="flex items-center gap-3">
              <span className="grid h-12 w-12 place-items-center rounded-full bg-ink text-saffron">
                <Icon name="user" size={22} />
              </span>
              <div>
                <p className="text-[0.95rem] font-extrabold">Bienvenue sur MIHINANA</p>
                <p className="text-[0.7rem] text-muted">
                  Connectez-vous pour commander, noter et partager.
                </p>
              </div>
            </div>
            <Link to="/connexion" className="btn btn-primary w-full">
              Se connecter ou creer un compte
            </Link>
            <div className="rounded-2xl bg-jade/10 p-2.5 text-[0.68rem] leading-relaxed text-jade">
              Compte de demonstration : client@mihinana.mg / demo1234 — restaurant : resto@mihinana.mg
              / demo1234 — administrateur : admin@mihinana.mg / demo1234 — livreur :
              livreur@mihinana.mg / demo1234.
            </div>
          </div>
        </div>
      </div>
    );
  }

  const favoriteRestaurants = (favorites.data?.restaurants ?? []).filter((restaurant) =>
    me.favorites.includes(restaurant.id),
  );
  const profile = contributions.data?.profile;
  const activeOrders = (orders.data?.orders ?? []).filter(
    (order) => order.status !== "livree" && order.status !== "annulee",
  );

  const save = async () => {
    setSaving(true);
    try {
      await updateUser({ name: name.trim() || me.user.name, phone, city });
      toast("Profil mis a jour.", "success");
      setEditing(false);
    } catch (error) {
      toast(error instanceof Error ? error.message : "Mise a jour impossible.", "error");
    } finally {
      setSaving(false);
    }
  };

  const addAddress = async () => {
    if (!label.trim() || !line.trim()) return;
    try {
      await api.createAddress({ label: label.trim(), line: line.trim(), lat: -18.905, lng: 47.5215 });
      const data = await api.addresses();
      setAddresses(data.addresses);
      setLabel("");
      setLine("");
      setAddressOpen(false);
      toast("Adresse ajoutee.", "success");
    } catch (error) {
      toast(error instanceof Error ? error.message : "Adresse non enregistree.", "error");
    }
  };

  return (
    <div className="screen">
      <PageHeader
        title="Profil"
        subtitle="Vos informations, favoris et reglages"
        right={
          <button
            type="button"
            className="icon-btn"
            aria-label="Modifier le profil"
            onClick={() => setEditing((value) => !value)}
          >
            <Icon name={editing ? "x" : "edit"} size={16} />
          </button>
        }
      />

      <div className="screen-pad space-y-3">
        <div className="rounded-[1.5rem] bg-ink p-4 text-white">
          <div className="flex items-center gap-3">
            <Avatar name={me.user.name} src={me.user.avatar} size={52} />
            <div className="min-w-0 flex-1">
              <p className="truncate text-[1.05rem] font-extrabold">{me.user.name}</p>
              <p className="truncate text-[0.7rem] text-white/60">{me.user.email}</p>
              <span className="mt-1 inline-block rounded-full bg-saffron px-2 py-0.5 text-[0.6rem] font-bold text-ink">
                {me.user.role}
              </span>
            </div>
          </div>
          <div className="mt-3 grid grid-cols-3 gap-2 text-center">
            <div className="rounded-xl bg-white/5 py-2">
              <p className="text-[0.95rem] font-extrabold">{me.favorites.length}</p>
              <p className="text-[0.6rem] text-white/60">Favoris</p>
            </div>
            <div className="rounded-xl bg-white/5 py-2">
              <p className="text-[0.95rem] font-extrabold">{activeOrders.length}</p>
              <p className="text-[0.6rem] text-white/60">En cours</p>
            </div>
            <div className="rounded-xl bg-white/5 py-2">
              <p className="text-[0.95rem] font-extrabold">{orders.data?.orders.length ?? 0}</p>
              <p className="text-[0.6rem] text-white/60">Commandes</p>
            </div>
          </div>
        </div>

        {me.user.role === "restaurateur" || me.user.role === "admin" ? (
          <div className="grid grid-cols-2 gap-2">
            {me.user.role === "restaurateur" ? (
              <Link to="/console" className="btn btn-dark btn-sm">
                <Icon name="store" size={14} /> Espace restaurateur
              </Link>
            ) : null}
            {me.user.role === "admin" ? (
              <Link to="/admin" className="btn btn-dark btn-sm">
                <Icon name="shield" size={14} /> Administration
              </Link>
            ) : null}
          </div>
        ) : null}

        {me.user.role === "livreur" ? (
          <Link to="/livreur" className="btn btn-dark btn-sm w-full">
            <Icon name="bike" size={14} /> Espace livreur
          </Link>
        ) : null}

        <div className="card space-y-2">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="text-[0.82rem] font-bold">Ma contribution</p>
              <p className="text-[0.62rem] text-muted">
                Photos, avis et moments partages avec la communaute
              </p>
            </div>
            {profile ? (
              <span className="rounded-full bg-saffron/25 px-2 py-0.5 text-[0.66rem] font-bold text-warning">
                {profile.score} pts
              </span>
            ) : null}
          </div>

          {contributions.loading ? (
            <Skeleton className="h-16 w-full" />
          ) : profile ? (
            <>
              <div className="grid grid-cols-4 gap-1.5 text-center">
                {[
                  { label: "Photos", value: profile.photos },
                  { label: "Avis", value: profile.reviews },
                  { label: "Moments", value: profile.moments },
                  { label: "Abonnes", value: profile.followers },
                ].map((metric) => (
                  <div
                    key={metric.label}
                    className="rounded-xl bg-sand py-2 dark:bg-night/50"
                  >
                    <p className="text-[0.95rem] font-extrabold">{metric.value}</p>
                    <p className="text-[0.58rem] text-muted">{metric.label}</p>
                  </div>
                ))}
              </div>

              <div className="flex flex-wrap gap-1">
                {profile.badges.length ? (
                  profile.badges.map((badge) => (
                    <span
                      key={badge}
                      className="inline-flex items-center gap-1 rounded-full bg-jade/10 px-2 py-0.5 text-[0.64rem] font-semibold text-jade"
                    >
                      <Icon name="sparkles" size={11} /> {badge}
                    </span>
                  ))
                ) : (
                  <p className="text-[0.66rem] text-muted">
                    Publiez une photo ou un avis pour obtenir votre premier badge.
                  </p>
                )}
              </div>

              {profile.recentPhotos.length ? (
                <div>
                  <div className="mb-1 flex items-center justify-between gap-2">
                    <span className="text-[0.7rem] font-semibold">Mes dernieres photos</span>
                    <Link to="/decouvrir" className="text-[0.66rem] font-semibold text-jade">
                      Decouvrir
                    </Link>
                  </div>
                  <div className="flex gap-1.5 overflow-x-auto pb-1 hide-scrollbar">
                    {profile.recentPhotos.map((photo) => (
                      <Link
                        key={photo.id}
                        to={`/restaurant/${photo.restaurantId}`}
                        className="h-16 w-20 shrink-0 overflow-hidden rounded-xl"
                      >
                        <img
                          src={photo.url}
                          alt={photo.caption ?? "Photo publiee"}
                          loading="lazy"
                          className="h-full w-full object-cover"
                        />
                      </Link>
                    ))}
                  </div>
                </div>
              ) : null}
            </>
          ) : (
            <p className="text-[0.68rem] text-muted">
              Vos contributions apparaitront ici des votre premiere photo ou publication.
            </p>
          )}
        </div>

        {editing ? (
          <div className="card space-y-2">
            <p className="text-[0.82rem] font-bold">Modifier mes informations</p>
            <Field label="Nom complet">
              <input value={name} onChange={(event) => setName(event.target.value)} className="field-input" />
            </Field>
            <Field label="Telephone">
              <input
                value={phone}
                onChange={(event) => setPhone(event.target.value)}
                placeholder="+261 34 00 000 00"
                className="field-input"
              />
            </Field>
            <Field label="Ville">
              <input value={city} onChange={(event) => setCity(event.target.value)} className="field-input" />
            </Field>
            <div className="flex gap-2">
              <Button variant="soft" className="flex-1" onClick={() => setEditing(false)}>
                Annuler
              </Button>
              <Button className="flex-1" onClick={() => void save()} disabled={saving}>
                {saving ? "Enregistrement..." : "Enregistrer"}
              </Button>
            </div>
          </div>
        ) : null}

        <div className="card">
          <div className="flex items-center justify-between">
            <p className="text-[0.82rem] font-bold">Mes adresses</p>
            <button
              type="button"
              className="text-[0.72rem] font-semibold text-jade"
              onClick={() => setAddressOpen(true)}
            >
              Ajouter
            </button>
          </div>
          <div className="mt-2 space-y-1.5">
            {addresses.length ? (
              addresses.map((address) => (
                <div
                  key={address.id}
                  className="flex items-center gap-2 rounded-xl bg-white px-2.5 py-2 text-[0.74rem] ring-1 ring-black/5 dark:bg-surface-dark dark:ring-white/10"
                >
                  <Icon name="pin" size={14} className="text-jade" />
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold">{address.label}</p>
                    <p className="truncate text-[0.66rem] text-muted">{address.line}</p>
                  </div>
                  <button
                    type="button"
                    className="text-muted"
                    aria-label="Supprimer l'adresse"
                    onClick={async () => {
                      await api.deleteAddress(address.id).catch(() => undefined);
                      setAddresses((current) => current.filter((item) => item.id !== address.id));
                    }}
                  >
                    <Icon name="trash" size={14} />
                  </button>
                </div>
              ))
            ) : (
              <p className="text-[0.72rem] text-muted">Aucune adresse enregistree pour le moment.</p>
            )}
          </div>
        </div>

        <div className="card">
          <div className="flex items-center justify-between">
            <p className="text-[0.82rem] font-bold">Mes favoris</p>
            <Link to="/explorer" className="text-[0.72rem] font-semibold text-jade">
              Explorer
            </Link>
          </div>
          <div className="mt-2 space-y-1.5">
            {favorites.loading ? (
              <Skeleton className="h-14 w-full" />
            ) : favoriteRestaurants.length ? (
              favoriteRestaurants.map((restaurant) => (
                <Link
                  key={restaurant.id}
                  to={`/restaurant/${restaurant.slug}`}
                  className="flex items-center gap-2 rounded-xl bg-white p-2 ring-1 ring-black/5 dark:bg-surface-dark dark:ring-white/10"
                >
                  <div className="h-10 w-10 overflow-hidden rounded-lg">
                    <img
                      src={restaurant.photos[0] ?? "/images/food-1.jpg"}
                      alt={restaurant.name}
                      className="h-full w-full object-cover"
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[0.76rem] font-semibold">{restaurant.name}</p>
                    <p className="text-[0.64rem] text-muted">
                      {restaurant.rating.toFixed(1)} ★ · {money(restaurant.avgPrice)}
                    </p>
                  </div>
                  <Icon name="right" size={14} className="text-muted" />
                </Link>
              ))
            ) : (
              <p className="text-[0.72rem] text-muted">
                Ajoutez un restaurant en favori depuis sa fiche pour le retrouver ici.
              </p>
            )}
          </div>
        </div>

        <div className="card space-y-2">
          <p className="text-[0.82rem] font-bold">Moyens de paiement</p>
          <div className="flex items-center justify-between rounded-xl bg-white px-2.5 py-2 text-[0.74rem] ring-1 ring-black/5 dark:bg-surface-dark dark:ring-white/10">
            <span className="flex items-center gap-2">
              <Icon name="wallet" size={15} className="text-success" />
              {PAYMENT_LABEL.livraison}
            </span>
            <Badge color="#21976B">Actif</Badge>
          </div>
          {(["mvola", "orange_money", "airtel_money"] as const).map((method) => (
            <div
              key={method}
              className="flex items-center justify-between rounded-xl bg-white px-2.5 py-2 text-[0.74rem] ring-1 ring-black/5 dark:bg-surface-dark dark:ring-white/10"
            >
              <span className="flex items-center gap-2">
                <Icon name="wallet" size={15} className="text-muted" />
                {PAYMENT_LABEL[method]}
              </span>
              <Badge color="#E8A23A">A connecter</Badge>
            </div>
          ))}
          <p className="text-[0.64rem] leading-relaxed text-muted">
            Le paiement mobile est selectionnable au moment de la commande, mais la confirmation
            automatique depend des API marchandes MVola, Orange Money et Airtel Money.
          </p>
        </div>

        <div className="card space-y-2">
          <p className="text-[0.82rem] font-bold">{lang === "mg" ? "Fikirana" : "Reglages"}</p>
          <div>
            <span className="field-label">Langue</span>
            <div className="flex gap-1.5">
              {[
                { key: "fr", label: "Francais" },
                { key: "mg", label: "Malagasy" },
              ].map((option) => (
                <button
                  key={option.key}
                  type="button"
                  className={`chip ${lang === option.key ? "chip-active" : ""}`}
                  onClick={() => setLang(option.key as "fr" | "mg")}
                >
                  {option.label}
                </button>
              ))}
            </div>
          </div>
          <div>
            <span className="field-label">Theme</span>
            <div className="flex gap-1.5">
              {[
                { key: "light", label: "Clair" },
                { key: "dark", label: "Sombre" },
              ].map((option) => (
                <button
                  key={option.key}
                  type="button"
                  className={`chip ${theme === option.key ? "chip-active" : ""}`}
                  onClick={() => setTheme(option.key as "light" | "dark")}
                >
                  {option.label}
                </button>
              ))}
            </div>
          </div>
          <div className="flex items-start gap-2 rounded-xl bg-black/[0.04] p-2.5 text-[0.68rem] text-muted dark:bg-white/[0.06]">
            <Icon name="shield" size={15} className="mt-0.5 text-jade" />
            <span>
              Votre session est protegee par un cookie HttpOnly. Deconnectez-vous pour fermer la
              session sur cet appareil.
            </span>
          </div>
          <Button variant="danger" className="w-full" onClick={() => void logout()}>
            <Icon name="logout" size={15} /> Se deconnecter
          </Button>
        </div>

        <p className="pb-2 text-center text-[0.62rem] leading-relaxed text-muted">
          MIHINANA · application de demonstration pour Antananarivo, Madagascar.
        </p>
      </div>

      <Sheet
        open={addressOpen}
        title="Nouvelle adresse"
        onClose={() => setAddressOpen(false)}
        footer={
          <Button className="w-full" onClick={() => void addAddress()}>
            Enregistrer l'adresse
          </Button>
        }
      >
        <Field label="Libelle">
          <input
            value={label}
            onChange={(event) => setLabel(event.target.value)}
            placeholder="Maison, Bureau..."
            className="field-input"
          />
        </Field>
        <Field label="Adresse complete" hint="Quartier, rue, repere.">
          <input
            value={line}
            onChange={(event) => setLine(event.target.value)}
            placeholder="Lot II B 45, Ambohipo"
            className="field-input"
          />
        </Field>
      </Sheet>
    </div>
  );
}
