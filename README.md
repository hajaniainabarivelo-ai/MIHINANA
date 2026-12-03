# MIHINANA — plateforme de découverte de restaurants et de livraison (Antananarivo)

> Application **web d'abord**, conformément à la demande : l'application mobile Flutter
> (client / livreur) n'est pas incluse dans ce livrable. Tout est accessible depuis un
> navigateur, avec une interface pensée mobile.

MIHINANA réunit trois expériences :

1. **Découvrir** les restaurants autour de soi sur une carte interactive.
2. **Partager** ses découvertes avec la communauté.
3. **Commander** et suivre sa livraison.

Marché initial : Madagascar, monnaie **Ariary (Ar)**, interface **français** avec bascule
**malgache**, thème **clair** (par défaut) et **sombre**.

> ⚠️ **Toutes les données affichées sont des données de démonstration.** Les noms des
> restaurants sont fictifs ; les coordonnées désignent de vrais quartiers d'Antananarivo.
> Les fonds de carte proviennent d'OpenStreetMap / CARTO.

---

## 1. Démarrage

Prérequis : [Bun](https://bun.sh) (1.2+). Aucun Node.js n'est nécessaire.

```bash
bun install          # dépendances
bun run seed         # (re)génère la base de démonstration
bun run dev          # API sur :8787 + interface sur :5173
```

Ouvrir ensuite **http://127.0.0.1:5173**.

Production (un seul port, build + API + assets) :

```bash
bun run build
bun run start        # http://127.0.0.1:3000
```

Variables d'environnement supportées :

| Variable       | Défaut                    | Rôle                        |
| -------------- | ------------------------- | --------------------------- |
| `PORT`         | `8787` (dev) / `3000` prod | Port du serveur Bun         |
| `MIHINANA_DB`  | `server/data/mihinana.db` | Chemin de la base SQLite    |

Autres scripts : `bun run dev:api`, `bun run dev:web`, `bun run typecheck`,
`bash scripts/smoke.sh` (vérification de l'API).

---

## 2. Comptes de démonstration

Mot de passe commun : **`demo1234`**

| Espace         | E-mail                    | Accès                                   |
| -------------- | ------------------------- | --------------------------------------- |
| Client         | `aina@mihinana.mg`        | carte, commandes, favoris, avis, profil  |
| Restaurateur   | `resto@mihinana.mg`       | `/console` — Le Tsiky Grill             |
| Administrateur | `admin@mihinana.mg`       | `/admin`                                |
| Livreur        | `livreur@mihinana.mg`     | `/livreur`                              |

La page de connexion propose des boutons qui pré-remplissent ces comptes.

Codes promotionnels de démonstration : `TSIKY10`, `SAKAY20`, `ZEBU15`, `MOFO15`, `CAFE10`,
`MIHINANA5`.

---

## 3. Fonctionnalités livrées

### 3.1 Accueil — la carte (cœur de MIHINANA)

- Carte MapLibre GL + fonds raster OpenStreetMap/CARTO (clair et sombre).
- Demande de géolocalisation, position utilisateur, bouton « Me recentrer ».
- Marqueurs par catégorie (couleur + icône), **regroupement automatique** (clusters)
  avec zoom sur le groupe.
- Fiche flottante en bas d'écran : photo, nom, note, nombre d'avis, cuisine, prix moyen,
  distance, frais et délai de livraison, statut ouvert/fermé, boutons « Voir le menu » et
  « Commander ».
- Recherche plein texte, filtres catégorie / ouvert maintenant / budget / tri, bascule
  carte / liste, panneau « À proximité » avec les restaurants les plus proches.

### 3.2 Explorer

- Recherche par nom, plat, cuisine, quartier (côté serveur).
- Catégories : fast-food, street food, cuisine malgache, pizzeria, burger, sushi,
  traditionnel, pâtisserie, café, snack.
- **« Où manger avec mon budget ? »** : 5 000 / 10 000 / 20 000 / 30 000 Ar ou budget
  personnalisé.
- Sections : populaires, mieux notés, ouverts, promotions, nouveaux, coups de cœur.

### 3.3 Fiche restaurant

Galerie de photos, note, statut, horaires du jour, adresse et distance, frais/délai de
livraison, description, itinéraire OpenStreetMap, appel, partage (Web Share / copie de
lien), favoris, bannière promotionnelle, onglets **Menu / Avis / Infos**.
Menu avec catégories, photos, prix en Ar, options payantes, disponibilité et temps de
préparation. Ajout d'avis noté (1–5) et liste des avis.

### 3.4 Communauté

Fil, abonnements et publications personnelles ; publication avec texte, photo
(démonstration) et restaurant associé ; likes, commentaires, classement des
contributeurs, bouton suivre. Modération : l'administration (ou le restaurateur
concerné) peut masquer un avis ; les avis masqués sont exclus de la note.

### 3.5 Panier et commande

Panier persistant (localStorage), un seul restaurant par commande (confirmation si
changement), quantités, options, instructions, adresses enregistrées (CRUD), code
promotionnel validé côté serveur, choix du paiement (livraison, MVola, Orange Money,
Airtel Money), calcul sous-total / livraison / réduction / total, création de commande
avec recalcul des prix côté serveur.

### 3.6 Commandes et suivi

Liste filtrée (en cours / terminées / annulées) adaptée au rôle, détail avec avancement
(En attente → Acceptée → En préparation → Prête → Récupérée → En livraison → Livrée),
livreur éventuel, articles, totaux, paiement, adresse, lien carte, annulation client
possible tant que la commande est en attente.

### 3.7 Profil

Informations modifiables (nom, téléphone, ville), adresses, favoris, statistiques,
moyens de paiement (paiement à la livraison actif, mobiles « à connecter »), langue FR/MG,
thème clair/sombre, rappel de sécurité de session et déconnexion.

### 3.8 Espace restaurateur (`/console`)

Création d'établissement (statut « à vérifier »), tableau de bord (commandes, chiffre
d'affaires, panier moyen, note), gestion des commandes (accepter, en préparation, prête,
refuser), gestion du menu (catégories, plats, prix, disponibilité, suppression),
promotions (création, activation/désactivation), édition de la fiche et des horaires.

