import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import type { MenuItem, Order, OrderStatus } from "@shared/types";
import { CATEGORIES, GALLERY_SECTIONS, ORDER_STATUS_LABEL } from "@shared/types";
import { useApp } from "@/context/AppContext";
import { api, type OrdersConsole } from "@/lib/api";
import { useAsync } from "@/lib/hooks";
import { money, dateTime, STATUS_TONE } from "@/lib/format";
import {
  Badge,
  Button,
  EmptyState,
  Field,
  Icon,
  PageHeader,
  Sheet,
  Skeleton,
  StatCard,
} from "@/components/ui";
import { GalleryUploadSheet, PhotoPicker } from "@/components/Gallery";

const PHOTOS = [
  "/images/food-1.jpg",
  "/images/food-2.jpg",
  "/images/food-3.jpg",
  "/images/food-4.jpg",
  "/images/food-5.jpg",
  "/images/food-6.jpg",
];

const DAY_LABELS = ["Dim", "Lun", "Mar", "Mer", "Jeu", "Ven", "Sam"];

type Tab = "commandes" | "carte" | "galerie" | "promos" | "reservations" | "publicites" | "etablissement";

export default function Console() {
  const { me, ready, toast } = useApp();
  const navigate = useNavigate();
  const allowed = me?.user.role === "restaurateur" || me?.user.role === "admin";
  const state = useAsync<OrdersConsole | null>(
    () => (allowed ? api.console() : Promise.resolve(null)),
    [me?.user.id, me?.user.role],
  );
  const [tab, setTab] = useState<Tab>("commandes");

  const [name, setName] = useState("");
  const [category, setCategory] = useState<string>("Cuisine malgache");
  const [address, setAddress] = useState("");
  const [description, setDescription] = useState("");
  const [phone, setPhone] = useState("");
  const [avgPrice, setAvgPrice] = useState("12000");
  const [deliveryFee, setDeliveryFee] = useState("2500");
  const [creating, setCreating] = useState(false);

  const [categoryName, setCategoryName] = useState("");
  const [itemOpen, setItemOpen] = useState(false);
  const [itemCategory, setItemCategory] = useState<number | null>(null);
  const [itemName, setItemName] = useState("");
  const [itemDescription, setItemDescription] = useState("");
  const [itemPrice, setItemPrice] = useState("10000");
  const [itemPrep, setItemPrep] = useState("15");
  const [itemPhoto, setItemPhoto] = useState(PHOTOS[0]);
  const [itemAvailable, setItemAvailable] = useState(true);
  const [savingItem, setSavingItem] = useState(false);

  const [promoOpen, setPromoOpen] = useState(false);
  const [promoCode, setPromoCode] = useState("");
  const [promoPercent, setPromoPercent] = useState("10");
  const [promoLabel, setPromoLabel] = useState("");

  const [editDescription, setEditDescription] = useState("");
  const [editPhone, setEditPhone] = useState("");
  const [editAddress, setEditAddress] = useState("");
  const [editDeliveryFee, setEditDeliveryFee] = useState("2000");
  const [editAvgPrice, setEditAvgPrice] = useState("12000");
  const [editOpenTime, setEditOpenTime] = useState("10:00");
  const [editCloseTime, setEditCloseTime] = useState("22:00");
  const [editDays, setEditDays] = useState<number[]>([0, 1, 2, 3, 4, 5, 6]);
  const [savingRestaurant, setSavingRestaurant] = useState(false);
  const [pendingOrder, setPendingOrder] = useState<string | null>(null);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [spotOpen, setSpotOpen] = useState(false);
  const [spotName, setSpotName] = useState("");
  const [spotDescription, setSpotDescription] = useState("");
  const [spotPhoto, setSpotPhoto] = useState<string[]>([]);
  const [spotBusy, setSpotBusy] = useState(false);

  const consoleData = state.data;

  useEffect(() => {
    if (state.data?.restaurant) {
      const restaurant = state.data.restaurant;
      setEditDescription(restaurant.description);
      setEditPhone(restaurant.phone ?? "");
      setEditAddress(restaurant.address);
      setEditDeliveryFee(String(restaurant.deliveryFee));
      setEditAvgPrice(String(restaurant.avgPrice));
      setEditOpenTime(restaurant.hours.open);
      setEditCloseTime(restaurant.hours.close);
      setEditDays(restaurant.hours.days);
      setItemCategory((current) => current ?? state.data?.menu[0]?.id ?? null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.data?.restaurant?.id]);

  if (!ready) {
    return (
      <div className="screen">
        <PageHeader title="Espace restaurateur" />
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
        <PageHeader title="Espace restaurateur" onBack={() => navigate(-1)} />
        <EmptyState
          icon="store"
          title="Connectez-vous en tant que restaurateur"
          description="Gerez votre fiche, vos menus, vos promotions et vos commandes depuis cet espace."
          action={<Link to="/connexion" className="btn btn-primary">Se connecter</Link>}
        />
      </div>
    );
  }

  if (!allowed) {
    return (
      <div className="screen">
        <PageHeader title="Espace restaurateur" onBack={() => navigate(-1)} />
        <EmptyState
          icon="shield"
          title="Acces reserve aux restaurateurs"
          description="Ce compte est un compte client. Utilisez resto@mihinana.mg / demo1234 pour decouvrir l'espace restaurateur."
          action={<Link to="/" className="btn btn-soft">Retour a la carte</Link>}
        />
      </div>
    );
  }

  if (state.loading) {
    return (
      <div className="screen">
        <PageHeader title="Espace restaurateur" />
        <div className="screen-pad space-y-2 pt-4">
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-40 w-full" />
        </div>
      </div>
    );
  }

  if (state.error) {
    return (
      <div className="screen">
        <PageHeader title="Espace restaurateur" />
        <EmptyState
          title="Chargement impossible"
          description={state.error}
          action={<Button onClick={state.reload}>Reessayer</Button>}
        />
      </div>
    );
  }

  const restaurant = consoleData?.restaurant ?? null;

  const createRestaurant = async () => {
    if (!name.trim()) {
      toast("Le nom de l'etablissement est requis.", "error");
      return;
    }
    setCreating(true);
    try {
      await api.createRestaurant({
        name: name.trim(),
        category,
        cuisine: category,
        address: address.trim() || "Antananarivo",
        description: description.trim(),
        phone: phone.trim(),
        avgPrice: Number(avgPrice) || 10000,
        deliveryFee: Number(deliveryFee) || 2000,
        lat: -18.905,
        lng: 47.5215,
      });
      toast("Etablissement cree. Il sera verifie par l'administration.", "success");
      state.reload();
    } catch (error) {
      toast(error instanceof Error ? error.message : "Creation impossible.", "error");
    } finally {
      setCreating(false);
    }
  };

  const addCategory = async () => {
    if (!restaurant || !categoryName.trim()) return;
    try {
      await api.createMenuCategory(restaurant.slug, categoryName.trim());
      setCategoryName("");
      state.reload();
      toast("Categorie ajoutee.", "success");
    } catch (error) {
      toast(error instanceof Error ? error.message : "Ajout impossible.", "error");
    }
  };

  const addItem = async () => {
    if (!restaurant || !itemCategory) {
      toast("Choisissez une categorie de menu.", "error");
      return;
    }
    if (!itemName.trim() || Number(itemPrice) <= 0) {
      toast("Nom et prix du plat requis.", "error");
      return;
    }
    setSavingItem(true);
    try {
      await api.createMenuItem(restaurant.slug, {
        categoryId: itemCategory,
        name: itemName.trim(),
        description: itemDescription.trim(),
        price: Number(itemPrice),
        available: itemAvailable,
        prepMin: Number(itemPrep) || 15,
        options: [],
      });
      setItemName("");
      setItemDescription("");
      setItemOpen(false);
      state.reload();
      toast("Plat ajoute au menu.", "success");
    } catch (error) {
      toast(error instanceof Error ? error.message : "Ajout impossible.", "error");
    } finally {
      setSavingItem(false);
    }
  };

  const toggleItem = async (item: MenuItem) => {
    try {
      await api.updateMenuItem(item.id, { available: !item.available });
      state.reload();
    } catch (error) {
      toast(error instanceof Error ? error.message : "Mise a jour impossible.", "error");
    }
  };

  const deleteItem = async (item: MenuItem) => {
    if (!window.confirm(`Supprimer "${item.name}" du menu ?`)) return;
    try {
      await api.deleteMenuItem(item.id);
      state.reload();
      toast("Plat supprime.", "success");
    } catch (error) {
      toast(error instanceof Error ? error.message : "Suppression impossible.", "error");
    }
  };

  const changeOrder = async (order: Order, status: OrderStatus) => {
    setPendingOrder(order.code);
    try {
      await api.updateOrderStatus(order.id, status);
      state.reload();
      toast(`${order.code} · ${ORDER_STATUS_LABEL[status].toLowerCase()}`, "success");
    } catch (error) {
      toast(error instanceof Error ? error.message : "Mise a jour impossible.", "error");
    } finally {
      setPendingOrder(null);
    }
  };

  const createPromotion = async () => {
    if (promoCode.trim().length < 3) {
      toast("Le code doit contenir au moins 3 caracteres.", "error");
      return;
    }
    try {
      await api.createPromotion({
        code: promoCode.trim().toUpperCase(),
        percent: Number(promoPercent) || 10,
        label: promoLabel.trim() || `${promoPercent}% de reduction`,
      });
      setPromoCode("");
      setPromoLabel("");
      setPromoOpen(false);
      state.reload();
      toast("Promotion creee.", "success");
    } catch (error) {
      toast(error instanceof Error ? error.message : "Creation impossible.", "error");
    }
  };

  const saveRestaurant = async () => {
    if (!restaurant) return;
    setSavingRestaurant(true);
    try {
      await api.updateRestaurant(restaurant.slug, {
        description: editDescription,
        phone: editPhone,
        address: editAddress,
        deliveryFee: Number(editDeliveryFee) || restaurant.deliveryFee,
        avgPrice: Number(editAvgPrice) || restaurant.avgPrice,
        hours: { days: editDays, open: editOpenTime, close: editCloseTime },
      });
      state.reload();
      toast("Etablissement mis a jour.", "success");
    } catch (error) {
      toast(error instanceof Error ? error.message : "Mise a jour impossible.", "error");
    } finally {
      setSavingRestaurant(false);
    }
  };

  if (!restaurant) {
    return (
      <div className="screen">
        <PageHeader title="Espace restaurateur" subtitle="Creer mon etablissement" onBack={() => navigate(-1)} />
        <div className="screen-pad space-y-2.5 pt-2">
          <div className="card space-y-2">
            <Field label="Nom de l'etablissement">
              <input value={name} onChange={(event) => setName(event.target.value)} placeholder="Ex : Chez Vero" className="field-input" />
            </Field>
            <Field label="Categorie">
              <select value={category} onChange={(event) => setCategory(event.target.value)} className="field-input">
                {CATEGORIES.map((option) => (
                  <option key={option} value={option}>
                    {option}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Adresse">
              <input
                value={address}
                onChange={(event) => setAddress(event.target.value)}
                placeholder="Quartier, rue, repere"
                className="field-input"
              />
            </Field>
            <Field label="Telephone">
              <input
                value={phone}
                onChange={(event) => setPhone(event.target.value)}
                placeholder="+261 ..."
                className="field-input"
              />
            </Field>
            <Field label="Description">
              <textarea
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                rows={3}
                placeholder="Cuisine, specialites, ambiance..."
                className="field-input resize-none"
              />
            </Field>
            <div className="grid grid-cols-2 gap-2">
              <Field label="Prix moyen (Ar)">
                <input value={avgPrice} onChange={(event) => setAvgPrice(event.target.value)} inputMode="numeric" className="field-input" />
              </Field>
              <Field label="Livraison (Ar)">
                <input
                  value={deliveryFee}
                  onChange={(event) => setDeliveryFee(event.target.value)}
                  inputMode="numeric"
                  className="field-input"
                />
              </Field>
            </div>
            <Button className="w-full" onClick={() => void createRestaurant()} disabled={creating}>
              {creating ? "Creation..." : "Creer mon etablissement"}
            </Button>
          </div>
          <p className="text-center text-[0.66rem] leading-relaxed text-muted">
            Votre etablissement sera cree avec le statut « a verifier ». L'administration validera la
            fiche avant publication.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="screen">
      <PageHeader
        title={restaurant.name}
        subtitle={`${restaurant.category} · ${restaurant.status}`}
        onBack={() => navigate("/profil")}
        right={
          restaurant.status === "verifie" ? (
            <Link to={`/restaurant/${restaurant.slug}`} className="icon-btn" aria-label="Voir la fiche">
              <Icon name="store" size={16} />
            </Link>
          ) : undefined
        }
      />

      <div className="screen-pad space-y-3">
        {restaurant.status !== "verifie" ? (
          <div className="rounded-2xl bg-warning/15 px-3 py-2 text-[0.7rem] text-warning">
            Fiche en attente de verification par l'administration MIHINANA.
          </div>
        ) : null}

        <div className="grid grid-cols-2 gap-2">
          <StatCard label="Commandes" value={String(consoleData?.stats?.orders ?? 0)} hint="Total recu" />
          <StatCard label="Chiffre d'affaires" value={money(consoleData?.stats?.revenue ?? 0)} tone="#167C63" hint="Livrees" />
          <StatCard label="Panier moyen" value={money(consoleData?.stats?.averageBasket ?? 0)} tone="#E8A23A" />
          <StatCard
            label="Note"
            value={(consoleData?.stats?.rating ?? 0).toFixed(1)}
            hint={`${consoleData?.stats?.reviewsCount ?? 0} avis`}
            tone="#3E7CB1"
          />
        </div>

        <div className="card space-y-2">
          <div className="flex items-baseline justify-between gap-2">
            <p className="text-[0.82rem] font-bold">Visibilite</p>
            <span className="text-[0.62rem] text-muted">Depuis la mise en ligne</span>
          </div>
          <div className="grid grid-cols-3 gap-1.5 text-center">
            {[
              { label: "Vues fiche", value: consoleData?.visibility?.views ?? 0 },
              { label: "Photos vues", value: consoleData?.visibility?.galleryViews ?? 0 },
              { label: "Clics menu", value: consoleData?.visibility?.menuClicks ?? 0 },
              { label: "Itineraires", value: consoleData?.visibility?.directions ?? 0 },
              { label: "Favoris", value: consoleData?.visibility?.favorites ?? 0 },
              { label: "Interactions", value: consoleData?.visibility?.interactions ?? 0 },
            ].map((metric) => (
              <div
                key={metric.label}
                className="rounded-xl bg-sand px-1.5 py-2 dark:bg-night/50"
              >
                <p className="text-[0.95rem] font-extrabold">{metric.value}</p>
                <p className="text-[0.56rem] text-muted">{metric.label}</p>
              </div>
            ))}
          </div>
          <p className="text-[0.62rem] leading-relaxed text-muted">
            Ces compteurs reflechissent la consultation de votre fiche : nombre de vues, d'ouvertures
            de la galerie, de clics sur le menu, de demandes d'itineraire et d'ajouts aux favoris.
          </p>
        </div>

        <div className="flex gap-1.5 overflow-x-auto pb-1 hide-scrollbar">
          {[
            { key: "commandes", label: `Commandes (${consoleData?.stats?.pending ?? 0})` },
            { key: "carte", label: "Carte" },
            { key: "galerie", label: `Galerie (${consoleData?.gallery?.length ?? 0})` },
            { key: "promos", label: "Promotions" },
            {
              key: "reservations",
              label: `Reservations (${(consoleData?.reservations ?? []).filter((item) => item.status === "en_attente").length})`,
            },
            { key: "publicites", label: `Publicite (${consoleData?.adCampaigns?.length ?? 0})` },
            { key: "etablissement", label: "Etablissement" },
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

        {tab === "commandes" ? (
          <div className="space-y-2">
            {(consoleData?.orders ?? []).length ? (
              (consoleData?.orders ?? []).map((order) => (
                <div key={order.id} className="rounded-[1.2rem] bg-white p-3 ring-1 ring-black/5 dark:bg-surface-dark dark:ring-white/10">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-[0.84rem] font-bold">{order.code}</p>
                      <p className="text-[0.66rem] text-muted">
                        {order.userName} · {dateTime(order.createdAt)}
                      </p>
                    </div>
                    <Badge color={STATUS_TONE[order.status]}>{ORDER_STATUS_LABEL[order.status]}</Badge>
                  </div>
                  <p className="mt-1 text-[0.7rem] text-muted">
                    {order.items.map((item) => `${item.qty}× ${item.name}`).join(" · ")}
                  </p>
                  <p className="mt-1 text-[0.7rem] text-muted">
                    <Icon name="pin" size={11} className="mr-1 inline" />
                    {order.address}
                  </p>
                  <div className="mt-1.5 flex items-center justify-between">
                    <span className="text-[0.8rem] font-extrabold text-jade">{money(order.total)}</span>
                    <span className="text-[0.64rem] text-muted">{order.code}</span>
                  </div>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {order.status === "en_attente" ? (
                      <>
                        <Button
                          className="btn-sm"
                          disabled={pendingOrder === order.code}
                          onClick={() => void changeOrder(order, "acceptee")}
                        >
                          Accepter
                        </Button>
                        <Button
                          variant="danger"
                          className="btn-sm"
                          disabled={pendingOrder === order.code}
                          onClick={() => void changeOrder(order, "annulee")}
                        >
                          Refuser
                        </Button>
                      </>
                    ) : null}
                    {order.status === "acceptee" ? (
                      <Button
                        variant="soft"
                        className="btn-sm"
                        disabled={pendingOrder === order.code}
                        onClick={() => void changeOrder(order, "en_preparation")}
                      >
                        En preparation
                      </Button>
                    ) : null}
                    {order.status === "en_preparation" ? (
                      <Button
                        variant="soft"
                        className="btn-sm"
                        disabled={pendingOrder === order.code}
                        onClick={() => void changeOrder(order, "prete")}
                      >
                        Commande prete
                      </Button>
                    ) : null}
                    {["prete", "recuperee", "en_livraison", "livree"].includes(order.status) ? (
                      <span className="text-[0.66rem] text-muted">
                        {order.status === "prete"
                          ? "En attente d'un livreur"
                          : order.courierName
                            ? `Livreur : ${order.courierName}`
                            : "Prise en charge par la livraison"}
                      </span>
                    ) : null}
                  </div>
                </div>
              ))
            ) : (
              <EmptyState icon="bag" title="Aucune commande" description="Les nouvelles commandes apparaitront ici." />
            )}
          </div>
        ) : null}

        {tab === "carte" ? (
          <div className="space-y-2.5">
            <div className="flex gap-1.5">
              <input
                value={categoryName}
                onChange={(event) => setCategoryName(event.target.value)}
                placeholder="Nouvelle categorie (ex : Grillades)"
                className="field-input"
              />
              <Button variant="soft" onClick={() => void addCategory()}>
                Ajouter
              </Button>
            </div>

            {(consoleData?.menu ?? []).map((menuCategory) => (
              <div key={menuCategory.id} className="card space-y-2">
                <p className="text-[0.8rem] font-bold">{menuCategory.name}</p>
                {menuCategory.items.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center gap-2 rounded-xl bg-sand p-2 dark:bg-night/50"
                  >
                    {item.photo ? (
                      <div className="h-11 w-11 shrink-0 overflow-hidden rounded-lg">
                        <img src={item.photo} alt={item.name} className="h-full w-full object-cover" />
                      </div>
                    ) : null}
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[0.76rem] font-semibold">{item.name}</p>
                      <p className="text-[0.66rem] text-muted">
                        {money(item.price)} · {item.prepMin} min
                      </p>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => void toggleItem(item)}
                        className={`rounded-full px-2 py-0.5 text-[0.6rem] font-semibold ${
                          item.available ? "bg-success/15 text-success" : "bg-warning/15 text-warning"
                        }`}
                      >
                        {item.available ? "Dispo" : "Rupture"}
                      </button>
                      <button
                        type="button"
                        onClick={() => void deleteItem(item)}
                        className="text-muted"
                        aria-label="Supprimer"
                      >
                        <Icon name="trash" size={14} />
                      </button>
                    </div>
                  </div>
                ))}
                {!menuCategory.items.length ? (
                  <p className="text-[0.68rem] text-muted">Aucun plat dans cette categorie.</p>
                ) : null}
              </div>
            ))}

            <Button className="w-full" onClick={() => setItemOpen(true)}>
              <Icon name="plus" size={15} /> Ajouter un plat
            </Button>
          </div>
        ) : null}

        {tab === "galerie" ? (
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <p className="text-[0.82rem] font-bold">Galerie professionnelle</p>
              <Button className="btn-sm" onClick={() => setUploadOpen(true)}>
                <Icon name="camera" size={14} /> Ajouter
              </Button>
            </div>
            <div className="flex flex-wrap gap-1">
              {GALLERY_SECTIONS.map((section) => (
                <span
                  key={section.key}
                  className="rounded-full bg-black/5 px-2 py-0.5 text-[0.62rem] font-semibold text-muted dark:bg-white/10"
                >
                  {section.label} ·{" "}
                  {(consoleData?.gallery ?? []).filter((photo) => photo.category === section.key).length}
                </span>
              ))}
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {(consoleData?.gallery ?? []).map((photo) => (
                <div key={photo.id} className="relative overflow-hidden rounded-xl">
                  <img
                    src={photo.url}
                    alt={photo.caption ?? "Photo de l'etablissement"}
                    loading="lazy"
                    className="h-24 w-full object-cover"
                  />
                  <span className="absolute left-1 top-1 rounded-full bg-black/50 px-1.5 py-0.5 text-[0.52rem] font-semibold text-white">
                    {GALLERY_SECTIONS.find((section) => section.key === photo.category)?.label}
                  </span>
                  {!photo.approved ? (
                    <span className="absolute left-1 bottom-1 rounded-full bg-warning px-1.5 py-0.5 text-[0.52rem] font-bold text-ink">
                      A valider
                    </span>
                  ) : null}
                  <button
                    type="button"
                    onClick={async () => {
                      await api.deleteGalleryPhoto(photo.id).catch(() => undefined);
                      state.reload();
                    }}
                    className="absolute right-1 top-1 grid h-6 w-6 place-items-center rounded-full bg-ink/70 text-white"
                    aria-label="Supprimer la photo"
                  >
                    <Icon name="trash" size={12} />
                  </button>
                </div>
              ))}
            </div>
            {(consoleData?.gallery ?? []).length === 0 ? (
              <EmptyState
                icon="camera"
                title="Galerie vide"
                description="Ajoutez l'exterieur, l'interieur, vos espaces et vos plats."
              />
            ) : null}

            <div className="card space-y-2">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[0.82rem] font-bold">Spots photogeniques</p>
                <Button variant="soft" className="btn-sm" onClick={() => setSpotOpen(true)}>
                  <Icon name="plus" size={13} /> Ajouter
                </Button>
              </div>
              {(consoleData?.spots ?? []).length ? (
                (consoleData?.spots ?? []).map((spot) => (
                  <div
                    key={spot.id}
                    className="flex items-center gap-2 rounded-xl bg-sand p-2 dark:bg-night/50"
                  >
                    {spot.photo ? (
                      <img
                        src={spot.photo}
                        alt={spot.name}
                        className="h-10 w-10 rounded-lg object-cover"
                      />
                    ) : null}
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[0.74rem] font-semibold">{spot.name}</p>
                      <p className="text-[0.62rem] text-muted">
                        {spot.photos.length} photo{spot.photos.length > 1 ? "s" : ""}{" "}
                        communaute{spot.approved ? "" : " · a valider"}
                      </p>
                    </div>
                  </div>
                ))
              ) : (
                <p className="text-[0.66rem] text-muted">
                  Ajoutez les endroits a photographier dans votre etablissement.
                </p>
              )}
            </div>
          </div>
        ) : null}

        {tab === "promos" ? (
          <div className="space-y-2">
            {(consoleData?.promotions ?? []).map((promotion) => (
              <div
                key={promotion.id}
                className="flex items-center justify-between gap-2 rounded-[1.2rem] bg-white px-3 py-2.5 ring-1 ring-black/5 dark:bg-surface-dark dark:ring-white/10"
              >
                <div>
                  <p className="text-[0.82rem] font-bold">{promotion.code}</p>
                  <p className="text-[0.66rem] text-muted">
                    {promotion.label} · -{promotion.percent}%
                  </p>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    await api.togglePromotion(promotion.id, !promotion.active).catch(() => undefined);
                    state.reload();
                  }}
                  className={`rounded-full px-2.5 py-1 text-[0.66rem] font-semibold ${
                    promotion.active ? "bg-success/15 text-success" : "bg-muted/20 text-muted"
                  }`}
                >
                  {promotion.active ? "Active" : "Inactive"}
                </button>
              </div>
            ))}
            {(consoleData?.promotions ?? []).length === 0 ? (
              <EmptyState icon="sparkles" title="Aucune promotion" description="Creez un code pour attirer vos clients." />
            ) : null}
            <Button className="w-full" onClick={() => setPromoOpen(true)}>
              <Icon name="sparkles" size={15} /> Creer une promotion
            </Button>
          </div>
        ) : null}

        {tab === "reservations" ? (
          <div className="space-y-2">
            {(consoleData?.reservations ?? []).length ? (
              (consoleData?.reservations ?? []).map((reservation) => (
                <div
                  key={reservation.id}
                  className="rounded-[1.2rem] bg-white p-3 ring-1 ring-black/5 dark:bg-surface-dark dark:ring-white/10"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-[0.82rem] font-bold">{reservation.userName}</p>
                      <p className="text-[0.66rem] text-muted">
                        {new Date(`${reservation.date}T00:00:00`).toLocaleDateString("fr-FR")} ·{" "}
                        {reservation.time} · {reservation.partySize} personne
                        {reservation.partySize > 1 ? "s" : ""}
                      </p>
                      {reservation.note ? (
                        <p className="mt-0.5 text-[0.66rem] text-muted">{reservation.note}</p>
                      ) : null}
                    </div>
                    <Badge
                      color={
                        reservation.status === "confirmee"
                          ? "#21976B"
                          : reservation.status === "refusee"
                            ? "#D94D4D"
                            : "#E8A23A"
                      }
                    >
                      {reservation.status === "confirmee"
                        ? "Confirmee"
                        : reservation.status === "refusee"
                          ? "Refusee"
                          : "En attente"}
                    </Badge>
                  </div>
                  {reservation.status === "en_attente" ? (
                    <div className="mt-2 flex gap-1.5">
                      <Button
                        className="btn-sm"
                        disabled={pendingOrder === `res-${reservation.id}`}
                        onClick={async () => {
                          setPendingOrder(`res-${reservation.id}`);
                          try {
                            await api.updateReservation(reservation.id, "confirmee");
                            state.reload();
                            toast("Reservation confirmee.", "success");
                          } catch (error) {
                            toast(error instanceof Error ? error.message : "Mise a jour impossible.", "error");
                          } finally {
                            setPendingOrder(null);
                          }
                        }}
                      >
                        Confirmer
                      </Button>
                      <Button
                        variant="danger"
                        className="btn-sm"
                        disabled={pendingOrder === `res-${reservation.id}`}
                        onClick={async () => {
                          setPendingOrder(`res-${reservation.id}`);
                          try {
                            await api.updateReservation(reservation.id, "refusee");
                            state.reload();
                            toast("Reservation refusee.", "info");
                          } catch (error) {
                            toast(error instanceof Error ? error.message : "Mise a jour impossible.", "error");
                          } finally {
                            setPendingOrder(null);
                          }
                        }}
                      >
                        Refuser
                      </Button>
                    </div>
                  ) : null}
                </div>
              ))
            ) : (
              <EmptyState icon="clock" title="Aucune reservation" description="Les demandes de table apparaitront ici." />
            )}
          </div>
        ) : null}

        {tab === "publicites" ? (
          <div className="space-y-2.5">
            <div className="card space-y-2">
              <div className="flex items-baseline justify-between gap-2">
                <p className="text-[0.82rem] font-bold">Analytics : organique et sponsorise</p>
                <span className="text-[0.6rem] text-muted">Totaux cumules</span>
              </div>
              <div className="grid grid-cols-2 gap-2 text-[0.68rem]">
                <div className="rounded-xl bg-jade/10 p-2">
                  <p className="font-bold text-jade">Organique</p>
                  <p className="mt-1 text-muted">
                    {consoleData?.visibility?.views ?? 0} vues · {consoleData?.visibility?.galleryViews ?? 0} photos
                    · {consoleData?.visibility?.menuClicks ?? 0} menus
                  </p>
                  <p className="text-muted">
                    {consoleData?.visibility?.directions ?? 0} itineraires · {consoleData?.visibility?.favorites ?? 0} favoris
                  </p>
                </div>
                <div className="rounded-xl bg-saffron/15 p-2">
                  <p className="font-bold text-warning">Sponsorise</p>
                  <p className="mt-1 text-muted">
                    {consoleData?.adStats?.sponsored?.impressions ?? 0} impressions ·{" "}
                    {consoleData?.adStats?.sponsored?.clicks ?? 0} clics
                  </p>
                  <p className="text-muted">
                    CTR {consoleData?.adStats?.sponsored?.ctr ?? 0}% ·{" "}
                    {money(consoleData?.adStats?.sponsored?.spent ?? 0)} depenses
                  </p>
                </div>
              </div>
              <p className="text-[0.6rem] leading-relaxed text-muted">
                Les indicateurs sponsorises sont separes des resultats organiques. Une campagne ne
                modifie jamais la note ni l'ordre des resultats organiques.
              </p>
            </div>

            {(consoleData?.adCampaigns ?? []).length ? (
              (consoleData?.adCampaigns ?? []).map((campaign) => (
                <div key={campaign.id} className="card space-y-1.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-[0.8rem] font-bold">{campaign.name}</p>
                      <p className="text-[0.62rem] text-muted">
                        {campaign.advertiserName} · {campaign.format} · {campaign.placement}
                      </p>
                    </div>
                    <Badge color={campaign.status === "active" ? "#21976B" : "#E8A23A"}>
                      {campaign.status}
                    </Badge>
                  </div>
                  <div className="grid grid-cols-3 gap-1.5 text-center text-[0.6rem]">
                    <div className="rounded-lg bg-sand px-1 py-1.5 dark:bg-night/50">
                      <p className="text-[0.82rem] font-bold">{campaign.stats.impressions}</p>
                      <p className="text-muted">Impressions</p>
                    </div>
                    <div className="rounded-lg bg-sand px-1 py-1.5 dark:bg-night/50">
                      <p className="text-[0.82rem] font-bold">{campaign.stats.clicks}</p>
                      <p className="text-muted">Clics · {campaign.stats.ctr}%</p>
                    </div>
                    <div className="rounded-lg bg-sand px-1 py-1.5 dark:bg-night/50">
                      <p className="text-[0.82rem] font-bold">{money(campaign.stats.spent)}</p>
                      <p className="text-muted">Depenses</p>
                    </div>
                  </div>
                  <p className="text-[0.6rem] text-muted">
                    Budget {money(campaign.budget)} · {new Date(campaign.startAt).toLocaleDateString("fr-FR")} -{" "}
                    {new Date(campaign.endAt).toLocaleDateString("fr-FR")} ·{" "}
                    {campaign.paid ? "facture reglee" : "facture en attente"}
                  </p>
                </div>
              ))
            ) : (
              <EmptyState
                icon="trending"
                title="Aucune campagne"
                description="Les campagnes publicitaires de votre etablissement apparaitront ici."
              />
            )}
          </div>
        ) : null}

        {tab === "etablissement" ? (
          <div className="card space-y-2">
            <Field label="Description">
              <textarea
                value={editDescription}
                onChange={(event) => setEditDescription(event.target.value)}
                rows={3}
                className="field-input resize-none"
              />
            </Field>
            <Field label="Telephone">
              <input value={editPhone} onChange={(event) => setEditPhone(event.target.value)} className="field-input" />
            </Field>
            <Field label="Adresse">
              <input value={editAddress} onChange={(event) => setEditAddress(event.target.value)} className="field-input" />
            </Field>
            <div className="grid grid-cols-2 gap-2">
              <Field label="Prix moyen (Ar)">
                <input value={editAvgPrice} onChange={(event) => setEditAvgPrice(event.target.value)} inputMode="numeric" className="field-input" />
              </Field>
              <Field label="Livraison (Ar)">
                <input
                  value={editDeliveryFee}
                  onChange={(event) => setEditDeliveryFee(event.target.value)}
                  inputMode="numeric"
                  className="field-input"
                />
              </Field>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <Field label="Ouverture">
                <input value={editOpenTime} onChange={(event) => setEditOpenTime(event.target.value)} className="field-input" />
              </Field>
              <Field label="Fermeture">
                <input value={editCloseTime} onChange={(event) => setEditCloseTime(event.target.value)} className="field-input" />
              </Field>
            </div>
            <Field label="Jours d'ouverture">
              <div className="flex flex-wrap gap-1">
                {DAY_LABELS.map((day, index) => (
                  <button
                    key={day}
                    type="button"
                    className={`chip !px-2 !py-1 ${editDays.includes(index) ? "chip-active" : ""}`}
                    onClick={() =>
                      setEditDays((current) =>
                        current.includes(index) ? current.filter((value) => value !== index) : [...current, index],
                      )
                    }
                  >
                    {day}
                  </button>
                ))}
              </div>
            </Field>
            <Button className="w-full" onClick={() => void saveRestaurant()} disabled={savingRestaurant}>
              {savingRestaurant ? "Enregistrement..." : "Enregistrer les modifications"}
            </Button>
          </div>
        ) : null}
      </div>

      <Sheet
        open={itemOpen}
        title="Nouveau plat"
        onClose={() => setItemOpen(false)}
        footer={
          <Button className="w-full" onClick={() => void addItem()} disabled={savingItem}>
            {savingItem ? "Ajout..." : "Ajouter au menu"}
          </Button>
        }
      >
        <Field label="Categorie">
          <select
            value={itemCategory ?? ""}
            onChange={(event) => setItemCategory(Number(event.target.value))}
            className="field-input"
          >
            {(consoleData?.menu ?? []).map((menuCategory) => (
              <option key={menuCategory.id} value={menuCategory.id}>
                {menuCategory.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Nom du plat">
          <input value={itemName} onChange={(event) => setItemName(event.target.value)} className="field-input" placeholder="Ex : Poulet grille" />
        </Field>
        <Field label="Description">
          <textarea
            value={itemDescription}
            onChange={(event) => setItemDescription(event.target.value)}
            rows={2}
            className="field-input resize-none"
          />
        </Field>
        <div className="grid grid-cols-2 gap-2">
          <Field label="Prix (Ar)">
            <input value={itemPrice} onChange={(event) => setItemPrice(event.target.value)} inputMode="numeric" className="field-input" />
          </Field>
          <Field label="Preparation (min)">
            <input value={itemPrep} onChange={(event) => setItemPrep(event.target.value)} inputMode="numeric" className="field-input" />
          </Field>
        </div>
        <Field label="Photo">
          <div className="flex gap-1.5 overflow-x-auto pb-1 hide-scrollbar">
            {PHOTOS.map((photo) => (
              <button
                key={photo}
                type="button"
                onClick={() => setItemPhoto(photo)}
                className={`h-14 w-14 shrink-0 overflow-hidden rounded-xl ring-2 ${
                  itemPhoto === photo ? "ring-saffron" : "ring-transparent"
                }`}
              >
                <img src={photo} alt="Photo du plat" className="h-full w-full object-cover" />
              </button>
            ))}
          </div>
        </Field>
        <button
          type="button"
          onClick={() => setItemAvailable((value) => !value)}
          className={`flex w-full items-center justify-between rounded-2xl px-3 py-2.5 text-sm ${
            itemAvailable ? "bg-jade text-white" : "bg-white text-body dark:bg-surface-dark dark:text-slate-100"
          }`}
        >
          {itemAvailable ? "Disponible a la vente" : "Indisponible"}
          <Icon name={itemAvailable ? "check" : "x"} size={16} />
        </button>
      </Sheet>

      <GalleryUploadSheet
        open={uploadOpen}
        onClose={() => setUploadOpen(false)}
        hint="Votre photo rejoint directement la galerie professionnelle de l'etablissement."
        onSubmit={async (payload) => {
          try {
            await api.addGalleryPhoto(restaurant.slug, payload);
            state.reload();
            toast("Photo ajoutee a la galerie.", "success");
          } catch (error) {
            toast(error instanceof Error ? error.message : "Ajout impossible.", "error");
          }
        }}
      />

      <Sheet
        open={spotOpen}
        title="Nouveau spot photogenique"
        onClose={() => setSpotOpen(false)}
        footer={
          <Button
            className="w-full"
            disabled={spotBusy || spotName.trim().length < 2}
            onClick={async () => {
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
                toast("Spot ajoute a votre fiche.", "success");
              } catch (error) {
                toast(error instanceof Error ? error.message : "Ajout impossible.", "error");
              } finally {
                setSpotBusy(false);
              }
            }}
          >
            {spotBusy ? "Ajout..." : "Ajouter le spot"}
          </Button>
        }
      >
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
            className="field-input resize-none"
          />
        </Field>
        <div>
          <span className="field-label">Photo</span>
          <PhotoPicker value={spotPhoto} onChange={setSpotPhoto} />
        </div>
      </Sheet>

      <Sheet
        open={promoOpen}
        title="Nouvelle promotion"
        onClose={() => setPromoOpen(false)}
        footer={
          <Button className="w-full" onClick={() => void createPromotion()}>
            Creer la promotion
          </Button>
        }
      >
        <Field label="Code" hint="Lettres et chiffres, sans espace.">
          <input
            value={promoCode}
            onChange={(event) => setPromoCode(event.target.value.toUpperCase())}
            placeholder="Ex : TSIKY10"
            className="field-input"
          />
        </Field>
        <Field label="Reduction (%)">
          <input
            value={promoPercent}
            onChange={(event) => setPromoPercent(event.target.value)}
            inputMode="numeric"
            className="field-input"
          />
        </Field>
        <Field label="Description affichee">
          <input
            value={promoLabel}
            onChange={(event) => setPromoLabel(event.target.value)}
            placeholder="Ex : 10% sur les grillades"
            className="field-input"
          />
        </Field>
      </Sheet>

    </div>
  );
}
