/**
 * Traductions minimales FR / MG pour les libelles de navigation et les titres.
 */
export type Lang = "fr" | "mg";

type Entry = { fr: string; mg: string };

const DICTIONARY: Record<string, Entry> = {
  "nav.home": { fr: "Accueil", mg: "Fandraisana" },
  "nav.explore": { fr: "Explorer", mg: "Hikaroka" },
  "nav.community": { fr: "Communaute", mg: "Fiaraha-monina" },
  "nav.orders": { fr: "Commandes", mg: "Baiko" },
  "nav.profile": { fr: "Profil", mg: "Mombamomba" },

  "home.nearby": { fr: "A proximite", mg: "Eto akaiky" },
  "home.search": { fr: "Rechercher un restaurant, un plat...", mg: "Hikaroka trano fisakafoana, sakafo..." },
  "home.map": { fr: "Carte", mg: "Sarintany" },
  "home.list": { fr: "Liste", mg: "Lisitra" },
  "home.recenter": { fr: "Me recentrer", mg: "Hamerina ahy" },
  "home.open": { fr: "Ouvert", mg: "Misokatra" },
  "home.closed": { fr: "Ferme", mg: "Mihidy" },
  "home.viewMenu": { fr: "Voir le menu", mg: "Hijery ny menu" },
  "home.order": { fr: "Commander", mg: "Hanao baiko" },
  "home.restaurants": { fr: "restaurants", mg: "trano fisakafoana" },
  "home.delivery": { fr: "Livraison", mg: "Fandefasana" },
  "home.all": { fr: "Tous", mg: "Rehetra" },

  "explore.title": { fr: "Explorer", mg: "Hikaroka" },
  "explore.budget": { fr: "Ou manger avec mon budget ?", mg: "Aiza no hisakafo amin'ny vola?" },
  "explore.popular": { fr: "Populaires pres de vous", mg: "Malaza eto akaiky" },
  "explore.top": { fr: "Les mieux notes", mg: "Tsara indrindra" },
  "explore.openNow": { fr: "Ouverts maintenant", mg: "Misokatra izao" },
  "explore.new": { fr: "Nouveaux etablissements", mg: "Trano vaovao" },
  "explore.promo": { fr: "En promotion", mg: "Misy fihenam-bidy" },
  "explore.featured": { fr: "Coups de coeur MIHINANA", mg: "Safidin'i MIHINANA" },

  "restaurant.menu": { fr: "Menu", mg: "Menu" },
  "restaurant.presentation": { fr: "Presentation", mg: "Famaritana" },
  "restaurant.reviews": { fr: "Avis", mg: "Hevitra" },
  "restaurant.photos": { fr: "Photos", mg: "Sary" },
  "restaurant.info": { fr: "Informations", mg: "Fampahalalana" },
  "restaurant.favorite": { fr: "Favori", mg: "Tianao" },
  "restaurant.share": { fr: "Partager", mg: "Zarao" },
  "restaurant.route": { fr: "Itineraire", mg: "Lalana" },

  "cart.title": { fr: "Mon panier", mg: "Ny harona" },
  "cart.empty": { fr: "Votre panier est vide", mg: "Foana ny haronao" },
  "cart.total": { fr: "Total", mg: "Fitambarany" },
  "cart.checkout": { fr: "Valider la commande", mg: "Hanamarina ny baiko" },

  "orders.title": { fr: "Mes commandes", mg: "Ny baikoko" },

  "profile.title": { fr: "Profil", mg: "Mombamomba" },

  "auth.login": { fr: "Se connecter", mg: "Hiditra" },
  "auth.register": { fr: "Creer un compte", mg: "Hamorona kaonty" },
  "auth.logout": { fr: "Se deconnecter", mg: "Hivoaka" },

  "settings.language": { fr: "Langue", mg: "Fiteny" },
  "settings.theme": { fr: "Theme", mg: "Loko" },
  "settings.dark": { fr: "Sombre", mg: "Maizina" },
  "settings.light": { fr: "Clair", mg: "Mazava" },
};

export function translate(lang: Lang, key: string): string {
  const entry = DICTIONARY[key];
  if (!entry) return key;
  return entry[lang];
}

export const LANGUAGE_LABEL: Record<Lang, string> = { fr: "Francais", mg: "Malagasy" };