### 3.9 Administration (`/admin`)

Statistiques globales (utilisateurs, restaurants, livreurs, commandes, volume livré,
commission estimée 10 %, annulations), validation des établissements (non vérifié / à
vérifier / vérifié / fermé), vérification des livreurs, gestion des rôles, modération des
avis, suivi des commandes, promotions de la plateforme.

### 3.10 Espace livreur (`/livreur`)

Disponibilité, commandes prêtes à récupérer, avancement de la livraison, itinéraire,
livraisons et gains estimés.

---

## 4. Architecture

```
mihinana/
  shared/types.ts          types partagés client ↔ serveur
  server/
    index.ts               serveur Bun (API + dist en production)
    api.ts                 routes /api/v1 + règles métier
    db.ts                  SQLite (bun:sqlite) + schéma
    seed.ts                données de démonstration + CLI `bun run seed`
    auth.ts                sessions (cookie HttpOnly), Argon2id, rôles
  src/
    pages/                 Accueil, Explorer, Restaurant, Communauté, Commandes,
                           Panier, Profil, Connexion, Console, Admin, Livreur
    components/            design system, carte MapLibre, cartes restaurant
    context/AppContext.tsx session, panier, thème, langue, notifications
    lib/                   client API typé, formatage, i18n, hooks
  public/images/           6 visuels culinaires générés pour la démonstration
```

**Choix techniques**

- Front : React 18 + TypeScript + Vite + React Router + Tailwind (charte de la mission).
- Carte : MapLibre GL JS, fonds raster CARTO/OSM, marqueurs DOM et clustering maison
  (aucun service propriétaire, fournisseur remplaçable).
- Backend : Bun HTTP natif + **SQLite** via `bun:sqlite` (WAL, clés étrangères),
  migrations idempotentes au démarrage.
- Authentification : sessions serveur + cookie `HttpOnly` `SameSite=Lax`, mots de passe
  hachés en **Argon2id** (`Bun.password`).
- Aucune dépendance native, aucun secret dans le code ou le client.

---

## 5. API REST (`/api/v1`)

