import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useApp } from "@/context/AppContext";
import { Button, Field, Icon, PageHeader } from "@/components/ui";

const DEMO_ACCOUNTS = [
  { label: "Client", email: "aina@mihinana.mg" },
  { label: "Restaurateur", email: "resto@mihinana.mg" },
  { label: "Administrateur", email: "admin@mihinana.mg" },
  { label: "Livreur", email: "livreur@mihinana.mg" },
];

export default function AuthPage() {
  const { me, login, register, toast } = useApp();
  const navigate = useNavigate();
  const [mode, setMode] = useState<"login" | "register">("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<"client" | "restaurateur">("client");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    setError(null);
    if (mode === "register" && name.trim().length < 2) {
      setError("Indiquez votre nom.");
      return;
    }
    if (!email.trim() || !password) {
      setError("E-mail et mot de passe requis.");
      return;
    }
    setBusy(true);
    try {
      if (mode === "login") {
        await login(email.trim(), password);
      } else {
        await register({ name: name.trim(), email: email.trim(), password, role });
      }
      navigate("/");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Connexion impossible.");
    } finally {
      setBusy(false);
    }
  };

  if (me) {
    return (
      <div className="screen">
        <PageHeader title="Mon compte" onBack={() => navigate(-1)} />
        <div className="screen-pad">
          <div className="card space-y-2 text-center">
            <span className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-jade/15 text-jade">
              <Icon name="check" size={22} />
            </span>
            <p className="text-[0.95rem] font-bold">Vous etes connecte</p>
            <p className="text-[0.75rem] text-muted">
              {me.user.name} · {me.user.email}
            </p>
            <Button className="w-full" onClick={() => navigate("/profil")}>
              Aller a mon profil
            </Button>
            <Link to="/explorer" className="btn btn-soft w-full">
              Explorer les restaurants
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="screen">
      <PageHeader
        title={mode === "login" ? "Connexion" : "Creation de compte"}
        subtitle="MIHINANA — Antananarivo"
        onBack={() => navigate(-1)}
      />

      <div className="screen-pad space-y-3">
        <div className="flex gap-1.5 rounded-full bg-black/5 p-1 dark:bg-white/10">
          <button
            type="button"
            onClick={() => setMode("login")}
            className={`flex-1 rounded-full py-1.5 text-[0.78rem] font-semibold transition ${
              mode === "login" ? "bg-white text-ink shadow-sm dark:bg-surface-dark dark:text-white" : "text-muted"
            }`}
          >
            Se connecter
          </button>
          <button
            type="button"
            onClick={() => setMode("register")}
            className={`flex-1 rounded-full py-1.5 text-[0.78rem] font-semibold transition ${
              mode === "register" ? "bg-white text-ink shadow-sm dark:bg-surface-dark dark:text-white" : "text-muted"
            }`}
          >
            Creer un compte
          </button>
        </div>

        <div className="card space-y-2">
          {mode === "register" ? (
            <Field label="Nom complet">
              <input
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="Votre nom"
                className="field-input"
              />
            </Field>
          ) : null}
          <Field label="Adresse e-mail">
            <input
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              type="email"
              autoComplete="username"
              placeholder="vous@exemple.mg"
              className="field-input"
            />
          </Field>
          <Field label="Mot de passe" hint="6 caracteres minimum.">
            <input
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              type="password"
              autoComplete={mode === "login" ? "current-password" : "new-password"}
              placeholder="••••••••"
              className="field-input"
            />
          </Field>

          {mode === "register" ? (
            <Field label="Je suis">
              <div className="flex gap-1.5">
                {[
                  { key: "client", label: "Client" },
                  { key: "restaurateur", label: "Restaurateur" },
                ].map((option) => (
                  <button
                    key={option.key}
                    type="button"
                    className={`chip flex-1 justify-center ${role === option.key ? "chip-active" : ""}`}
                    onClick={() => setRole(option.key as "client" | "restaurateur")}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
            </Field>
          ) : null}

          {error ? (
            <p className="rounded-xl bg-danger/10 px-2.5 py-1.5 text-[0.72rem] text-danger">{error}</p>
          ) : null}

          <Button className="w-full" onClick={() => void submit()} disabled={busy}>
            {busy ? "Connexion..." : mode === "login" ? "Se connecter" : "Creer mon compte"}
          </Button>
        </div>

        <div className="card space-y-2">
          <p className="text-[0.78rem] font-bold">Comptes de demonstration</p>
          <p className="text-[0.66rem] text-muted">
            Mot de passe commun : <span className="font-semibold text-body dark:text-slate-200">demo1234</span>
          </p>
          <div className="grid grid-cols-2 gap-1.5">
            {DEMO_ACCOUNTS.map((account) => (
              <button
                key={account.email}
                type="button"
                onClick={() => {
                  setMode("login");
                  setEmail(account.email);
                  setPassword("demo1234");
                  toast(`Identifiants ${account.label} pre-remplis.`, "info");
                }}
                className="rounded-xl bg-white px-2.5 py-2 text-left text-[0.7rem] ring-1 ring-black/5 dark:bg-surface-dark dark:ring-white/10"
              >
                <span className="block font-semibold">{account.label}</span>
                <span className="block truncate text-[0.6rem] text-muted">{account.email}</span>
              </button>
            ))}
          </div>
          <p className="text-[0.62rem] leading-relaxed text-muted">
            Donnees de demonstration. Ne les utilisez pas pour des informations personnelles reelles.
          </p>
        </div>
      </div>
    </div>
  );
}
