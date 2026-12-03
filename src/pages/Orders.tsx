import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import type { Order, OrderStatus } from "@shared/types";
import { ORDER_STATUS_LABEL, PAYMENT_LABEL } from "@shared/types";
import { useApp } from "@/context/AppContext";
import { api } from "@/lib/api";
import { useAsync } from "@/lib/hooks";
import { dateTime, money, STATUS_TONE } from "@/lib/format";
import { Badge, Button, EmptyState, Icon, PageHeader, Skeleton } from "@/components/ui";

const FLOW: OrderStatus[] = [
  "en_attente",
  "acceptee",
  "en_preparation",
  "prete",
  "recuperee",
  "en_livraison",
  "livree",
];

const NEXT_ACTIONS: Record<string, { status: OrderStatus; label: string }[]> = {
  restaurateur: [
    { status: "acceptee", label: "Accepter" },
    { status: "en_preparation", label: "En preparation" },
    { status: "prete", label: "Commande prete" },
    { status: "annulee", label: "Refuser" },
  ],
  livreur: [
    { status: "recuperee", label: "Commande recuperee" },
    { status: "en_livraison", label: "Demarrer la livraison" },
    { status: "livree", label: "Livraison terminee" },
  ],
  admin: FLOW.map((status) => ({ status, label: ORDER_STATUS_LABEL[status] })),
};

function scopeForRole(role: string | undefined): "mine" | "restaurant" | "courier" | "all" {
  if (role === "livreur") return "courier";
  if (role === "restaurateur") return "restaurant";
  if (role === "admin") return "all";
  return "mine";
}

export function Orders() {
  const { me, ready } = useApp();
  const navigate = useNavigate();
  const [filter, setFilter] = useState<"active" | "done" | "cancelled">("active");

  const scope = scopeForRole(me?.user.role);
  const state = useAsync(() => (me ? api.orders(scope) : Promise.resolve({ orders: [] })), [scope, me?.user.id]);

  const orders = state.data?.orders ?? [];
  const filtered = orders.filter((order) => {
    if (filter === "cancelled") return order.status === "annulee";
    if (filter === "done") return order.status === "livree";
    return order.status !== "livree" && order.status !== "annulee";
  });

  if (ready && !me) {
    return (
      <div className="screen">
        <PageHeader title="Mes commandes" />
        <EmptyState
          icon="bag"
          title="Connectez-vous pour voir vos commandes"
          description="Votre historique, le suivi de livraison et vos recus sont accessibles depuis votre compte."
          action={<Link to="/connexion" className="btn btn-primary">Se connecter</Link>}
        />
      </div>
    );
  }

  return (
    <div className="screen">
      <PageHeader
        title={me?.user.role === "livreur" ? "Livraisons" : me?.user.role === "restaurateur" ? "Commandes recues" : "Mes commandes"}
        subtitle={
          me?.user.role === "restaurateur"
            ? "Acceptez et suivez les commandes de votre etablissement"
            : me?.user.role === "livreur"
              ? "Commandes disponibles et en cours"
              : "Suivez vos commandes en temps reel"
        }
      />

      <div className="screen-pad space-y-3">
        <div className="flex gap-1.5">
          {[
            { key: "active", label: "En cours" },
            { key: "done", label: "Terminees" },
            { key: "cancelled", label: "Annulees" },
          ].map((entry) => (
            <button
              key={entry.key}
              type="button"
              className={`chip ${filter === entry.key ? "chip-active" : ""}`}
              onClick={() => setFilter(entry.key as typeof filter)}
            >
              {entry.label}
            </button>
          ))}
        </div>

        {state.loading ? (
          [0, 1, 2].map((index) => <Skeleton key={index} className="h-24 w-full" />)
        ) : state.error ? (
          <EmptyState
            title="Commandes indisponibles"
            description={state.error}
            action={<Button onClick={state.reload}>Reessayer</Button>}
          />
        ) : filtered.length ? (
          filtered.map((order) => (
            <button
              key={order.id}
              type="button"
              onClick={() => navigate(`/commandes/${order.code}`)}
              className="w-full rounded-[1.3rem] bg-white p-3 text-left ring-1 ring-black/5 transition active:scale-[0.995] dark:bg-surface-dark dark:ring-white/10"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="truncate text-[0.88rem] font-bold">{order.restaurantName}</p>
                  <p className="text-[0.66rem] text-muted">
                    {order.code} · {dateTime(order.createdAt)}
                  </p>
                </div>
                <Badge color={STATUS_TONE[order.status]}>{ORDER_STATUS_LABEL[order.status]}</Badge>
              </div>
              <p className="mt-1.5 line-clamp-1 text-[0.7rem] text-muted">
                {order.items.map((item) => `${item.qty}× ${item.name}`).join(" · ")}
              </p>
              <div className="mt-1.5 flex items-center justify-between text-[0.72rem]">
                <span className="inline-flex items-center gap-1 text-muted">
                  <Icon name="pin" size={12} /> {order.address.split(",")[0]}
                </span>
                <span className="font-extrabold text-jade">{money(order.total)}</span>
              </div>
            </button>
          ))
        ) : (
          <EmptyState
            icon="bag"
            title={
              filter === "active" ? "Aucune commande en cours" : filter === "done" ? "Aucune commande terminee" : "Aucune commande annulee"
            }
            description="Vos commandes apparaitront ici des que vous aurez commande."
            action={<Link to="/explorer" className="btn btn-primary">Commander maintenant</Link>}
          />
        )}
      </div>
    </div>
  );
}