| Méthode | Route | Description |
| --- | --- | --- |
| POST | `/auth/register` | Créer un compte (client ou restaurateur) |
| POST | `/auth/login` / `/auth/logout` | Session |
| GET | `/me` · PATCH `/me` | Profil, langue, thème |
| GET | `/restaurants` | Liste (q, category, open, budget, sort, lat, lng, mine) |
| GET | `/restaurants/:slug` | Fiche + menu + avis |
| POST | `/restaurants` | Créer son établissement (restaurateur) |
| PATCH | `/restaurants/:slug` | Éditer (propriétaire ou admin) |
| POST | `/restaurants/:slug/favorite` | Basculer un favori |
| POST | `/restaurants/:slug/reviews` | Publier un avis |
| PATCH | `/reviews/:id` | Masquer / republier (propriétaire, admin) |
| POST | `/restaurants/:slug/menu/categories` · `.../menu/items` | Gérer la carte |
| PATCH/DELETE | `/menu/items/:id` | Modifier / supprimer un plat |
| GET | `/feed` · POST `/posts` · POST `/posts/:id/like` · POST `/posts/:id/comments` | Communauté |
| POST | `/users/:id/follow` · GET `/contributors` | Abonnements, classement |
| GET/POST | `/addresses` · DELETE `/addresses/:id` | Adresses |
| POST | `/promotions/validate` | Valider un code |
| GET/POST | `/orders` · GET `/orders/:code` · PATCH `/orders/:id/status` | Commandes |
| GET | `/console` · POST `/console/promotions` · PATCH `/console/promotions/:id` | Espace restaurateur |
| GET | `/admin/overview` · PATCH `/admin/users/:id` · `/admin/restaurants/:id/status` · `/admin/couriers/:id` | Administration |
| PATCH | `/courier` · GET `/courier/stats` | Espace livreur |

Règles principales :

- Le **serveur** recalcule les prix, les réductions et le total à partir de la base ;
- Les transitions de commande sont contrôlées par rôle et par état ;
- Un seul restaurant géré par restaurateur ; un seul établissement par compte ;
- Les avis masqués n'entrent pas dans la note moyenne.

---

## 6. Sécurité et qualité

- Mots de passe Argon2id, sessions expirables (30 jours), cookie `HttpOnly`.
- Contrôles d'accès par rôle sur chaque mutation (restaurant, menu, commande, admin).
- Requêtes SQL exclusivement paramétrées.
- Toutes les entrées sont validées et bornées (prix, quantités, notes, statuts).
- Journaux serveur des erreurs d'API, messages d'erreur non techniques au client.
- `tsc --noEmit` et build de production vérifiés ; script `scripts/smoke.sh` pour l'API.

---

## 7. Limites assumées (pas de fausse promesse)

- **Aucune application mobile Flutter** dans ce livrable (demandé explicitement :
  « sans le mobile app d'abord »). Le livreur et le restaurateur utilisent le web.
- **Paiements mobiles non intégrés** : MVola, Orange Money et Airtel Money sont
  sélectionnables et enregistrés sur la commande, mais la confirmation automatique
  exige les API marchandes officielles (clés, webhooks, conformité). Le paiement à la
  livraison reste le seul flux réellement opérationnel.
- **Suivi GPS temps réel non implémenté** : la commande expose le livreur et
  l'itinéraire, mais aucune position n'est transmise en continu. Le partage de position
  n'aura lieu que pendant une livraison active, avec les utilisateurs autorisés.
- **Données de démonstration** : photos générées, restaurants fictifs, coordonnées
  approximatives. Les données OpenStreetMap ne contiennent pas tous les établissements
  réels ; l'import automatique via Overpass n'est pas encore branché.
- **Facturation / commission** : estimée dans le tableau de bord, sans encaissement réel.
- **Pas de notifications push / e-mail** : les notifications sont internes à l'interface.
- Les cartes dépendent du réseau (tuiles OSM/CARTO) et de la politique d'usage de ces
  services.

## 8. Prochaines étapes recommandées

1. Applications Flutter client et livreur sur la même API `/api/v1`.
2. Intégration marchande MVola / Orange Money / Airtel Money (webhooks + réconciliation).
3. PostGIS + OSRM pour le calcul d'itinéraires et l'affectation automatique des livreurs.
4. Import OpenStreetMap via Overpass, déduplication et modération des contributions.
5. Envoi de photos, notifications push (FCM) et suivi GPS temps réel.
