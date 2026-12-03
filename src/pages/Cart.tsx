import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import type { Address, PaymentMethod } from "@shared/types";
import { PAYMENT_LABEL } from "@shared/types";
import { useApp, DEFAULT_CENTER } from "@/context/AppContext";
import { api } from "@/lib/api";
import { money } from "@/lib/format";
import { Button, EmptyState, Field, Icon, PageHeader, Sheet } from "@/components/ui";

const PAYMENTS: PaymentMethod[] = ["livraison", "mvola", "orange_money", "airtel_money"];

export default function Cart() {
  const {
    me,
    cart,
    cartCount,
    cartSubtotal,
    cartDiscount,
    cartTotal,
    setQty,
    removeLine,
    setNotes,
    clearCart,
    applyPromo,
    clearPromo,
    toast,
    location,
  } = useApp();
  const navigate = useNavigate();
  const [addresses, setAddresses] = useState<Address[]>([]);
  const [addressId, setAddressId] = useState<number | null>(null);
  const [addressOpen, setAddressOpen] = useState(false);
  const [newLabel, setNewLabel] = useState("");
  const [newLine, setNewLine] = useState("");
  const [promoInput, setPromoInput] = useState("");
  const [promoError, setPromoError] = useState<string | null>(null);
  const [payment, setPayment] = useState<PaymentMethod>("livraison");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!me) return;
    api
      .addresses()
      .then((data) => {
        setAddresses(data.addresses);
        setAddressId((current) => current ?? data.addresses[0]?.id ?? null);
      })
      .catch(() => setAddresses([]));
  }, [me]);

  const selectedAddress = addresses.find((address) => address.id === addressId) ?? null;

  const submit = async () => {
    if (!me) {
      navigate("/connexion");
      return;
    }
    if (!cart.restaurantSlug) return;
    const line = selectedAddress?.line ?? newLine;
    if (!line.trim()) {
      setAddressOpen(true);
      toast("Indiquez une adresse de livraison.", "error");
      return;
    }
    setSubmitting(true);
    try {
      const coords = selectedAddress
        ? { lat: selectedAddress.lat, lng: selectedAddress.lng }
        : location ?? DEFAULT_CENTER;
      const { order } = await api.createOrder({
        restaurantSlug: cart.restaurantSlug,
        address: line.trim(),
        lat: coords.lat,
        lng: coords.lng,
        items: cart.lines.map((item) => ({
          itemId: item.itemId,
          qty: item.qty,
          choices: Object.entries(item.choices).map(([, value]) => value),
        })),
        promo: cart.promo?.code,
        paymentMethod: payment,
        notes: cart.notes,
      });
      clearCart();
      toast("Commande envoyee au restaurant !", "success");
      navigate(`/commandes/${order.code}`);
    } catch (error) {
      toast(error instanceof Error ? error.message : "Impossible de creer la commande.", "error");
    } finally {
      setSubmitting(false);
    }
  };

  const saveAddress = async () => {
    if (!newLabel.trim() || !newLine.trim()) return;
    try {
      await api.createAddress({
        label: newLabel.trim(),
        line: newLine.trim(),
        lat: location?.lat ?? DEFAULT_CENTER.lat,
        lng: location?.lng ?? DEFAULT_CENTER.lng,
      });
      const data = await api.addresses();
      setAddresses(data.addresses);
      const created = data.addresses.find((address) => address.line === newLine.trim());
      if (created) setAddressId(created.id);
      setNewLabel("");
      setNewLine("");
      setAddressOpen(false);
      toast("Adresse ajoutee.", "success");
    } catch (error) {
      toast(error instanceof Error ? error.message : "Adresse non enregistree.", "error");
    }
  };

  const handlePromo = async () => {
    setPromoError(null);
    try {
      await applyPromo(promoInput.trim());
      setPromoInput("");
    } catch (error) {
      setPromoError(error instanceof Error ? error.message : "Code invalide.");
    }
  };

  return (
    <div className="screen">
      <PageHeader
        title="Mon panier"
        subtitle={cart.restaurantName ? `Chez ${cart.restaurantName}` : "Aucun restaurant selectionne"}
        onBack={() => navigate(-1)}
        right={
          cartCount ? (
            <span className="rounded-full bg-saffron px-2.5 py-1 text-[0.68rem] font-bold text-ink">
              {cartCount} article{cartCount > 1 ? "s" : ""}
            </span>
          ) : undefined
        }
      />

      {!cart.lines.length ? (
        <div className="screen-pad">
          <EmptyState
            icon="bag"
            title="Votre panier est vide"
            description="Ajoutez des plats depuis un restaurant pour commencer votre commande."
            action={<Link to="/explorer" className="btn btn-primary">Decouvrir les restaurants</Link>}
          />
        </div>
      ) : (
        <div className="screen-pad space-y-3">
          <div className="space-y-2">
            {cart.lines.map((line) => (
              <div
                key={line.key}
                className="flex gap-3 rounded-2xl bg-white p-2.5 ring-1 ring-black/5 dark:bg-surface-dark dark:ring-white/10"
              >
                {line.photo ? (
                  <div className="h-16 w-16 shrink-0 overflow-hidden rounded-xl">
                    <img src={line.photo} alt={line.name} className="h-full w-full object-cover" />
                  </div>
                ) : null}
                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-[0.82rem] font-bold leading-tight">{line.name}</p>
                    <button
                      type="button"
                      onClick={() => removeLine(line.key)}
                      className="text-muted"
                      aria-label="Retirer"
                    >
                      <Icon name="trash" size={15} />
                    </button>
                  </div>
                  {line.optionsText ? (
                    <p className="mt-0.5 text-[0.66rem] text-muted">{line.optionsText}</p>
                  ) : null}
                  <div className="mt-1.5 flex items-center justify-between">
                    <div className="flex items-center gap-1.5 rounded-full bg-black/5 p-0.5 dark:bg-white/10">
                      <button
                        type="button"
                        className="grid h-6 w-6 place-items-center rounded-full bg-white text-body shadow-sm dark:bg-surface-dark dark:text-white"
                        onClick={() => setQty(line.key, line.qty - 1)}
                        aria-label="Moins"
                      >
                        <Icon name="minus" size={12} />
                      </button>
                      <span className="w-5 text-center text-[0.76rem] font-bold">{line.qty}</span>
                      <button
                        type="button"
                        className="grid h-6 w-6 place-items-center rounded-full bg-white text-body shadow-sm dark:bg-surface-dark dark:text-white"
                        onClick={() => setQty(line.key, line.qty + 1)}
                        aria-label="Plus"
                      >
                        <Icon name="plus" size={12} />
                      </button>
                    </div>
                    <p className="text-[0.82rem] font-extrabold text-jade">
                      {money((line.basePrice + line.extra) * line.qty)}
                    </p>
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className="card space-y-2">
            <p className="text-[0.8rem] font-bold">Instructions pour le restaurant</p>
            <textarea
              value={cart.notes}
              onChange={(event) => setNotes(event.target.value)}
              rows={2}
              placeholder="Sauce a part, sans sakay, sonnez au portail..."
              className="field-input resize-none"
            />
          </div>

          <div className="card space-y-2">
            <div className="flex items-center justify-between">
              <p className="text-[0.8rem] font-bold">Livraison</p>
              <button
                type="button"
                className="text-[0.72rem] font-semibold text-jade"
                onClick={() => setAddressOpen(true)}
              >
                Gerer
              </button>
            </div>
            {addresses.length ? (
              <div className="space-y-1.5">
                {addresses.map((address) => (
                  <button
                    key={address.id}
                    type="button"
                    onClick={() => setAddressId(address.id)}
                    className={`flex w-full items-start gap-2 rounded-xl px-3 py-2 text-left text-[0.76rem] ring-1 transition ${
                      addressId === address.id
                        ? "bg-jade/10 ring-jade/40"
                        : "bg-white ring-black/5 dark:bg-surface-dark dark:ring-white/10"
                    }`}
                  >
                    <span className="mt-0.5">
                      <Icon name="pin" size={14} className="text-jade" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block font-semibold">{address.label}</span>
                      <span className="block truncate text-[0.68rem] text-muted">{address.line}</span>
                    </span>
                  </button>
                ))}
              </div>
            ) : (
              <p className="text-[0.72rem] text-muted">
                Aucune adresse enregistree : ajoutez-en une pour la livraison.
              </p>
            )}
          </div>

          <div className="card space-y-2">
            <p className="text-[0.8rem] font-bold">Code promotionnel</p>
            {cart.promo ? (
              <div className="flex items-center justify-between rounded-xl bg-jade/10 px-3 py-2 text-[0.76rem]">
                <span className="font-semibold text-jade">
                  {cart.promo.code} · -{cart.promo.percent}%
                </span>
                <button type="button" onClick={clearPromo} className="text-muted" aria-label="Retirer le code">
                  <Icon name="x" size={14} />
                </button>
              </div>
            ) : (
              <div className="flex gap-2">
                <input
                  value={promoInput}
                  onChange={(event) => setPromoInput(event.target.value.toUpperCase())}
                  placeholder="Ex : TSIKY10"
                  className="field-input"
                />
                <Button variant="soft" onClick={() => void handlePromo()}>
                  Appliquer
                </Button>
              </div>
            )}
            {promoError ? <p className="text-[0.68rem] text-danger">{promoError}</p> : null}
          </div>

          <div className="card space-y-2">
            <p className="text-[0.8rem] font-bold">Paiement</p>
            {PAYMENTS.map((method) => (
              <button
                key={method}
                type="button"
                onClick={() => setPayment(method)}
                className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-[0.78rem] ring-1 transition ${
                  payment === method
                    ? "bg-saffron/20 ring-saffron"
                    : "bg-white ring-black/5 dark:bg-surface-dark dark:ring-white/10"
                }`}
              >
                <span className="flex items-center gap-2">
                  <Icon name="wallet" size={15} className="text-muted" />
                  {PAYMENT_LABEL[method]}
                </span>
                {payment === method ? <Icon name="check" size={15} className="text-jade" /> : null}
              </button>
            ))}
            <p className="text-[0.66rem] leading-relaxed text-muted">
              Le paiement a la livraison est immediat. Les paiements MVola, Orange Money et Airtel Money
              sont enregistres dans la commande ; leur integration marchande officielle doit etre finalisee
              avant toute utilisation reelle.
            </p>
          </div>

          <div className="card space-y-1.5 text-[0.78rem]">
            <div className="flex justify-between text-muted">
              <span>Sous-total</span>
              <span>{money(cartSubtotal)}</span>
            </div>
            <div className="flex justify-between text-muted">
              <span>Frais de livraison</span>
              <span>{money(cart.deliveryFee)}</span>
            </div>
            {cartDiscount > 0 ? (
              <div className="flex justify-between text-jade">
                <span>Reduction</span>
                <span>-{money(cartDiscount)}</span>
              </div>
            ) : null}
            <div className="mt-1 flex justify-between border-t border-black/5 pt-1.5 text-[0.92rem] font-extrabold dark:border-white/10">
              <span>Total</span>
              <span>{money(cartTotal)}</span>
            </div>
          </div>

          {!me ? (
            <Link to="/connexion" className="btn btn-primary w-full">
              <Icon name="user" size={16} /> Se connecter pour commander
            </Link>
          ) : (
            <Button className="w-full" onClick={() => void submit()} disabled={submitting}>
              {submitting ? "Envoi de la commande..." : `Valider la commande · ${money(cartTotal)}`}
            </Button>
          )}
          <button
            type="button"
            onClick={() => {
              if (window.confirm("Vider le panier ?")) clearCart();
            }}
            className="w-full pb-1 text-center text-[0.7rem] text-muted"
          >
            Vider le panier
          </button>
        </div>
      )}

      <Sheet
        open={addressOpen}
        title="Mes adresses"
        onClose={() => setAddressOpen(false)}
        footer={
          <Button className="w-full" onClick={() => void saveAddress()}>
            Enregistrer cette adresse
          </Button>
        }
      >
        {addresses.length ? (
          <div className="space-y-1.5">
            {addresses.map((address) => (
              <div
                key={address.id}
                className="flex items-center gap-2 rounded-xl bg-white px-3 py-2 text-[0.76rem] ring-1 ring-black/5 dark:bg-surface-dark dark:ring-white/10"
              >
                <button
                  type="button"
                  className="min-w-0 flex-1 text-left"
                  onClick={() => {
                    setAddressId(address.id);
                    setAddressOpen(false);
                  }}
                >
                  <span className="block font-semibold">{address.label}</span>
                  <span className="block truncate text-[0.68rem] text-muted">{address.line}</span>
                </button>
                <button
                  type="button"
                  className="text-muted"
                  aria-label="Supprimer"
                  onClick={async () => {
                    await api.deleteAddress(address.id).catch(() => undefined);
                    setAddresses((current) => current.filter((item) => item.id !== address.id));
                    if (addressId === address.id) setAddressId(null);
                  }}
                >
                  <Icon name="trash" size={14} />
                </button>
              </div>
            ))}
          </div>
        ) : null}
        <Field label="Libelle">
          <input
            value={newLabel}
            onChange={(event) => setNewLabel(event.target.value)}
            placeholder="Maison, Bureau..."
            className="field-input"
          />
        </Field>
        <Field label="Adresse complete" hint="Quartier, rue, repere, numero.">
          <input
            value={newLine}
            onChange={(event) => setNewLine(event.target.value)}
            placeholder="Lot II B 45, Ambohipo"
            className="field-input"
          />
        </Field>
      </Sheet>
    </div>
  );
}