export function OrderDetail() {
  const { code = "" } = useParams();
  const navigate = useNavigate();
  const { me, toast } = useApp();
  const state = useAsync<{ order: Order }>(() => api.order(code), [code]);
  const [updating, setUpdating] = useState<string | null>(null);

  const order = state.data?.order;

  const update = async (status: OrderStatus) => {
    if (!order) return;
    setUpdating(status);
    try {
      await api.updateOrderStatus(order.id, status);
      state.reload();
      toast(`Commande : ${ORDER_STATUS_LABEL[status].toLowerCase()}.`, "success");
    } catch (error) {
      toast(error instanceof Error ? error.message : "Mise a jour impossible.", "error");
    } finally {
      setUpdating(null);
    }
  };

  if (state.loading) {
    return (
      <div className="screen">
        <PageHeader title="Commande" onBack={() => navigate(-1)} />
        <div className="screen-pad space-y-2">
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-40 w-full" />
        </div>
      </div>
    );
  }

  if (state.error || !order) {
    return (
      <div className="screen">
        <PageHeader title="Commande" onBack={() => navigate(-1)} />
        <EmptyState
          icon="bag"
          title="Commande introuvable"
          description={state.error ?? "Cette commande n'existe pas."}
          action={<Button variant="soft" onClick={() => navigate("/commandes")}>Mes commandes</Button>}
        />
      </div>
    );
  }

  const currentIndex = order.status === "annulee" ? -1 : FLOW.indexOf(order.status);
  const actions =
    me && order.status !== "livree" && order.status !== "annulee"
      ? NEXT_ACTIONS[me.user.role] ?? []
      : [];
  const filteredActions = actions.filter((action) => {
    if (me?.user.role === "restaurateur") {
      return (
        (action.status === "acceptee" && order.status === "en_attente") ||
        (action.status === "en_preparation" && order.status === "acceptee") ||
        (action.status === "prete" && order.status === "en_preparation") ||
        (action.status === "annulee" && ["en_attente", "acceptee"].includes(order.status))
      );
    }
    if (me?.user.role === "livreur") {
      if (action.status === "recuperee") return ["prete"].includes(order.status);
      if (action.status === "en_livraison") return ["recuperee"].includes(order.status);
      if (action.status === "livree") return ["en_livraison"].includes(order.status);
    }
    if (me?.user.role === "admin") {
      return action.status !== order.status && FLOW.indexOf(action.status) > currentIndex;
    }
    return false;
  });
  const canCancel =
    me?.user.role === "client" && me.user.id === order.userId && order.status === "en_attente";

  return (
    <div className="screen">
      <PageHeader
        title={order.code}
        subtitle={`${order.restaurantName} · ${dateTime(order.createdAt)}`}
        onBack={() => navigate(-1)}
        right={
          <button type="button" className="icon-btn" onClick={state.reload} aria-label="Actualiser">
            <Icon name="clock" size={16} />
          </button>
        }
      />

      <div className="screen-pad space-y-3">
        <div className="rounded-[1.4rem] bg-ink p-4 text-white">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-[0.66rem] uppercase tracking-wide text-white/55">Statut actuel</p>
              <p className="text-lg font-extrabold">{ORDER_STATUS_LABEL[order.status]}</p>
            </div>
            <span
              className="grid h-11 w-11 place-items-center rounded-full"
              style={{ backgroundColor: `${STATUS_TONE[order.status]}33`, color: STATUS_TONE[order.status] }}
            >
              <Icon name={order.status === "annulee" ? "x" : order.status === "livree" ? "check" : "bike"} size={20} />
            </span>
          </div>
          <p className="mt-2 text-[0.7rem] text-white/70">
            Derniere actualisation : {dateTime(order.updatedAt)}
          </p>
          {order.status === "annulee" ? null : (
            <div className="mt-3 space-y-1.5">
              {FLOW.map((status, index) => {
                const done = index <= currentIndex;
                return (
                  <div key={status} className="flex items-center gap-2">
                    <span
                      className={`grid h-5 w-5 place-items-center rounded-full text-[0.6rem] ${
                        done ? "bg-saffron text-ink" : "bg-white/10 text-white/50"
                      }`}
                    >
                      {done ? <Icon name="check" size={11} /> : index + 1}
                    </span>
                    <span className={`text-[0.74rem] ${done ? "text-white" : "text-white/50"}`}>
                      {ORDER_STATUS_LABEL[status]}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {order.courierName ? (
          <div className="card flex items-center gap-2.5">
            <span className="grid h-9 w-9 place-items-center rounded-full bg-jade/15 text-jade">
              <Icon name="bike" size={17} />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-[0.66rem] uppercase tracking-wide text-muted">Livreur</p>
              <p className="text-[0.82rem] font-semibold">{order.courierName}</p>
            </div>
            <a
              className="btn btn-soft btn-sm"
              href={`https://www.openstreetmap.org/directions?from=${order.lat}%2C${order.lng}&to=${order.lat}%2C${order.lng}`}
              target="_blank"
              rel="noreferrer"
            >
              Suivre
            </a>
          </div>
        ) : order.status !== "livree" && order.status !== "annulee" ? (
          <div className="card flex items-center gap-2.5">
            <span className="grid h-9 w-9 place-items-center rounded-full bg-warning/15 text-warning">
              <Icon name="clock" size={17} />
            </span>
            <div>
              <p className="text-[0.8rem] font-semibold">Recherche d'un livreur</p>
              <p className="text-[0.66rem] text-muted">
                Nous attribuons la commande au livreur disponible le plus proche.
              </p>
            </div>
          </div>
        ) : null}

        {filteredActions.length ? (
          <div className="card">
            <p className="text-[0.8rem] font-bold">
              {me?.user.role === "restaurateur" ? "Gerer la commande" : me?.user.role === "livreur" ? "Ma livraison" : "Administration"}
            </p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {filteredActions.map((action) => (
                <Button
                  key={action.status}
                  variant={action.status === "annulee" ? "danger" : "soft"}
                  className="btn-sm"
                  disabled={updating !== null}
                  onClick={() => void update(action.status)}
                >
                  {updating === action.status ? "Mise a jour..." : action.label}
                </Button>
              ))}
            </div>
          </div>
        ) : null}

        <div className="card">
          <p className="text-[0.8rem] font-bold">{order.restaurantName}</p>
          <p className="text-[0.66rem] text-muted">{order.restaurantAddress}</p>
          <div className="mt-2 space-y-1.5">
            {order.items.map((item) => (
              <div key={item.id} className="flex items-start justify-between gap-2 text-[0.76rem]">
                <div className="min-w-0">
                  <p className="font-medium">
                    {item.qty}× {item.name}
                  </p>
                  {item.optionsText ? <p className="text-[0.66rem] text-muted">{item.optionsText}</p> : null}
                </div>
                <span className="shrink-0 font-semibold">{money(item.unitPrice * item.qty)}</span>
              </div>
            ))}
          </div>
          {order.notes ? (
            <p className="mt-2 rounded-xl bg-black/[0.04] px-2.5 py-1.5 text-[0.68rem] text-muted dark:bg-white/[0.06]">
              Note : {order.notes}
            </p>
          ) : null}
        </div>

        <div className="card space-y-1.5 text-[0.78rem]">
          <div className="flex justify-between text-muted">
            <span>Sous-total</span>
            <span>{money(order.subtotal)}</span>
          </div>
          <div className="flex justify-between text-muted">
            <span>Livraison</span>
            <span>{money(order.deliveryFee)}</span>
          </div>
          {order.discount > 0 ? (
            <div className="flex justify-between text-jade">
              <span>Reduction</span>
              <span>-{money(order.discount)}</span>
            </div>
          ) : null}
          <div className="flex justify-between border-t border-black/5 pt-1.5 text-[0.9rem] font-extrabold dark:border-white/10">
            <span>Total</span>
            <span>{money(order.total)}</span>
          </div>
          <div className="flex justify-between text-muted">
            <span>Paiement</span>
            <span>
              {PAYMENT_LABEL[order.paymentMethod]} · {order.paymentStatus}
            </span>
          </div>
        </div>

        <div className="card">
          <p className="text-[0.8rem] font-bold">Livraison a</p>
          <p className="mt-1 flex items-start gap-2 text-[0.76rem] text-muted">
            <Icon name="pin" size={14} className="mt-0.5 text-jade" /> {order.address}
          </p>
          <a
            className="btn btn-soft btn-sm mt-2 w-full"
            href={`https://www.openstreetmap.org/?mlat=${order.lat}&mlon=${order.lng}#map=16/${order.lat}/${order.lng}`}
            target="_blank"
            rel="noreferrer"
          >
            <Icon name="map" size={14} /> Voir sur la carte
          </a>
        </div>

        {canCancel ? (
          <Button variant="danger" className="w-full" onClick={() => void update("annulee")} disabled={updating !== null}>
            Annuler la commande
          </Button>
        ) : null}

        <Button variant="soft" className="w-full" onClick={() => navigate("/commandes")}>
          Toutes mes commandes
        </Button>
      </div>
    </div>
  );
}
