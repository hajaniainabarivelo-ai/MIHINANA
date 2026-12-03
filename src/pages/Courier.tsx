import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import type { OrderStatus } from "@shared/types";
import { ORDER_STATUS_LABEL } from "@shared/types";
import { useApp } from "@/context/AppContext";
import { api } from "@/lib/api";
import { useAsync } from "@/lib/hooks";
import { dateTime, money, STATUS_TONE } from "@/lib/format";
import { Badge, Button, EmptyState, Icon, PageHeader, Skeleton, StatCard } from "@/components/ui";

export default function Courier() {
  const { me, ready, toast } = useApp();
  const navigate = useNavigate();
  const isCourier = me?.user.role === "livreur";
  const state = useAsync(
    () => (isCourier ? api.courierStats() : Promise.resolve(null)),
    [me?.user.id],
  );
  const [available, setAvailable] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);

  const courier = me?.courier;
  const isAvailable = available ?? courier?.available ?? false;

  if (!ready) {
    return (
      <div className="screen">
        <PageHeader title="Espace livreur" />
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
        <PageHeader title="Espace livreur" onBack={() => navigate(-1)} />
        <EmptyState
          icon="bike"
          title="Connectez-vous en tant que livreur"
          description="Recevez les commandes proches de vous et suivez vos livraisons."
          action={<Link to="/connexion" className="btn btn-primary">Se connecter</Link>}
        />
      </div>
    );
  }

  if (!isCourier) {
    return (
      <div className="screen">
        <PageHeader title="Espace livreur" onBack={() => navigate(-1)} />
        <EmptyState
          icon="bike"
          title="Acces reserve aux livreurs"
          description="Utilisez livreur@mihinana.mg / demo1234 pour decouvrir l'espace livreur."
          action={<Link to="/" className="btn btn-soft">Retour a la carte</Link>}
        />
      </div>
    );
  }

  const toggleAvailability = async () => {
    setBusy(true);
    try {
      const result = await api.courierAvailability(!isAvailable, courier?.vehicle ?? "moto");
      setAvailable(result.available);
      toast(result.available ? "Vous etes disponible." : "Vous etes indisponible.", "success");
    } catch (error) {
      toast(error instanceof Error ? error.message : "Mise a jour impossible.", "error");
    } finally {
      setBusy(false);
    }
  };

  const advance = async (orderId: number, status: OrderStatus) => {
    setBusy(true);
    try {
      await api.updateOrderStatus(orderId, status);
      state.reload();
      toast(`Commande : ${ORDER_STATUS_LABEL[status].toLowerCase()}.`, "success");
    } catch (error) {
      toast(error instanceof Error ? error.message : "Mise a jour impossible.", "error");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="screen">
      <PageHeader
        title="Espace livreur"
        subtitle="Moto · Antananarivo"
        onBack={() => navigate("/profil")}
        right={
          <button type="button" className="icon-btn" onClick={state.reload} aria-label="Actualiser">
            <Icon name="clock" size={16} />
          </button>
        }
      />

      <div className="screen-pad space-y-3">
        <div className={`rounded-[1.4rem] p-4 text-white ${isAvailable ? "bg-jade" : "bg-ink"}`}>
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-[0.66rem] uppercase tracking-wide text-white/60">Ma disponibilite</p>
              <p className="text-lg font-extrabold">{isAvailable ? "Disponible" : "Indisponible"}</p>
              <p className="mt-0.5 text-[0.68rem] text-white/70">
                {courier?.verified
                  ? "Compte verifie par l'administration"
                  : "Verification en attente : vous pouvez recevoir des commandes de demonstration"}
              </p>
            </div>
            <button
              type="button"
              onClick={() => void toggleAvailability()}
              disabled={busy}
              className={`rounded-full px-3 py-1.5 text-[0.72rem] font-bold ${
                isAvailable ? "bg-white text-ink" : "bg-saffron text-ink"
              }`}
            >
              {isAvailable ? "Me rendre indisponible" : "Devenir disponible"}
            </button>
          </div>
        </div>

        {state.loading ? (
          <Skeleton className="h-32 w-full" />
        ) : state.error ? (
          <EmptyState
            title="Chargement impossible"
            description={state.error}
            action={<Button onClick={state.reload}>Reessayer</Button>}
          />
        ) : (
          <>
            <div className="grid grid-cols-2 gap-2">
              <StatCard label="Livraisons" value={String(state.data?.deliveries ?? 0)} />
              <StatCard
                label="Gains estimes"
                value={money(state.data?.earnings ?? 0)}
                tone="#167C63"
                hint="80% des frais + bonus"
              />
            </div>

            <div className="space-y-2">
              <p className="text-[0.9rem] font-bold">Mes livraisons</p>
              {(state.data?.active ?? []).length ? (
                state.data?.active.map((order) => (
                  <div
                    key={order.id}
                    className="rounded-[1.2rem] bg-white p-3 ring-1 ring-black/5 dark:bg-surface-dark dark:ring-white/10"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate text-[0.84rem] font-bold">{order.restaurantName}</p>
                        <p className="text-[0.64rem] text-muted">
                          {order.code} · {dateTime(order.createdAt)}
                        </p>
                      </div>
                      <Badge color={STATUS_TONE[order.status]}>{ORDER_STATUS_LABEL[order.status]}</Badge>
                    </div>
                    <p className="mt-1 text-[0.7rem] text-muted">
                      <Icon name="pin" size={11} className="mr-1 inline" />
                      {order.address}
                    </p>
                    <div className="mt-1 flex items-center justify-between">
                      <span className="text-[0.7rem] text-muted">
                        {order.items.map((item) => `${item.qty}× ${item.name}`).join(" · ")}
                      </span>
                      <span className="text-[0.8rem] font-extrabold text-jade">
                        {money(Math.round(order.deliveryFee * 0.8))}
                      </span>
                    </div>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {order.status === "prete" ? (
                        <Button className="btn-sm" disabled={busy} onClick={() => void advance(order.id, "recuperee")}>
                          J'ai recupere la commande
                        </Button>
                      ) : null}
                      {order.status === "recuperee" ? (
                        <Button
                          variant="soft"
                          className="btn-sm"
                          disabled={busy}
                          onClick={() => void advance(order.id, "en_livraison")}
                        >
                          Demarrer la livraison
                        </Button>
                      ) : null}
                      {order.status === "en_livraison" ? (
                        <Button
                          variant="jade"
                          className="btn-sm"
                          disabled={busy}
                          onClick={() => void advance(order.id, "livree")}
                        >
                          Confirmer la livraison
                        </Button>
                      ) : null}
                      <a
                        className="btn btn-soft btn-sm"
                        href={`https://www.openstreetmap.org/directions?from=&to=${order.lat}%2C${order.lng}`}
                        target="_blank"
                        rel="noreferrer"
                      >
                        <Icon name="map" size={13} /> Itineraire
                      </a>
                      <Link to={`/commandes/${order.code}`} className="btn btn-ghost btn-sm">
                        Details
                      </Link>
                    </div>
                  </div>
                ))
              ) : (
                <EmptyState
                  icon="bike"
                  title="Aucune livraison en cours"
                  description="Restez disponible : les commandes pretes les plus proches vous seront proposees."
                />
              )}
            </div>
          </>
        )}

        <p className="pb-2 text-center text-[0.62rem] leading-relaxed text-muted">
          La position n'est partagee avec le client que pendant une livraison active.
        </p>
      </div>
    </div>
  );
}
