/**
 * Donnees de DEMONSTRATION de MIHINANA.
 * Tous les etablissements, utilisateurs, avis et publications de ce fichier sont
 * fictifs et servent uniquement a illustrer l'application. Les coordonnees
 * designent de vrais quartiers d'Antananarivo mais les restaurants n'y existent pas.
 */
import { db, nowIso, one, run } from "./db";
import { hashPassword } from "./auth";
import type { GallerySection, MenuOption } from "../shared/types";

const DEMO_PASSWORD = "demo1234";

type SeedItem = {
  name: string;
  description: string;
  price: number;
  prepMin?: number;
  options?: MenuOption[];
  photo?: string;
};

type SeedGroup = { name: string; items: SeedItem[] };

type SeedRestaurant = {
  slug: string;
  name: string;
  description: string;
  category: string;
  cuisine: string;
  phone: string;
  address: string;
  lat: number;
  lng: number;
  priceLevel: number;
  avgPrice: number;
  deliveryFee: number;
  deliveryMin: number;
  deliveryMax: number;
  rating: number;
  reviewsCount: number;
  hours: { days: number[]; open: string; close: string };
  photos: string[];
  status: "non_verifie" | "a_verifier" | "verifie" | "ferme";
  featured: boolean;
  promo: string | null;
  ownerEmail?: string;
  menu: SeedGroup[];
};

const ALL_DAYS = [0, 1, 2, 3, 4, 5, 6];
const WEEK = [1, 2, 3, 4, 5, 6];

const FOOD_IMAGES = [
  "/images/food-1.jpg",
  "/images/food-2.jpg",
  "/images/food-3.jpg",
  "/images/food-4.jpg",
  "/images/food-5.jpg",
  "/images/food-6.jpg",
  "/images/dish-grill.jpg",
  "/images/dish-burger.jpg",
  "/images/dish-sushi.jpg",
  "/images/dish-pizza.jpg",
  "/images/dish-mofo.jpg",
  "/images/dish-zebu.jpg",
  "/images/dish-ravitoto.jpg",
  "/images/dish-samosa.jpg",
  "/images/dish-coffee.jpg",
  "/images/dish-tacos.jpg",
  "/images/dish-wok.jpg",
  "/images/dish-pastry.jpg",
  "/images/dish-tsakitsaky.jpg",
];
const PHOTO_COUNT = 6;
const photo = (n: number) => `/images/food-${((n - 1) % PHOTO_COUNT) + 1}.jpg`;

/** Chaque fiche a sa propre couverture pour eviter les doublons visuels. */
const COVERS: Record<string, string> = {
  "le-tsiky-grill": "/images/dish-grill.jpg",
  "mofo-et-miel": "/images/dish-mofo.jpg",
  "sakay-burger": "/images/dish-burger.jpg",
  "vary-aminanana": "/images/venue-traditional.jpg",
  "pizza-tana": "/images/dish-pizza.jpg",
  "sushi-aro": "/images/dish-sushi.jpg",
  "koba-cafe": "/images/venue-cafe.jpg",
  "chez-naina": "/images/interior-1.jpg",
  "ravitoto-house": "/images/dish-ravitoto.jpg",
  "samosa-corner": "/images/dish-samosa.jpg",
  "grillades-du-zebu": "/images/terrace-1.jpg",
  "lalana-cafe": "/images/venue-exterior.jpg",
  "maki-patisserie": "/images/dish-pastry.jpg",
  "ambohi-tacos": "/images/dish-tacos.jpg",
  "gasy-wok": "/images/dish-wok.jpg",
  "tsakitsaky-express": "/images/dish-tsakitsaky.jpg",
};

/** Chaque fiche melange vues du lieu et plats signatures, sans repeter la couverture. */
const PHOTO_SETS: Record<string, string[]> = {
  "le-tsiky-grill": ["dish-grill", "venue-grill", "food-1", "dish-zebu", "terrace-1"],
  "mofo-et-miel": ["dish-mofo", "food-6", "venue-cafe", "food-2", "interior-1"],
  "sakay-burger": ["dish-burger", "venue-burger", "food-3", "food-4", "spot-1"],
  "vary-aminanana": ["venue-traditional", "dish-ravitoto", "interior-1", "food-2", "venue-grill"],
  "pizza-tana": ["dish-pizza", "venue-pizza", "food-4", "terrace-1", "food-1"],
  "sushi-aro": ["dish-sushi", "venue-sushi", "rooftop-1", "food-5", "spot-1"],
  "koba-cafe": ["venue-cafe", "dish-coffee", "food-6", "interior-2", "food-2"],
  "chez-naina": ["interior-1", "dish-ravitoto", "venue-traditional", "food-2", "terrace-1"],
  "ravitoto-house": ["dish-ravitoto", "venue-traditional", "interior-2", "food-2", "dish-zebu"],
  "samosa-corner": ["dish-samosa", "dish-tsakitsaky", "food-3", "food-1", "spot-1"],
  "grillades-du-zebu": ["terrace-1", "dish-zebu", "venue-grill", "food-5", "food-1"],
  "lalana-cafe": ["venue-exterior", "dish-coffee", "interior-2", "food-6", "spot-1"],
  "maki-patisserie": ["dish-pastry", "food-6", "venue-cafe", "interior-2", "dish-coffee"],
  "ambohi-tacos": ["dish-tacos", "food-3", "venue-burger", "food-4", "food-1"],
  "gasy-wok": ["dish-wok", "food-5", "venue-grill", "food-3", "food-1"],
  "tsakitsaky-express": ["dish-tsakitsaky", "dish-grill", "food-1", "food-3", "spot-1"],
};
const photosFor = (slug: string): string[] =>
  (PHOTO_SETS[slug] ?? []).map((name) => `/images/${name}.jpg`);

const RESTAURANTS: SeedRestaurant[] = [
  {
    slug: "le-tsiky-grill",
    name: "Le Tsiky Grill",
    description:
      "Grillades au feu de bois et recettes malgaches revisitees, dans une cour ombragee d'Analakely. Specialite de poulet marine au sakay.",
    category: "Cuisine malgache",
    cuisine: "Grillades malgaches",
    phone: "+261 34 11 222 33",
    address: "Rue Rainitovo, Analakely, Antananarivo",
    lat: -18.9072,
    lng: 47.5261,
    priceLevel: 3,
    avgPrice: 14000,
    deliveryFee: 2500,
    deliveryMin: 20,
    deliveryMax: 35,
    rating: 4.7,
    reviewsCount: 312,
    hours: { days: WEEK, open: "11:00", close: "22:00" },
    photos: ["/images/dish-grill.jpg", photo(3), photo(5)],
    status: "verifie",
    featured: true,
    promo: "TSIKY10",
    ownerEmail: "resto@mihinana.mg",
    menu: [
      {
        name: "Grillades",
        items: [
          {
            name: "Poulet grille au sakay",
            description: "Poulet marine, grille au feu de bois, sakay maison et salade de crudites.",
            price: 12000,
            prepMin: 25,
            photo: "/images/dish-grill.jpg",
            options: [
              {
                name: "Accompagnement",
                choices: [
                  { label: "Riz blanc", extra: 0 },
                  { label: "Frites", extra: 2000 },
                  { label: "Vary amin'anana", extra: 1500 },
                ],
              },
            ],
          },
          {
            name: "Zebu grille",
            description: "Piece de zebu fondante, cuisson a la braise, sauce poivre vert.",
            price: 16000,
            prepMin: 30,
            photo: "/images/dish-zebu.jpg",
            options: [
              {
                name: "Cuisson",
                choices: [
                  { label: "Saignant", extra: 0 },
                  { label: "A point", extra: 0 },
                  { label: "Bien cuit", extra: 0 },
                ],
              },
            ],
          },
          {
            name: "Brochettes de zebu (x3)",
            description: "Trois brochettes marinees aux epices locales, servies avec sakay.",
            price: 9000,
            prepMin: 20,
          },
        ],
      },
      {
        name: "Boissons",
        items: [
          { name: "Ranon'ampango", description: "Boisson traditionnelle de riz grille.", price: 2000, prepMin: 5 },
          { name: "Soda frais 33cl", description: "Au choix, servi bien frais.", price: 2500, prepMin: 5 },
        ],
      },
    ],
  },
  {
    slug: "mofo-et-miel",
    name: "Mofo & Miel",
    description:
      "Le coin street food du matin : mofo gasy dore au miel de l'Itasy, the a la citronnelle et koba prepare chaque aube.",
    category: "Street food",
    cuisine: "Pett-dejeuner malgache",
    phone: "+261 33 45 678 12",
    address: "Avenue de l'Independance, Tsaralalana, Antananarivo",
    lat: -18.9058,
    lng: 47.5214,
    priceLevel: 1,
    avgPrice: 6000,
    deliveryFee: 1500,
    deliveryMin: 10,
    deliveryMax: 20,
    rating: 4.8,
    reviewsCount: 198,
    hours: { days: ALL_DAYS, open: "06:30", close: "18:00" },
    photos: ["/images/dish-mofo.jpg", photo(6)],
    status: "verifie",
    featured: true,
    promo: "MOFO15",
    menu: [
      {
        name: "Le matin",
        items: [
          { name: "Mofo gasy au miel", description: "Quatre mofo dore au miel de l'Itasy, servis chauds.", price: 2500, prepMin: 8, photo: "/images/dish-mofo.jpg" },
          { name: "Mofo baolina (6)", description: "Beignets de riz croustillants, sucre glace.", price: 3000, prepMin: 10 },
          { name: "Koba", description: "Gateau de riz, arachide et banane, cuit lentement.", price: 4000, prepMin: 5 },
        ],
      },
      {
        name: "Boissons",
        items: [
          { name: "The a la citronnelle", description: "Infusion maison, sucre ou nature.", price: 1500, prepMin: 5 },
        ],
      },
    ],
  },
  {
    slug: "sakay-burger",
    name: "Sakay Burger",
    description:
      "Burgers genereux au pain brioche, sauces maison et frites fraiches. Le rendez-vous des accros du piment d'Ankorondrano.",
    category: "Burger",
    cuisine: "Burgers & frites",
    phone: "+261 32 07 890 45",
    address: "Route d'Andraharo, Ankorondrano, Antananarivo",
    lat: -18.8859,
    lng: 47.5174,
    priceLevel: 2,
    avgPrice: 16000,
    deliveryFee: 3000,
    deliveryMin: 25,
    deliveryMax: 40,
    rating: 4.5,
    reviewsCount: 421,
    hours: { days: ALL_DAYS, open: "11:00", close: "22:30" },
    photos: ["/images/dish-burger.jpg", photo(5)],
    status: "verifie",
    featured: true,
    promo: "SAKAY20",
    menu: [
      {
        name: "Burgers",
        items: [
          {
            name: "Sakay Burger",
            description: "Steak de zebu, cheddar, oignons grilles et sauce sakay maison.",
            price: 15000,
            prepMin: 20,
            photo: "/images/dish-burger.jpg",
            options: [
              {
                name: "Taille",
                choices: [
                  { label: "Simple", extra: 0 },
                  { label: "Double", extra: 5000 },
                ],
              },
              {
                name: "Sauce",
                choices: [
                  { label: "Sakay", extra: 0 },
                  { label: "Ketchup", extra: 0 },
                  { label: "Mayonnaise", extra: 0 },
                ],
              },
            ],
          },
          {
            name: "Poulet croustillant",
            description: "Filet de poulet pané, coleslaw, sauce miel-moutarde.",
            price: 13000,
            prepMin: 20,
          },
        ],
      },
      {
        name: "A cote",
        items: [
          {
            name: "Frites maison",
            description: "Pommes de terre fraiches coupees a la main.",
            price: 6000,
            prepMin: 12,
            options: [
              {
                name: "Supplements",
                choices: [
                  { label: "Nature", extra: 0 },
                  { label: "Fromage", extra: 1500 },
                  { label: "Sauce sakay", extra: 500 },
                ],
              },
            ],
          },
          { name: "Milkshake vanille", description: "Glace vanille, lait frais, chantilly.", price: 7000, prepMin: 8 },
        ],
      },
    ],
  },
  {
    slug: "vary-aminanana",
    name: "Vary Amin'anana",
    description:
      "La maison du vary amin'anana, ce plat malgache aux herbes et au porc. Recettes de famille depuis trois generations.",
    category: "Restaurant traditionnel",
    cuisine: "Cuisine malgache",
    phone: "+261 34 55 121 88",
    address: "Rue Vittori, Isoraka, Antananarivo",
    lat: -18.9006,
    lng: 47.5265,
    priceLevel: 2,
    avgPrice: 9500,
    deliveryFee: 2000,
    deliveryMin: 20,
    deliveryMax: 35,
    rating: 4.6,
    reviewsCount: 264,
    hours: { days: WEEK, open: "11:30", close: "21:00" },
    photos: [photo(4), photo(1)],
    status: "verifie",
    featured: true,
    promo: null,
    menu: [
      {
        name: "Les classiques",
        items: [
          {
            name: "Vary amin'anana",
            description: "Riz aux herbes, anana, viande au choix, sakay.",
            price: 8000,
            prepMin: 20,
            photo: photo(4),
            options: [
              {
                name: "Viande",
                choices: [
                  { label: "Poulet", extra: 3000 },
                  { label: "Zebu", extra: 4000 },
                  { label: "Poisson", extra: 2500 },
                ],
              },
            ],
          },
          { name: "Ravitoto sy henakisoa", description: "Feuilles de manioc pilees, porc tendre, riz blanc.", price: 10000, prepMin: 25, photo: "/images/dish-ravitoto.jpg" },
          { name: "Tsakitsaky (6 pieces)", description: "Bouchons dores, patate douce, poulet.", price: 3000, prepMin: 10 },
        ],
      },
    ],
  },
  {
    slug: "pizza-tana",
    name: "Pizza Tana",
    description:
      "Pizzas au feu de bois, pate maturée 48h et produits frais des marches d'Ivandry. Livraison en boite isotherme.",
    category: "Pizzeria",
    cuisine: "Pizzas & pates",
    phone: "+261 33 88 902 10",
    address: "Rue Theodule Rabeony, Ivandry, Antananarivo",
    lat: -18.8796,
    lng: 47.522,
    priceLevel: 3,
    avgPrice: 18000,
    deliveryFee: 3500,
    deliveryMin: 30,
    deliveryMax: 45,
    rating: 4.4,
    reviewsCount: 156,
    hours: { days: WEEK, open: "11:00", close: "22:00" },
    photos: ["/images/dish-pizza.jpg", photo(5)],
    status: "verifie",
    featured: false,
    promo: null,
    menu: [
      {
        name: "Pizzas",
        items: [
          {
            name: "Pizza Margherita",
            description: "Sauce tomate, mozzarella, basilic frais.",
            price: 17000,
            prepMin: 25,
            photo: "/images/dish-pizza.jpg",
            options: [
              {
                name: "Taille",
                choices: [
                  { label: "Moyenne", extra: 0 },
                  { label: "Grande", extra: 6000 },
                ],
              },
            ],
          },
          {
            name: "Pizza sakay",
            description: "Poulet, sakay, poivrons, mozzarella.",
            price: 19000,
            prepMin: 25,
            options: [
              {
                name: "Taille",
                choices: [
                  { label: "Moyenne", extra: 0 },
                  { label: "Grande", extra: 6000 },
                ],
              },
            ],
          },
          { name: "Pates carbonara", description: "Spaghetti, lardons, parmesan, jaune d'oeuf.", price: 16000, prepMin: 22 },
        ],
      },
    ],
  },
  {
    slug: "sushi-aro",
    name: "Sushi Aro",
    description:
      "Plateaux de sushi et de maki prepares a la commande. Une adresse calme d'Ivandry, specialite de poissons du jour.",
    category: "Sushi",
    cuisine: "Japonaise",
    phone: "+261 34 90 445 11",
    address: "Boulevard de l'Europe, Ivandry, Antananarivo",
    lat: -18.8781,
    lng: 47.5192,
    priceLevel: 4,
    avgPrice: 26000,
    deliveryFee: 4000,
    deliveryMin: 35,
    deliveryMax: 50,
    rating: 4.3,
    reviewsCount: 88,
    hours: { days: [2, 3, 4, 5, 6, 0], open: "12:00", close: "21:30" },
    photos: ["/images/dish-sushi.jpg", photo(5)],
    status: "verifie",
    featured: false,
    promo: null,
    menu: [
      {
        name: "Plateaux",
        items: [
          { name: "Plateau 12 pieces", description: "Assortiment de maki, nigiri et california.", price: 26000, prepMin: 25, photo: "/images/dish-sushi.jpg" },
          { name: "California roll (8)", description: "Surimi, avocat, concombre, sesame.", price: 15000, prepMin: 18 },
          { name: "Soupe miso", description: "Bouillon miso, tofu, algues wakame.", price: 5000, prepMin: 8 },
        ],
      },
    ],
  },
  {
    slug: "koba-cafe",
    name: "Koba Cafe",
    description:
      "Cafe de specialite et patisseries maison a deux pas de l'avenue de l'Independance. Terrasse ombragee, wifi et brunch le dimanche.",
    category: "Cafe",
    cuisine: "Cafe & patisserie",
    phone: "+261 32 12 004 77",
    address: "Rue de la Reine, Antaninarenina, Antananarivo",
    lat: -18.9048,
    lng: 47.5244,
    priceLevel: 2,
    avgPrice: 7000,
    deliveryFee: 1500,
    deliveryMin: 15,
    deliveryMax: 25,
    rating: 4.7,
    reviewsCount: 342,
    hours: { days: ALL_DAYS, open: "07:00", close: "19:00" },
    photos: [photo(6), photo(2)],
    status: "verifie",
    featured: true,
    promo: "CAFE10",
    menu: [
      {
        name: "Boissons chaudes",
        items: [
          { name: "Cafe filtre", description: "Arabica torrefie localement, 25cl.", price: 2500, prepMin: 5 },
          { name: "Cappuccino", description: "Double espresso, lait mousseux.", price: 5500, prepMin: 6, photo: "/images/dish-coffee.jpg" },
        ],
      },
      {
        name: "Patisseries",
        items: [
          { name: "Croissant au beurre", description: "Feuilletage maison, cuit le matin.", price: 4000, prepMin: 5 },
          { name: "Koba cheesecake", description: "Cheesecake au koba et miel de l'Itasy.", price: 8000, prepMin: 5, photo: photo(6) },
        ],
      },
    ],
  },
  {
    slug: "chez-naina",
    name: "Chez Naina",
    description:
      "Table familiale d'Ambatomena : romazava, ravitoto et plats du jour a prix doux, servis dans une salle simple et chaleureuse.",
    category: "Cuisine malgache",
    cuisine: "Cuisine de famille",
    phone: "+261 33 27 880 90",
    address: "Lalana Ranaivo, Ambatomena, Antananarivo",
    lat: -18.9018,
    lng: 47.5142,
    priceLevel: 2,
    avgPrice: 11000,
    deliveryFee: 2000,
    deliveryMin: 20,
    deliveryMax: 35,
    rating: 4.6,
    reviewsCount: 271,
    hours: { days: WEEK, open: "11:00", close: "20:30" },
    photos: [photo(4), photo(1)],
    status: "verifie",
    featured: false,
    promo: null,
    menu: [
      {
        name: "Plats du jour",
        items: [
          { name: "Romazava", description: "Bouillon de viande aux bredes malgaches, riz blanc.", price: 11000, prepMin: 25, photo: photo(4) },
          { name: "Ravitoto", description: "Feuilles de manioc, porc, riz.", price: 10000, prepMin: 25 },
          { name: "Vary sy henakisoa", description: "Riz, porc saute, legumes de saison.", price: 12000, prepMin: 25 },
          { name: "Ranon'ampango", description: "Boisson de riz grille, servie chaude.", price: 1500, prepMin: 5 },
        ],
      },
    ],
  },
  {
    slug: "ravitoto-house",
    name: "Ravitoto House",
    description:
      "Cantine de quartier d'Andravoahangy, specialisee en ravitoto et mofo gasy. Service rapide, portions genereuses.",
    category: "Cuisine malgache",
    cuisine: "Cantine malgache",
    phone: "+261 34 66 210 30",
    address: "Rue Andriamanelo, Andravoahangy, Antananarivo",
    lat: -18.8968,
    lng: 47.5292,
    priceLevel: 1,
    avgPrice: 8500,
    deliveryFee: 2000,
    deliveryMin: 20,
    deliveryMax: 30,
    rating: 4.2,
    reviewsCount: 143,
    hours: { days: [0, 2, 3, 4, 5, 6], open: "10:30", close: "20:00" },
    photos: [photo(4), photo(2)],
    status: "verifie",
    featured: false,
    promo: null,
    menu: [
      {
        name: "Cantine",
        items: [
          { name: "Ravitoto", description: "Feuilles de manioc pilees, porc, riz blanc.", price: 9000, prepMin: 22, photo: "/images/dish-ravitoto.jpg" },
          { name: "Mofo gasy (4)", description: "Servis chauds avec miel ou sucre.", price: 2500, prepMin: 10 },
        ],
      },
    ],
  },
  {
    slug: "samosa-corner",
    name: "Samosa Corner",
    description:
      "Le royaume du samosa et des nems aux 67 Ha. Preparation minute, prix mini, ouvert jusqu'a tard.",
    category: "Snack",
    cuisine: "Snacks",
    phone: "+261 32 44 700 12",
    address: "Lalana Rainibetsimisaraka, 67 Ha, Antananarivo",
    lat: -18.9162,
    lng: 47.5158,
    priceLevel: 1,
    avgPrice: 3500,
    deliveryFee: 1000,
    deliveryMin: 10,
    deliveryMax: 20,
    rating: 4.5,
    reviewsCount: 512,
    hours: { days: ALL_DAYS, open: "08:00", close: "23:00" },
    photos: [photo(7), photo(3)],
    status: "verifie",
    featured: false,
    promo: null,
    menu: [
      {
        name: "Snacks",
        items: [
          { name: "Samosa (4 pieces)", description: "Poulet ou legumes, pate croustillante.", price: 3000, prepMin: 8, photo: "/images/dish-samosa.jpg" },
          { name: "Nems au poulet (3)", description: "Sauce nuoc-mam maison.", price: 4500, prepMin: 10 },
          { name: "Jus de maracuja", description: "Fruit frais presse, sans sucre ajoute.", price: 2500, prepMin: 5 },
        ],
      },
    ],
  },
  {
    slug: "grillades-du-zebu",
    name: "Grillades du Zebu",
    description:
      "Cote de zebu maturée et grillee a la braise, dans une ambiance conviviale d'Andraharo. La meilleure table du quartier pour les amateurs de viande.",
    category: "Fast-food",
    cuisine: "Grillades",
    phone: "+261 34 20 555 60",
    address: "Rue des Arcades, Andraharo, Antananarivo",
    lat: -18.8791,
    lng: 47.5291,
    priceLevel: 3,
    avgPrice: 22000,
    deliveryFee: 3500,
    deliveryMin: 30,
    deliveryMax: 45,
    rating: 4.8,
    reviewsCount: 388,
    hours: { days: WEEK, open: "12:00", close: "22:30" },
    photos: [photo(5), photo(1)],
    status: "verifie",
    featured: true,
    promo: "ZEBU15",
    menu: [
      {
        name: "Braises",
        items: [
          {
            name: "Cote de zebu",
            description: "500g de cote maturée, sel de voatsiperifery, frites.",
            price: 24000,
            prepMin: 30,
            photo: photo(5),
            options: [
              {
                name: "Cuisson",
                choices: [
                  { label: "Saignant", extra: 0 },
                  { label: "A point", extra: 0 },
                  { label: "Bien cuit", extra: 0 },
                ],
              },
            ],
          },
          { name: "Brochettes mixtes (6)", description: "Zebu, poulet, legumes grilles.", price: 18000, prepMin: 25 },
          { name: "Frites", description: "Frites maison croustillantes.", price: 5000, prepMin: 10 },
        ],
      },
    ],
  },
  {
    slug: "lalana-cafe",
    name: "Lalana Cafe",
    description:
      "Petit cafe de Faravohitra, en face du marche. Expresso serre, thes parfumes et beignets du matin.",
    category: "Cafe",
    cuisine: "Cafe",
    phone: "+261 33 31 448 62",
    address: "Rue Joseph Ravoahangy, Faravohitra, Antananarivo",
    lat: -18.9082,
    lng: 47.5172,
    priceLevel: 1,
    avgPrice: 6500,
    deliveryFee: 1500,
    deliveryMin: 15,
    deliveryMax: 25,
    rating: 4.3,
    reviewsCount: 96,
    hours: { days: ALL_DAYS, open: "06:30", close: "18:30" },
    photos: [photo(6), photo(2)],
    status: "verifie",
    featured: false,
    promo: null,
    menu: [
      {
        name: "Comptoir",
        items: [
          { name: "Expresso", description: "Cafe serre, torrefaction locale.", price: 2500, prepMin: 4 },
          { name: "The nature", description: "The noir ou vert, au choix.", price: 3000, prepMin: 5 },
          { name: "Beignets (4)", description: "Beignets dores, sucre vanille.", price: 3500, prepMin: 8 },
        ],
      },
    ],
  },
  {
    slug: "maki-patisserie",
    name: "Maki Patisserie",
    description:
      "Patisserie francaise d'Ankadifotsy : mille-feuille, eclairs et tartes au coco prepares chaque matin par une equipe passionnee.",
    category: "Patisserie",
    cuisine: "Patisserie francaise",
    phone: "+261 32 09 310 24",
    address: "Rue Rabearivelo, Ankadifotsy, Antananarivo",
    lat: -18.8981,
    lng: 47.5208,
    priceLevel: 2,
    avgPrice: 6500,
    deliveryFee: 2000,
    deliveryMin: 20,
    deliveryMax: 30,
    rating: 4.8,
    reviewsCount: 205,
    hours: { days: WEEK, open: "08:00", close: "19:00" },
    photos: [photo(6), photo(9)],
    status: "verifie",
    featured: true,
    promo: null,
    menu: [
      {
        name: "Vitrine",
        items: [
          { name: "Mille-feuille", description: "Pate feuilletee, creme vanille, glaçage caramel.", price: 8000, prepMin: 5, photo: photo(6) },
          { name: "Eclair au chocolat", description: "Pate a choux, creme chocolat, fondant.", price: 5000, prepMin: 5 },
          { name: "Tarte coco", description: "Coco rapée, creme vanille, pate sablee.", price: 6000, prepMin: 5 },
        ],
      },
    ],
  },
  {
    slug: "ambohi-tacos",
    name: "Ambohi Tacos",
    description:
      "Tacos recus avec frites maison et sauces au choix, ouverts jusqu'a tard pres du campus d'Ambohipo.",
    category: "Fast-food",
    cuisine: "Tacos & snack",
    phone: "+261 34 78 619 05",
    address: "Route d'Ambohipo, Ambohipo, Antananarivo",
    lat: -18.9252,
    lng: 47.5091,
    priceLevel: 1,
    avgPrice: 6000,
    deliveryFee: 2000,
    deliveryMin: 20,
    deliveryMax: 35,
    rating: 4.1,
    reviewsCount: 74,
    hours: { days: ALL_DAYS, open: "10:00", close: "23:00" },
    photos: [photo(3), photo(7)],
    status: "a_verifier",
    featured: false,
    promo: null,
    menu: [
      {
        name: "Tacos",
        items: [
          { name: "Tacos poulet", description: "Galette, poulet, frites, sauce fromagere.", price: 7000, prepMin: 15 },
          { name: "Tacos zebu", description: "Galette, zebu, frites, sauce au choix.", price: 8000, prepMin: 15 },
        ],
      },
    ],
  },
  {
    slug: "gasy-wok",
    name: "Gasy Wok",
    description:
      "Fusion malgache-asiatique a Ampandrana : wok de legumes du marche, riz saute et sauces maison.",
    category: "Restaurant traditionnel",
    cuisine: "Fusion malgache",
    phone: "+261 33 50 224 19",
    address: "Rue Rakotoharimalala, Ampandrana, Antananarivo",
    lat: -18.895,
    lng: 47.5175,
    priceLevel: 3,
    avgPrice: 20000,
    deliveryFee: 3000,
    deliveryMin: 30,
    deliveryMax: 45,
    rating: 4.4,
    reviewsCount: 61,
    hours: { days: WEEK, open: "11:30", close: "21:30" },
    photos: [photo(9), photo(8)],
    status: "a_verifier",
    featured: false,
    promo: null,
    menu: [
      {
        name: "Woks",
        items: [
          { name: "Wok de legumes", description: "Legumes de saison, nouilles de riz, soja.", price: 15000, prepMin: 18 },
          { name: "Wok de zebu", description: "Zebu, poivrons, sauce soja-sakay.", price: 22000, prepMin: 22 },
          { name: "Riz saute", description: "Riz, oeuf, legumes, sauce maison.", price: 12000, prepMin: 15 },
        ],
      },
    ],
  },
  {
    slug: "tsakitsaky-express",
    name: "Tsakitsaky Express",
    description:
      "Stand de tsakitsaky et de mofo baolina a Anosy. Preparation minute, a emporter ou en livraison rapide.",
    category: "Street food",
    cuisine: "Snack malgache",
    phone: "+261 32 63 900 41",
    address: "Avenue de l'Independance, Anosy, Antananarivo",
    lat: -18.9116,
    lng: 47.5115,
    priceLevel: 1,
    avgPrice: 4000,
    deliveryFee: 1500,
    deliveryMin: 15,
    deliveryMax: 25,
    rating: 4,
    reviewsCount: 37,
    hours: { days: ALL_DAYS, open: "09:00", close: "22:00" },
    photos: [photo(7), photo(2)],
    status: "non_verifie",
    featured: false,
    promo: null,
    menu: [
      {
        name: "A emporter",
        items: [
          { name: "Tsakitsaky (10 pieces)", description: "Poulet, patate douce, legumes dores.", price: 5000, prepMin: 12 },
          { name: "Mofo baolina (6)", description: "Beignets de riz croustillants.", price: 3500, prepMin: 10 },
          { name: "Jus de fruits", description: "Fruits de saison presses.", price: 3000, prepMin: 5 },
        ],
      },
    ],
  },
];

const REVIEWS: { slug: string; email: string; rating: number; text: string }[] = [
  { slug: "le-tsiky-grill", email: "miora@mihinana.mg", rating: 5, text: "Le poulet au sakay est parfait, tendre et bien epice. Livraison en 25 minutes, encore tiede." },
  { slug: "le-tsiky-grill", email: "toky@mihinana.mg", rating: 4, text: "Tres bon zebu grille, portions genereuses. La salle est un peu bruyante le soir." },
  { slug: "mofo-et-miel", email: "sitraka@mihinana.mg", rating: 5, text: "Les meilleurs mofo gasy de Tana, et le miel fait toute la difference." },
  { slug: "mofo-et-miel", email: "nomena@mihinana.mg", rating: 5, text: "Commande a 7h, livre a 7h25. Encore chaud, parfait pour le petit-dejeuner." },
  { slug: "sakay-burger", email: "hoby@mihinana.mg", rating: 5, text: "Le double sakay burger est enorme et delicieux. Frites fraiches, pas surgelees." },
  { slug: "sakay-burger", email: "lova@mihinana.mg", rating: 4, text: "Bon burger, sauce sakay bien dosée. J'aurais aime plus d'options de boissons." },
  { slug: "koba-cafe", email: "miora@mihinana.mg", rating: 5, text: "Le cappuccino est excellent et le koba cheesecake vaut le detour." },
  { slug: "grillades-du-zebu", email: "toky@mihinana.mg", rating: 5, text: "Cote de zebu cuite comme demande. Une tuerie, rien a dire." },
  { slug: "vary-aminanana", email: "sitraka@mihinana.mg", rating: 4, text: "Le vrai gout de la maison. Prix correct et service rapide." },
  { slug: "maki-patisserie", email: "nomena@mihinana.mg", rating: 5, text: "Le mille-feuille est delicat, la creme vanille parfaite." },
  { slug: "pizza-tana", email: "hoby@mihinana.mg", rating: 4, text: "Bonne pate, cuisson au feu de bois. Un peu d'attente le vendredi soir." },
  { slug: "samosa-corner", email: "lova@mihinana.mg", rating: 5, text: "Quatre samosa pour 3 000 Ar, croustillants et bien garnis." },
];

const POSTS: {
  email: string;
  slug: string | null;
  text: string;
  photo: string | null;
  likes: string[];
  comments: { email: string; text: string }[];
}[] = [
  {
    email: "miora@mihinana.mg",
    slug: "chez-naina",
    text: "Dimanche chez Naina : ravitoto bien parfume et ranon'ampango. Le genre de plat qui fait du bien apres une semaine chargee.",
    photo: photo(4),
    likes: ["toky@mihinana.mg", "sitraka@mihinana.mg", "nomena@mihinana.mg", "aina@mihinana.mg"],
    comments: [
      { email: "nomena@mihinana.mg", text: "Il faut que j'y aille, ca a l'air incroyable." },
      { email: "toky@mihinana.mg", text: "Leur ravitoto est le meilleur du quartier, confirme." },
    ],
  },
  {
    email: "toky@mihinana.mg",
    slug: "sakay-burger",
    text: "Test du Sakay Burger en version double. Verdict : genereux, sauce maison bien relevee, frites croustillantes.",
    photo: photo(3),
    likes: ["miora@mihinana.mg", "hoby@mihinana.mg", "lova@mihinana.mg"],
    comments: [{ email: "hoby@mihinana.mg", text: "Le double, c'est le seul vrai choix." }],
  },
  {
    email: "sitraka@mihinana.mg",
    slug: "mofo-et-miel",
    text: "Mofo gasy + miel + the citronnelle = le petit-dejeuner parfait. Et en livraison, ca arrive encore chaud.",
    photo: photo(2),
    likes: ["miora@mihinana.mg", "nomena@mihinana.mg"],
    comments: [],
  },
  {
    email: "nomena@mihinana.mg",
    slug: null,
    text: "Question budget : ou manger correctement pour 10 000 Ar autour d'Analakely ? Des idees ?",
    photo: null,
    likes: ["lova@mihinana.mg"],
    comments: [
      { email: "aina@mihinana.mg", text: "Chez Naina ou Ravitoto House, tu t'en sors bien pour ce budget." },
      { email: "toky@mihinana.mg", text: "Le vary amin'anana a 8 000 Ar, imbattable." },
    ],
  },
  {
    email: "lova@mihinana.mg",
    slug: "grillades-du-zebu",
    text: "Cote de zebu saignante, sel de voatsiperifery. Le service est rapide et la terrasse agreable en fin de journee.",
    photo: photo(5),
    likes: ["toky@mihinana.mg", "miora@mihinana.mg"],
    comments: [],
  },
  {
    email: "hoby@mihinana.mg",
    slug: "koba-cafe",
    text: "Petit cafe filtre et croissant au beurre avant le bureau. Ambiance calme, wifi correct, je recommande.",
    photo: photo(6),
    likes: ["sitraka@mihinana.mg"],
    comments: [{ email: "nomena@mihinana.mg", text: "Le koba cheesecake est a tomber." }],
  },
];

const USERS = [
  { name: "Aina Rakotomalala", email: "aina@mihinana.mg", role: "client", phone: "+261 34 12 345 67" },
  { name: "Hery Rasoanaivo", email: "resto@mihinana.mg", role: "restaurateur", phone: "+261 34 11 222 33" },
  { name: "Fanja Andriamihaja", email: "admin@mihinana.mg", role: "admin", phone: "+261 34 00 000 01" },
  { name: "Tiana Razafy", email: "livreur@mihinana.mg", role: "livreur", phone: "+261 34 88 777 66" },
  { name: "Miora Ramanana", email: "miora@mihinana.mg", role: "client", phone: "+261 33 10 203 04" },
  { name: "Toky Rabe", email: "toky@mihinana.mg", role: "client", phone: "+261 32 40 506 07" },
  { name: "Sitraka Andrianina", email: "sitraka@mihinana.mg", role: "client", phone: "+261 34 30 405 06" },
  { name: "Nomena Rakoto", email: "nomena@mihinana.mg", role: "client", phone: "+261 33 20 304 05" },
  { name: "Lova Randrianasolo", email: "lova@mihinana.mg", role: "client", phone: "+261 32 50 607 08" },
  { name: "Hoby Ratsimba", email: "hoby@mihinana.mg", role: "client", phone: "+261 34 70 809 10" },
  { name: "Fenohasina Rabe", email: "fenohasina@mihinana.mg", role: "livreur", phone: "+261 33 90 102 11" },
];

const COUNTRIES = { city: "Antananarivo" };

export function seedIfEmpty(force = false): void {
  const existing = one<{ total: number }>("SELECT COUNT(*) AS total FROM users");
  if (existing && existing.total > 0 && !force) return;

  const ids: Record<string, number> = {};
  const passwordHash = hashPassword(DEMO_PASSWORD);

  if (force) {
    db.exec(`
      DELETE FROM ad_events; DELETE FROM ad_campaigns; DELETE FROM advertisers; DELETE FROM ad_settings;
      DELETE FROM collection_items; DELETE FROM discovery_collections;
      DELETE FROM share_list_votes; DELETE FROM share_list_items; DELETE FROM share_list_members; DELETE FROM share_lists;
      DELETE FROM checkins; DELETE FROM challenge_participants; DELETE FROM challenges;
      DELETE FROM event_attendees; DELETE FROM local_events;
      DELETE FROM answers; DELETE FROM questions; DELETE FROM reservations;
      DELETE FROM professional_subscriptions;
      DELETE FROM order_items; DELETE FROM orders; DELETE FROM comments; DELETE FROM post_likes;
      DELETE FROM restaurant_posts; DELETE FROM posts; DELETE FROM follows; DELETE FROM reviews; DELETE FROM favorites;
      DELETE FROM moment_comments; DELETE FROM moment_reactions; DELETE FROM moment_photos;
      DELETE FROM moments; DELETE FROM spot_photos; DELETE FROM spots;
      DELETE FROM restaurant_gallery; DELETE FROM restaurant_tags; DELETE FROM restaurant_views;
      DELETE FROM content_reports; DELETE FROM user_badges;
      DELETE FROM recommendation_events; DELETE FROM sponsored_placements;
      DELETE FROM menu_items; DELETE FROM menu_categories; DELETE FROM promotions;
      DELETE FROM couriers; DELETE FROM addresses; DELETE FROM sessions;
      DELETE FROM restaurants; DELETE FROM users; DELETE FROM meta;
    `);
  }

  const insertUser = (name: string, email: string, role: string, phone: string) => {
    const { lastId } = run(
      "INSERT INTO users (name, email, phone, password_hash, role, avatar, city, language, theme, created_at) VALUES (?, ?, ?, ?, ?, NULL, ?, 'fr', 'light', ?)",
      [name, email, phone, passwordHash, role, COUNTRIES.city, nowIso()],
    );
    ids[email] = lastId;
    return lastId;
  };

  for (const user of USERS) insertUser(user.name, user.email, user.role, user.phone);

  const restaurantIds: Record<string, number> = {};
  RESTAURANTS.forEach((restaurant, restaurantIndex) => {
    const ownerId = restaurant.ownerEmail ? ids[restaurant.ownerEmail] : null;
    const cover = COVERS[restaurant.slug] ?? restaurant.photos[0] ?? "/images/food-1.jpg";
    const photos = [cover, ...(photosFor(restaurant.slug).length ? photosFor(restaurant.slug) : restaurant.photos).filter((item) => item !== cover)];
    const { lastId } = run(
      `INSERT INTO restaurants (slug, name, description, category, cuisine, phone, address, lat, lng,
        price_level, avg_price, delivery_fee, delivery_min, delivery_max, rating, reviews_count,
        hours, photos, status, featured, promo, logo, owner_id, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        restaurant.slug,
        restaurant.name,
        restaurant.description,
        restaurant.category,
        restaurant.cuisine,
        restaurant.phone,
        restaurant.address,
        restaurant.lat,
        restaurant.lng,
        restaurant.priceLevel,
        restaurant.avgPrice,
        restaurant.deliveryFee,
        restaurant.deliveryMin,
        restaurant.deliveryMax,
        restaurant.rating,
        restaurant.reviewsCount,
        JSON.stringify(restaurant.hours),
        JSON.stringify(photos),
        restaurant.status,
        restaurant.featured ? 1 : 0,
        restaurant.promo,
        `/logos/${restaurant.slug}.svg`,
        ownerId,
        nowIso(),
      ],
    );
    restaurantIds[restaurant.slug] = lastId;

    restaurant.menu.forEach((group, groupIndex) => {
      const categoryInsert = run(
        "INSERT INTO menu_categories (restaurant_id, name, position) VALUES (?, ?, ?)",
        [lastId, group.name, groupIndex],
      );
      group.items.forEach((item, itemIndex) => {
        const fallback = FOOD_IMAGES[(restaurantIndex + groupIndex + itemIndex) % FOOD_IMAGES.length];
        run(
          `INSERT INTO menu_items (restaurant_id, category_id, name, description, price, photo, available, prep_min, options)
           VALUES (?, ?, ?, ?, ?, ?, 1, ?, ?)`,
          [
            lastId,
            categoryInsert.lastId,
            item.name,
            item.description,
            item.price,
            item.photo ?? fallback,
            item.prepMin ?? 15,
            JSON.stringify(item.options ?? []),
          ],
        );
      });
    });
  });

  /* Galerie, ambiances, spots et moments de demonstration */
  const TAGS: Record<
    string,
    { ambiences: string[]; facilities: string[]; occasions: string[] }
  > = {
    "le-tsiky-grill": {
      ambiences: ["Traditionnelle", "Familiale", "Festive"],
      facilities: ["Terrasse", "Espace exterieur", "Parking"],
      occasions: ["Sortie en famille", "Diner", "Anniversaire"],
    },
    "mofo-et-miel": {
      ambiences: ["Calme", "Traditionnelle"],
      facilities: ["Terrasse", "Wi-Fi"],
      occasions: ["Petit-dejeuner", "Travail et detente"],
    },
    "sakay-burger": {
      ambiences: ["Decontractee", "Festive"],
      facilities: ["Terrasse", "Wi-Fi"],
      occasions: ["Sortie entre amis", "Dejeuner"],
    },
    "vary-aminanana": {
      ambiences: ["Familiale", "Traditionnelle"],
      facilities: ["Espace prive", "Climatisation"],
      occasions: ["Sortie en famille", "Dejeuner"],
    },
    "pizza-tana": {
      ambiences: ["Familiale", "Moderne"],
      facilities: ["Terrasse", "Parking"],
      occasions: ["Sortie entre amis", "Diner"],
    },
    "sushi-aro": {
      ambiences: ["Calme", "Luxueuse", "Romantique"],
      facilities: ["Espace prive", "Climatisation", "Wi-Fi", "Parking"],
      occasions: ["Rendez-vous romantique", "Reunion professionnelle"],
    },
    "koba-cafe": {
      ambiences: ["Calme", "Artistique", "Moderne"],
      facilities: ["Wi-Fi", "Terrasse", "Belle vue"],
      occasions: ["Petit-dejeuner", "Travail et detente"],
    },
    "chez-naina": {
      ambiences: ["Familiale", "Traditionnelle", "Calme"],
      facilities: ["Espace prive"],
      occasions: ["Sortie en famille", "Dejeuner"],
    },
    "ravitoto-house": {
      ambiences: ["Traditionnelle", "Decontractee"],
      facilities: ["Terrasse"],
      occasions: ["Dejeuner", "Sortie entre amis"],
    },
    "samosa-corner": {
      ambiences: ["Decontractee", "Festive"],
      facilities: ["Espace exterieur"],
      occasions: ["Sortie entre amis", "Soiree"],
    },
    "grillades-du-zebu": {
      ambiences: ["Festive", "Moderne", "Luxueuse"],
      facilities: ["Terrasse", "Rooftop", "Belle vue", "Parking"],
      occasions: ["Diner", "Anniversaire", "Reunion professionnelle"],
    },
    "lalana-cafe": {
      ambiences: ["Calme", "Naturelle"],
      facilities: ["Jardin", "Wi-Fi"],
      occasions: ["Petit-dejeuner", "Travail et detente"],
    },
    "maki-patisserie": {
      ambiences: ["Moderne", "Artistique"],
      facilities: ["Wi-Fi"],
      occasions: ["Petit-dejeuner", "Anniversaire"],
    },
    "ambohi-tacos": {
      ambiences: ["Decontractee", "Festive"],
      facilities: ["Terrasse"],
      occasions: ["Sortie entre amis", "Soiree"],
    },
    "gasy-wok": {
      ambiences: ["Calme", "Moderne"],
      facilities: ["Climatisation", "Espace prive"],
      occasions: ["Dejeuner", "Reunion professionnelle"],
    },
    "tsakitsaky-express": {
      ambiences: ["Decontractee", "Naturelle"],
      facilities: ["Espace exterieur", "Terrasse"],
      occasions: ["Dejeuner", "Sortie entre amis"],
    },
  };

  const EXTERIEURS = ["/images/venue-exterior.jpg", "/images/terrace-1.jpg", "/images/venue-grill.jpg"];
  const INTERIEURS = [
    "/images/interior-1.jpg",
    "/images/interior-2.jpg",
    "/images/venue-cafe.jpg",
    "/images/venue-burger.jpg",
    "/images/venue-sushi.jpg",
    "/images/venue-pizza.jpg",
  ];
  const ESPACES = [
    "/images/rooftop-1.jpg",
    "/images/spot-1.jpg",
    "/images/terrace-1.jpg",
    "/images/venue-grill.jpg",
    "/images/venue-exterior.jpg",
  ];
  const communityAuthor = ids["miora@mihinana.mg"];
  const demoOwner = ids["resto@mihinana.mg"];

  RESTAURANTS.forEach((restaurant, index) => {
    const restaurantId = restaurantIds[restaurant.slug];
    const tags = TAGS[restaurant.slug];
    if (tags) {
      const groups: [string, string[]][] = [
        ["ambience", tags.ambiences],
        ["facility", tags.facilities],
        ["occasion", tags.occasions],
      ];
      for (const [kind, values] of groups) {
        for (const value of values) {
          run(
            "INSERT OR IGNORE INTO restaurant_tags (restaurant_id, kind, value) VALUES (?, ?, ?)",
            [restaurantId, kind, value],
          );
        }
      }
    }

    const gallery: { category: GallerySection; url: string; caption: string }[] = [
      {
        category: "exterieur",
        url: EXTERIEURS[index % EXTERIEURS.length],
        caption: "Facade et entree de l'etablissement.",
      },
      {
        category: "interieur",
        url: INTERIEURS[index % INTERIEURS.length],
        caption: "Salle principale et tables.",
      },
      {
        category: "interieur",
        url: INTERIEURS[(index + 1) % INTERIEURS.length],
        caption: "Decoration et lumiere de la salle.",
      },
      {
        category: "espaces",
        url: ESPACES[index % ESPACES.length],
        caption: "Un espace a decouvrir sur place.",
      },
      {
        category: "nourriture",
        url: photo(index + 1),
        caption: "Une specialite de la maison.",
      },
      { category: "nourriture", url: photo(index + 3), caption: "Plat servi a table." },
    ];
    for (const item of gallery) {
      run(
        `INSERT INTO restaurant_gallery (restaurant_id, category, url, caption, author_id, source, approved, created_at)
         VALUES (?, ?, ?, ?, ?, 'restaurant', 1, ?)`,
        [restaurantId, item.category, item.url, item.caption, demoOwner, nowIso()],
      );
    }

    const signature = restaurant.menu[0]?.items[0]?.name ?? "notre carte";
    const mood = tags?.ambiences[0]?.toLowerCase() ?? "chaleureuse";
    const district = restaurant.address.split(",")[1]?.trim() || restaurant.address;
    const restaurantPosts = [
      {
        text: `A decouvrir cette semaine chez ${restaurant.name} : ${signature}. Une recette preparee avec soin, a savourer dans une ambiance ${mood}.`,
        photo: COVERS[restaurant.slug] ?? restaurant.photos[0] ?? photo(1),
        likes: 24 + index * 7,
        comments: 2 + (index % 6),
        daysAgo: 2 + (index % 4),
      },
      {
        text: `Envie d'une pause ${restaurant.cuisine.toLowerCase()} a ${district} ? Notre equipe vous accueille cette semaine. Pensez a reserver pour votre prochaine visite.`,
        photo: photosFor(restaurant.slug)[2] ?? FOOD_IMAGES[(index + 2) % FOOD_IMAGES.length],
        likes: 13 + index * 4,
        comments: 1 + (index % 4),
        daysAgo: 7 + (index % 5),
      },
    ];
    for (const post of restaurantPosts) {
      run(
        "INSERT INTO restaurant_posts (restaurant_id, text, photo, likes, comments, created_at) VALUES (?, ?, ?, ?, ?, ?)",
        [
          restaurantId,
          post.text,
          post.photo,
          post.likes,
          post.comments,
          new Date(Date.now() - post.daysAgo * 86400000).toISOString(),
        ],
      );
    }

    for (let n = 0; n < 8 + index; n += 1) {
      run("INSERT INTO restaurant_views (restaurant_id, kind, created_at) VALUES (?, 'view', ?)", [
        restaurantId,
        nowIso(),
      ]);
    }
    for (let n = 0; n < 2 + (index % 4); n += 1) {
      run("INSERT INTO restaurant_views (restaurant_id, kind, created_at) VALUES (?, 'gallery', ?)", [
        restaurantId,
        nowIso(),
      ]);
    }
    run("INSERT INTO restaurant_views (restaurant_id, kind, created_at) VALUES (?, 'menu', ?)", [
      restaurantId,
      nowIso(),
    ]);
  });

  run(
    `INSERT INTO restaurant_gallery (restaurant_id, category, url, caption, author_id, source, approved, created_at)
     VALUES (?, 'espaces', '/images/spot-1.jpg', 'Coin photo pris en photo par un visiteur.', ?, 'communaute', 1, ?)`,
    [restaurantIds["koba-cafe"], communityAuthor, nowIso()],
  );
  run(
    `INSERT INTO restaurant_gallery (restaurant_id, category, url, caption, author_id, source, approved, created_at)
     VALUES (?, 'nourriture', '/images/food-5.jpg', 'Le plat signature en gros plan.', ?, 'communaute', 1, ?)`,
    [restaurantIds["sakay-burger"], communityAuthor, nowIso()],
  );
  run(
    `INSERT INTO restaurant_gallery (restaurant_id, category, url, caption, author_id, source, approved, created_at)
     VALUES (?, 'espaces', '/images/terrace-1.jpg', 'La terrasse un soir de semaine.', ?, 'communaute', 0, ?)`,
    [restaurantIds["koba-cafe"], ids["toky@mihinana.mg"], nowIso()],
  );

  const SPOTS: {
    slug: string;
    name: string;
    description: string;
    photo: string;
    dLat: number;
    dLng: number;
  }[] = [
    {
      slug: "koba-cafe",
      name: "Mur de fleurs",
      description: "Le mur fleuri de la salle principale, ideal en fin d'apres-midi.",
      photo: "/images/spot-1.jpg",
      dLat: 0.0004,
      dLng: -0.0003,
    },
    {
      slug: "grillades-du-zebu",
      name: "Terrasse panoramique",
      description: "Vue degagee sur Andraharo, lumiere chaude a la tombee du jour.",
      photo: "/images/terrace-1.jpg",
      dLat: 0.0003,
      dLng: 0.0005,
    },
    {
      slug: "le-tsiky-grill",
      name: "Cour ombragee",
      description: "La cour en pierre et ses plantes, parfaite pour une photo de groupe.",
      photo: "/images/exterior-1.jpg",
      dLat: -0.0004,
      dLng: 0.0004,
    },
    {
      slug: "sakay-burger",
      name: "Neon Sakay",
      description: "L'enseigne au neon de la salle, un classique des photos de nuit.",
      photo: "/images/spot-1.jpg",
      dLat: -0.0002,
      dLng: -0.0004,
    },
    {
      slug: "vary-aminanana",
      name: "Coin photo traditionnel",
      description: "Nattes, paniers et vaisselle traditionnelle mis en scene.",
      photo: "/images/interior-1.jpg",
      dLat: 0.0005,
      dLng: 0.0002,
    },
    {
      slug: "maki-patisserie",
      name: "Vitrine a patisseries",
      description: "Le comptoir en marbre et les patisseries du matin.",
      photo: "/images/food-4.jpg",
      dLat: -0.0003,
      dLng: -0.0005,
    },
    {
      slug: "pizza-tana",
      name: "Le four a bois",
      description: "Le four traditionnel, point de rendez-vous des photos de cuisine.",
      photo: "/images/interior-2.jpg",
      dLat: 0.0002,
      dLng: 0.0006,
    },
    {
      slug: "sushi-aro",
      name: "Rooftop zen",
      description: "Le rooftop calme d'Ivandry, vue sur les toits en fin de journee.",
      photo: "/images/rooftop-1.jpg",
      dLat: 0.0006,
      dLng: 0.0001,
    },
  ];

  for (const spot of SPOTS) {
    const restaurant = RESTAURANTS.find((item) => item.slug === spot.slug)!;
    const { lastId } = run(
      `INSERT INTO spots (restaurant_id, name, description, photo, lat, lng, author_id, approved, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?)`,
      [
        restaurantIds[spot.slug],
        spot.name,
        spot.description,
        spot.photo,
        restaurant.lat + spot.dLat,
        restaurant.lng + spot.dLng,
        demoOwner,
        nowIso(),
      ],
    );
    run(
      "INSERT INTO spot_photos (spot_id, url, author_id, approved, created_at) VALUES (?, ?, ?, 1, ?)",
      [lastId, spot.photo, communityAuthor, nowIso()],
    );
  }

  const pendingSpot = RESTAURANTS.find((item) => item.slug === "koba-cafe")!;
  const pendingSpotRow = run(
    `INSERT INTO spots (restaurant_id, name, description, photo, lat, lng, author_id, approved, created_at)
     VALUES (?, 'Jardin interieur', 'Propose par un visiteur, a valider par l''administration.', '/images/interior-2.jpg', ?, ?, ?, 0, ?)`,
    [
      restaurantIds[pendingSpot.slug],
      pendingSpot.lat + 0.0002,
      pendingSpot.lng - 0.0006,
      ids["hoby@mihinana.mg"],
      nowIso(),
    ],
  );

  const MOMENTS: {
    email: string;
    slug: string;
    occasion: string;
    rating: number;
    visitDate: string;
    text: string;
    photos: string[];
    reactions: string[];
    comments: { email: string; text: string }[];
  }[] = [
    {
      email: "miora@mihinana.mg",
      slug: "koba-cafe",
      occasion: "Sortie entre amis",
      rating: 5,
      visitDate: "2026-11-22",
      text: "Un dimanche apres-midi au Koba Cafe : lumiere douce, coin photo fleuri et cappuccino parfait. On a fini sur la terrasse.",
      photos: ["/images/spot-1.jpg", "/images/interior-1.jpg", "/images/food-6.jpg"],
      reactions: ["toky@mihinana.mg", "sitraka@mihinana.mg", "nomena@mihinana.mg"],
      comments: [
        { email: "nomena@mihinana.mg", text: "Ce coin photo est incroyable, j'y vais ce week-end." },
        { email: "toky@mihinana.mg", text: "Le cappuccino, meilleur du centre-ville." },
      ],
    },
    {
      email: "toky@mihinana.mg",
      slug: "grillades-du-zebu",
      occasion: "Anniversaire",
      rating: 5,
      visitDate: "2026-11-15",
      text: "Anniversaire surprise sur la terrasse panoramique. Le coucher de soleil valait a lui seul le detour.",
      photos: ["/images/terrace-1.jpg", "/images/rooftop-1.jpg"],
      reactions: ["miora@mihinana.mg", "hoby@mihinana.mg", "lova@mihinana.mg"],
      comments: [{ email: "lova@mihinana.mg", text: "Belle ambiance, je note l'idee pour le prochain." }],
    },
    {
      email: "sitraka@mihinana.mg",
      slug: "mofo-et-miel",
      occasion: "Petit-dejeuner",
      rating: 5,
      visitDate: "2026-11-10",
      text: "Petit-dejeuner avant le travail : mofo gasy, miel de l'Itasy et the a la citronnelle. Le comptoir est superbe le matin.",
      photos: ["/images/food-2.jpg", "/images/exterior-1.jpg"],
      reactions: ["miora@mihinana.mg", "nomena@mihinana.mg"],
      comments: [],
    },
    {
      email: "nomena@mihinana.mg",
      slug: "le-tsiky-grill",
      occasion: "Sortie en famille",
      rating: 4,
      visitDate: "2026-11-02",
      text: "Repas de famille dans la cour ombragee. Les enfants ont adore le poulet au sakay et la cour en pierre.",
      photos: ["/images/exterior-1.jpg", "/images/food-1.jpg", "/images/food-3.jpg"],
      reactions: ["aina@mihinana.mg", "miora@mihinana.mg"],
      comments: [{ email: "aina@mihinana.mg", text: "La cour est parfaite pour les familles." }],
    },
    {
      email: "lova@mihinana.mg",
      slug: "sushi-aro",
      occasion: "Rendez-vous romantique",
      rating: 5,
      visitDate: "2026-10-28",
      text: "Diner calme au Sushi Aro, salle discrete et lumiere douce. Le rooftop zen est un vrai plus pour un rendez-vous.",
      photos: ["/images/rooftop-1.jpg", "/images/interior-2.jpg"],
      reactions: ["miora@mihinana.mg", "sitraka@mihinana.mg", "toky@mihinana.mg"],
      comments: [],
    },
    {
      email: "hoby@mihinana.mg",
      slug: "sakay-burger",
      occasion: "Soiree",
      rating: 4,
      visitDate: "2026-10-20",
      text: "Soiree entre amis au Sakay Burger. Le neon et les burgers generaux, parfait avant une sortie en ville.",
      photos: ["/images/food-3.jpg", "/images/spot-1.jpg"],
      reactions: ["toky@mihinana.mg", "lova@mihinana.mg"],
      comments: [],
    },
  ];

  for (const moment of MOMENTS) {
    const restaurantId = restaurantIds[moment.slug];
    const { lastId } = run(
      `INSERT INTO moments (user_id, restaurant_id, text, occasion, visit_date, rating, hidden, created_at)
       VALUES (?, ?, ?, ?, ?, ?, 0, ?)`,
      [
        ids[moment.email],
        restaurantId,
        moment.text,
        moment.occasion,
        moment.visitDate,
        moment.rating,
        nowIso(),
      ],
    );
    for (const url of moment.photos) {
      run("INSERT INTO moment_photos (moment_id, url) VALUES (?, ?)", [lastId, url]);
    }
    for (const email of moment.reactions) {
      run("INSERT OR IGNORE INTO moment_reactions (moment_id, user_id) VALUES (?, ?)", [
        lastId,
        ids[email],
      ]);
    }
    for (const comment of moment.comments) {
      run("INSERT INTO moment_comments (moment_id, user_id, text, created_at) VALUES (?, ?, ?, ?)", [
        lastId,
        ids[comment.email],
        comment.text,
        nowIso(),
      ]);
    }
  }

  const firstMoment = one<{ id: number }>(
    "SELECT id FROM moments ORDER BY id LIMIT 1",
  );
  if (firstMoment) {
    run(
      `INSERT INTO content_reports (kind, target_id, user_id, reason, resolved, created_at)
       VALUES ('moment', ?, ?, 'La photo ne correspond pas au lieu indique.', 0, ?)`,
      [firstMoment.id, ids["fenohasina@mihinana.mg"], nowIso()],
    );
  }
  if (pendingSpotRow.lastId) {
    run(
      `INSERT INTO content_reports (kind, target_id, user_id, reason, resolved, created_at)
       VALUES ('spot', ?, ?, 'Ce spot semble etre en dehors de l''etablissement.', 0, ?)`,
      [pendingSpotRow.lastId, ids["fenohasina@mihinana.mg"], nowIso()],
    );
  }

  const insertReview = (review: (typeof REVIEWS)[number]) => {
    const userId = ids[review.email];
    const rating = review.rating;
    const food = rating;
    const service = Math.max(1, Math.min(5, rating - (review.text.length % 2)));
    const ambience = Math.max(1, Math.min(5, rating));
    const decor = Math.max(1, Math.min(5, rating - 1 + (review.text.length % 2)));
    const value = Math.max(1, Math.min(5, rating - (review.text.length % 3 === 0 ? 1 : 0)));
    const cleanliness = Math.max(1, Math.min(5, rating));
    run(
      `INSERT INTO reviews (restaurant_id, user_id, rating, text, food, service, ambience, decor, value,
        cleanliness, created_at, hidden) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0)`,
      [
        restaurantIds[review.slug],
        userId,
        rating,
        review.text,
        food,
        service,
        ambience,
        decor,
        value,
        cleanliness,
        nowIso(),
      ],
    );
  };
  REVIEWS.forEach(insertReview);

  for (const post of POSTS) {
    const insert = run(
      "INSERT INTO posts (user_id, restaurant_id, text, photo, created_at) VALUES (?, ?, ?, ?, ?)",
      [
        ids[post.email],
        post.slug ? restaurantIds[post.slug] : null,
        post.text,
        post.photo,
        nowIso(),
      ],
    );
    for (const likeEmail of post.likes) {
      run("INSERT OR IGNORE INTO post_likes (post_id, user_id) VALUES (?, ?)", [insert.lastId, ids[likeEmail]]);
    }
    for (const comment of post.comments) {
      run("INSERT INTO comments (post_id, user_id, text, created_at) VALUES (?, ?, ?, ?)", [
        insert.lastId,
        ids[comment.email],
        comment.text,
        nowIso(),
      ]);
    }
  }

  run("INSERT INTO favorites (user_id, restaurant_id) VALUES (?, ?)", [ids["aina@mihinana.mg"], restaurantIds["sakay-burger"]]);
  run("INSERT INTO favorites (user_id, restaurant_id) VALUES (?, ?)", [ids["aina@mihinana.mg"], restaurantIds["koba-cafe"]]);

  run("INSERT INTO follows (follower_id, following_id) VALUES (?, ?)", [ids["aina@mihinana.mg"], ids["miora@mihinana.mg"]]);
  run("INSERT INTO follows (follower_id, following_id) VALUES (?, ?)", [ids["aina@mihinana.mg"], ids["toky@mihinana.mg"]]);

  run(
    "INSERT INTO addresses (user_id, label, line, lat, lng) VALUES (?, ?, ?, ?, ?)",
    [ids["aina@mihinana.mg"], "Maison", "Lot II B 45, Ambohipo, Antananarivo", -18.9252, 47.5091],
  );
  run(
    "INSERT INTO addresses (user_id, label, line, lat, lng) VALUES (?, ?, ?, ?, ?)",
    [ids["aina@mihinana.mg"], "Bureau", "Immeuble Tsaralalana, 3e etage, Antananarivo", -18.9068, 47.5218],
  );

  const tiana = ids["livreur@mihinana.mg"];
  run("INSERT INTO couriers (user_id, vehicle, available, verified) VALUES (?, 'moto', 1, 1)", [tiana]);
  run("INSERT INTO couriers (user_id, vehicle, available, verified) VALUES (?, 'velo', 0, 0)", [ids["fenohasina@mihinana.mg"]]);

  const promotions = [
    { restaurantId: restaurantIds["le-tsiky-grill"], code: "TSIKY10", label: "10% sur les grillades", percent: 10 },
    { restaurantId: restaurantIds["sakay-burger"], code: "SAKAY20", label: "20% des 15 000 Ar", percent: 20 },
    { restaurantId: restaurantIds["grillades-du-zebu"], code: "ZEBU15", label: "15% sur la cote de zebu", percent: 15 },
    { restaurantId: restaurantIds["mofo-et-miel"], code: "MOFO15", label: "15% au petit-dejeuner", percent: 15 },
    { restaurantId: restaurantIds["koba-cafe"], code: "CAFE10", label: "10% sur le cafe", percent: 10 },
    { restaurantId: null, code: "MIHINANA5", label: "5% sur toute la plateforme", percent: 5 },
  ];
  for (const promotion of promotions) {
    run(
      "INSERT INTO promotions (restaurant_id, code, label, percent, active) VALUES (?, ?, ?, ?, 1)",
      [promotion.restaurantId, promotion.code, promotion.label, promotion.percent],
    );
  }

  /* Publicite de demonstration : annonceurs, campagnes, tarifs et facturation. */
  const advertiserSeeds = [
    { name: "Sakay Group", email: "ads@sakay.mg", phone: "+261 34 22 000 11", logo: null },
    { name: "Koba Hospitality", email: "promo@koba-cafe.mg", phone: "+261 34 22 000 22", logo: null },
    { name: "Zebu Grill", email: "campagnes@zebu-grill.mg", phone: "+261 34 22 000 33", logo: null },
    { name: "MIHINANA Partners", email: "partners@mihinana.mg", phone: "+261 34 00 000 01", logo: null },
  ] as const;
  const advertiserIds: number[] = [];
  for (const advertiser of advertiserSeeds) {
    const { lastId } = run(
      "INSERT INTO advertisers (name, contact_email, phone, logo, status, created_at) VALUES (?, ?, ?, ?, 'actif', ?)",
      [advertiser.name, advertiser.email, advertiser.phone, advertiser.logo, nowIso()],
    );
    advertiserIds.push(lastId);
  }

  run("DELETE FROM ad_settings");
  run("INSERT INTO ad_settings (id, cpm, cpc) VALUES (1, 4000, 300)");
  const day = 86400000;
  const adSeeds = [
    {
      advertiser: 0,
      slug: "sakay-burger",
      name: "Sakay Burger a emporter",
      description: "Le burger au sakay, frites maison et sauce signature. Commandez directement.",
      format: "map",
      placement: "map",
      audience: "Sortie entre amis",
      budget: 250000,
      cpm: 4500,
      cpc: 350,
      photo: "/images/food-3.jpg",
      cta: "Voir le menu",
      radius: 6,
      paid: 1,
      impressions: 18400,
      clicks: 390,
    },
    {
      advertiser: 1,
      slug: "koba-cafe",
      name: "Un cafe, une terrasse, une vue",
      description: "Le Koba Cafe vous accueille du matin au soir dans son decor fleuri.",
      format: "banner",
      placement: "home",
      audience: "Tout public",
      budget: 180000,
      cpm: 4200,
      cpc: 320,
      photo: "/images/spot-1.jpg",
      cta: "Decouvrir Koba Cafe",
      radius: null,
      paid: 1,
      impressions: 9200,
      clicks: 210,
    },
    {
      advertiser: 2,
      slug: "grillades-du-zebu",
      name: "La terrasse panoramique du Zebu",
      description: "Grillades au feu de bois et coucher de soleil sur Andraharo.",
      format: "featured",
      placement: "discover",
      audience: "Couples et groupes d'amis",
      budget: 300000,
      cpm: 4800,
      cpc: 380,
      photo: "/images/terrace-1.jpg",
      cta: "Voir la fiche",
      radius: 12,
      paid: 1,
      impressions: 12600,
      clicks: 340,
    },
    {
      advertiser: 3,
      slug: "le-tsiky-grill",
      name: "Menu famille -20%",
      description: "Offre limitee : menu famille a prix reduit jusqu'a la fin de la semaine.",
      format: "offer",
      placement: "discover",
      audience: "Familles",
      budget: 200000,
      cpm: 4000,
      cpc: 300,
      photo: "/images/food-1.jpg",
      cta: "Voir l'offre",
      radius: null,
      paid: 1,
      impressions: 7400,
      clicks: 260,
    },
    {
      advertiser: 0,
      slug: "mofo-et-miel",
      name: "Le petit-dejeuner qui change",
      description: "Mofo gasy, miel de l'Itasy et cafe filtre, servi tot le matin.",
      format: "post",
      placement: "community",
      audience: "Professionnels et etudiants",
      budget: 120000,
      cpm: 3800,
      cpc: 280,
      photo: "/images/food-2.jpg",
      cta: "Voir la fiche",
      radius: null,
      paid: 1,
      impressions: 5200,
      clicks: 120,
    },
    {
      advertiser: 1,
      slug: "sushi-aro",
      name: "Rooftop zen a Ivandry",
      description: "Diner calme et vue sur les toits, sur reservation.",
      format: "featured",
      placement: "discover",
      audience: "Couples",
      budget: 160000,
      cpm: 4300,
      cpc: 330,
      photo: "/images/rooftop-1.jpg",
      cta: "Reserver une table",
      radius: 8,
      paid: 0,
      impressions: 0,
      clicks: 0,
    },
  ] as const;
  const now = Date.now();
  for (const ad of adSeeds) {
    const restaurant = RESTAURANTS.find((item) => item.slug === ad.slug)!;
    const { lastId } = run(
      `INSERT INTO ad_campaigns (advertiser_id, restaurant_id, name, description, format, placement,
        zone, audience, budget, cpm, cpc, start_at, end_at, status, paid, daily_cap, photo, cta, lat, lng,
        radius_km, created_at)
       VALUES (?, ?, ?, ?, ?, ?, 'Antananarivo', ?, ?, ?, ?, ?, ?, 'active', ?, 3, ?, ?, ?, ?, ?, ?)`,
      [
        advertiserIds[ad.advertiser],
        restaurantIds[ad.slug],
        ad.name,
        ad.description,
        ad.format,
        ad.placement,
        ad.audience,
        ad.budget,
        ad.cpm,
        ad.cpc,
        new Date(now - 2 * day).toISOString(),
        new Date(now + 12 * day).toISOString(),
        ad.paid,
        ad.photo,
        ad.cta,
        restaurant.lat,
        restaurant.lng,
        ad.radius,
        new Date(now - day).toISOString(),
      ],
    );
    for (let index = 0; index < Math.ceil(ad.impressions / 100); index += 1) {
      run("INSERT INTO ad_events (campaign_id, kind, created_at) VALUES (?, 'impression', ?)", [
        lastId,
        new Date(now - index * 60000).toISOString(),
      ]);
    }
    for (let index = 0; index < Math.ceil(ad.clicks / 10); index += 1) {
      run("INSERT INTO ad_events (campaign_id, kind, created_at) VALUES (?, 'click', ?)", [
        lastId,
        new Date(now - index * 90000).toISOString(),
      ]);
    }
  }

  const collectionSeeds = [
    {
      slug: "meilleures-adresses",
      title: "Les meilleures adresses d'Antananarivo",
      subtitle: "Une selection editoriale mise a jour chaque semaine.",
      cover: "/images/terrace-1.jpg",
      curator: "Selection MIHINANA",
      items: ["grillades-du-zebu", "koba-cafe", "le-tsiky-grill", "sushi-aro"],
    },
    {
      slug: "romantiques",
      title: "Les endroits romantiques",
      subtitle: "Lumiere douce, calme et vue pour deux.",
      cover: "/images/rooftop-1.jpg",
      curator: "Selection MIHINANA",
      items: ["sushi-aro", "koba-cafe", "grillades-du-zebu"],
    },
    {
      slug: "belles-terrasses",
      title: "Les plus belles terrasses",
      subtitle: "Dejeuners ensoleilles et diners a l'air libre.",
      cover: "/images/terrace-1.jpg",
      curator: "Selection MIHINANA",
      items: ["grillades-du-zebu", "le-tsiky-grill", "sakay-burger", "koba-cafe"],
    },
    {
      slug: "petits-budgets",
      title: "Les bons plans pas chers",
      subtitle: "Des adresses gourmandes a moins de 15 000 Ar.",
      cover: "/images/food-5.jpg",
      curator: "Selection MIHINANA",
      items: ["mofo-et-miel", "samosa-corner", "gasy-wok"],
    },
    {
      slug: "brunchs",
      title: "Les meilleurs brunchs",
      subtitle: "Cafe filtre, patisseries et tables du matin.",
      cover: "/images/food-4.jpg",
      curator: "Selection MIHINANA",
      items: ["koba-cafe", "maki-patisserie", "mofo-et-miel"],
    },
    {
      slug: "belle-decoration",
      title: "Les lieux avec une belle decoration",
      subtitle: "Un interieur soigne, des lumieres et du caractere.",
      cover: "/images/interior-1.jpg",
      curator: "Selection MIHINANA",
      items: ["koba-cafe", "sushi-aro", "maki-patisserie", "lalana-cafe"],
    },
  ] as const;
  for (const collection of collectionSeeds) {
    const { lastId } = run(
      `INSERT INTO discovery_collections (slug, title, subtitle, cover, curator, author_id, created_at)
       VALUES (?, ?, ?, ?, ?, NULL, ?)`,
      [collection.slug, collection.title, collection.subtitle, collection.cover, collection.curator, nowIso()],
    );
    collection.items.forEach((slug, position) => {
      run("INSERT INTO collection_items (collection_id, restaurant_id, position) VALUES (?, ?, ?)", [
        lastId,
        restaurantIds[slug],
        position,
      ]);
    });
  }

  const listInsert = run(
    `INSERT INTO share_lists (title, description, cover, owner_id, created_at)
     VALUES ('Mon week-end a Antananarivo', 'Trois adresses testees et approuvees par mes amis.', '/images/spot-1.jpg', ?, ?)`,
    [ids["miora@mihinana.mg"], nowIso()],
  );
  const listId = listInsert.lastId;
  const members: [string, number | null, string, number][] = [
    ["miora@mihinana.mg", ids["miora@mihinana.mg"], "owner", 1],
    ["aina@mihinana.mg", ids["aina@mihinana.mg"], "member", 1],
    ["toky@mihinana.mg", ids["toky@mihinana.mg"], "member", 1],
    ["sitraka@mihinana.mg", ids["sitraka@mihinana.mg"], "member", 0],
  ];
  for (const [email, userId, role, joined] of members) {
    run(
      "INSERT INTO share_list_members (list_id, email, user_id, role, joined, created_at) VALUES (?, ?, ?, ?, ?, ?)",
      [listId, email, userId, role, joined, nowIso()],
    );
  }
  for (const slug of ["koba-cafe", "sakay-burger", "grillades-du-zebu"]) {
    run("INSERT INTO share_list_items (list_id, restaurant_id, created_by, created_at) VALUES (?, ?, ?, ?)", [
      listId,
      restaurantIds[slug],
      ids["miora@mihinana.mg"],
      nowIso(),
    ]);
  }
  for (const email of ["aina@mihinana.mg", "toky@mihinana.mg"]) {
    for (const slug of ["koba-cafe", "sakay-burger"]) {
      run("INSERT OR IGNORE INTO share_list_votes (list_id, restaurant_id, user_id) VALUES (?, ?, ?)", [
        listId,
        restaurantIds[slug],
        ids[email],
      ]);
    }
  }

  for (const [email, slug, daysAgo] of [
    ["aina@mihinana.mg", "koba-cafe", 1],
    ["miora@mihinana.mg", "koba-cafe", 2],
    ["toky@mihinana.mg", "grillades-du-zebu", 3],
    ["nomena@mihinana.mg", "le-tsiky-grill", 4],
    ["lova@mihinana.mg", "sakay-burger", 5],
  ] as const) {
    run("INSERT INTO checkins (user_id, restaurant_id, created_at) VALUES (?, ?, ?)", [
      ids[email],
      restaurantIds[slug],
      new Date(now - daysAgo * day).toISOString(),
    ]);
  }

  const challengeSeeds = [
    {
      title: "Semaine du brunch",
      description: "Testez trois brunchs differents cette semaine et partagez vos photos.",
      goal: "3 brunchs",
      photo: "/images/food-4.jpg",
      participants: ["aina@mihinana.mg", "miora@mihinana.mg"],
    },
    {
      title: "Chasse aux spots photo",
      description: "Ajoutez une photo sur trois spots photogeniques valides.",
      goal: "3 spots",
      photo: "/images/spot-1.jpg",
      participants: ["toky@mihinana.mg"],
    },
    {
      title: "Tour des terrasses",
      description: "Decouvrez trois terrasses ou rooftops d'Antananarivo.",
      goal: "3 terrasses",
      photo: "/images/terrace-1.jpg",
      participants: [],
    },
  ] as const;
  for (const challenge of challengeSeeds) {
    const { lastId } = run(
      `INSERT INTO challenges (title, description, photo, goal, starts_at, ends_at, active)
       VALUES (?, ?, ?, ?, ?, ?, 1)`,
      [
        challenge.title,
        challenge.description,
        challenge.photo,
        challenge.goal,
        new Date(now - day).toISOString(),
        new Date(now + 13 * day).toISOString(),
      ],
    );
    for (const email of challenge.participants) {
      run("INSERT INTO challenge_participants (challenge_id, user_id, created_at) VALUES (?, ?, ?)", [
        lastId,
        ids[email],
        nowIso(),
      ]);
    }
  }

  const eventSeeds = [
    {
      title: "Soiree sakay au Sakay Burger",
      description: "Degustation de sauces sakay et rencontre des habituels.",
      photo: "/images/food-3.jpg",
      slug: "sakay-burger",
      address: "Andraharo, Antananarivo",
      attendees: ["aina@mihinana.mg", "toky@mihinana.mg"],
    },
    {
      title: "Brunch & rencontre Koba",
      description: "Petit-dejeuner partage, cafe filtre et echanges de bonnes adresses.",
      photo: "/images/food-2.jpg",
      slug: "koba-cafe",
      address: "Tsaralalana, Antananarivo",
      attendees: ["miora@mihinana.mg"],
    },
    {
      title: "Marche des saveurs",
      description: "Producteurs locaux, degustations et ateliers cuisine malgache.",
      photo: "/images/exterior-1.jpg",
      slug: null,
      address: "Analakely, Antananarivo",
      attendees: ["nomena@mihinana.mg"],
    },
  ] as const;
  for (const event of eventSeeds) {
    const { lastId } = run(
      `INSERT INTO local_events (title, description, photo, restaurant_id, starts_at, ends_at, address, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        event.title,
        event.description,
        event.photo,
        event.slug ? restaurantIds[event.slug] : null,
        new Date(now + 3 * day).toISOString(),
        new Date(now + 3 * day + 3 * 3600000).toISOString(),
        event.address,
        nowIso(),
      ],
    );
    for (const email of event.attendees) {
      run("INSERT INTO event_attendees (event_id, user_id, created_at) VALUES (?, ?, ?)", [
        lastId,
        ids[email],
        nowIso(),
      ]);
    }
  }

  const questionInsert = run(
    "INSERT INTO questions (restaurant_id, user_id, text, created_at) VALUES (?, ?, ?, ?)",
    [
      restaurantIds["koba-cafe"],
      ids["aina@mihinana.mg"],
      "Est-ce qu'il faut reserver pour le brunch du dimanche ?",
      nowIso(),
    ],
  );
  run("INSERT INTO answers (question_id, user_id, text, created_at) VALUES (?, ?, ?, ?)", [
    questionInsert.lastId,
    demoOwner,
    "Oui, une reservation est conseillee le week-end. Vous pouvez la faire depuis la fiche.",
    nowIso(),
  ]);
  const secondQuestion = run(
    "INSERT INTO questions (restaurant_id, user_id, text, created_at) VALUES (?, ?, ?, ?)",
    [
      restaurantIds["le-tsiky-grill"],
      ids["toky@mihinana.mg"],
      "Y a-t-il des plats sans piment pour les enfants ?",
      nowIso(),
    ],
  );
  run("INSERT INTO answers (question_id, user_id, text, created_at) VALUES (?, ?, ?, ?)", [
    secondQuestion.lastId,
    demoOwner,
    "Oui, le poulet nature et le riz sont servis sans piment par defaut.",
    nowIso(),
  ]);

  const reservationSeeds = [
    ["le-tsiky-grill", "aina@mihinana.mg", 2, "19:30", "en_attente"],
    ["koba-cafe", "miora@mihinana.mg", 2, "10:00", "confirmee"],
    ["sushi-aro", "lova@mihinana.mg", 4, "20:00", "en_attente"],
  ] as const;
  for (const [slug, email, partySize, time, status] of reservationSeeds) {
    run(
      `INSERT INTO reservations (restaurant_id, user_id, date, time, party_size, note, status, created_at)
       VALUES (?, ?, ?, ?, ?, 'Table demandee via MIHINANA.', ?, ?)`,
      [
        restaurantIds[slug],
        ids[email],
        new Date(now + 2 * day).toISOString().slice(0, 10),
        time,
        partySize,
        status,
        nowIso(),
      ],
    );
  }

  for (const slug of ["koba-cafe", "le-tsiky-grill", "grillades-du-zebu"]) {
    run(
      `INSERT INTO professional_subscriptions (restaurant_id, plan, status, renewal_at)
       VALUES (?, 'Pro', 'actif', ?)`,
      [restaurantIds[slug], new Date(now + 30 * day).toISOString()],
    );
  }
  run(
    `INSERT INTO professional_subscriptions (restaurant_id, plan, status, renewal_at)
     VALUES (?, 'Essentiel', 'suspendu', ?)`,
    [restaurantIds["sakay-burger"], new Date(now - 5 * day).toISOString()],
  );

  const createDemoOrder = (
    code: string,
    restaurantSlug: string,
    status: string,
    courierEmail: string | null,
    items: { name: string; qty: number; unitPrice: number; optionsText?: string }[],
    paymentMethod: string,
    paymentStatus: string,
    address: string,
    lat: number,
    lng: number,
    hoursAgo: number,
  ) => {
    const restaurant = RESTAURANTS.find((item) => item.slug === restaurantSlug)!;
    const subtotal = items.reduce((sum, item) => sum + item.qty * item.unitPrice, 0);
    const total = subtotal + restaurant.deliveryFee;
    const createdAt = new Date(Date.now() - hoursAgo * 3600 * 1000).toISOString();
    const { lastId } = run(
      `INSERT INTO orders (code, user_id, restaurant_id, courier_id, address, lat, lng, subtotal, delivery_fee,
        discount, total, payment_method, payment_status, status, notes, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?, ?, ?, ?, ?)`,
      [
        code,
        ids["aina@mihinana.mg"],
        restaurantIds[restaurantSlug],
        courierEmail ? ids[courierEmail] : null,
        address,
        lat,
        lng,
        subtotal,
        restaurant.deliveryFee,
        total,
        paymentMethod,
        paymentStatus,
        status,
        "Sauce a part, merci.",
        createdAt,
        createdAt,
      ],
    );
    for (const item of items) {
      run(
        "INSERT INTO order_items (order_id, name, qty, unit_price, options_text) VALUES (?, ?, ?, ?, ?)",
        [lastId, item.name, item.qty, item.unitPrice, item.optionsText ?? null],
      );
    }
  };

  createDemoOrder(
    "MIH-8K2Q4A",
    "le-tsiky-grill",
    "en_livraison",
    "livreur@mihinana.mg",
    [
      { name: "Poulet grille au sakay", qty: 2, unitPrice: 12000, optionsText: "Frites" },
      { name: "Ranon'ampango", qty: 2, unitPrice: 2000 },
    ],
    "mvola",
    "confirme",
    "Lot II B 45, Ambohipo, Antananarivo",
    -18.9252,
    47.5091,
    0.6,
  );

  createDemoOrder(
    "MIH-3RT9PZ",
    "koba-cafe",
    "livree",
    "livreur@mihinana.mg",
    [{ name: "Cappuccino", qty: 2, unitPrice: 5500 }],
    "livraison",
    "confirme",
    "Immeuble Tsaralalana, 3e etage, Antananarivo",
    -18.9068,
    47.5218,
    52,
  );

  createDemoOrder(
    "MIH-7QW1BX",
    "sakay-burger",
    "en_attente",
    null,
    [
      { name: "Sakay Burger", qty: 1, unitPrice: 15000, optionsText: "Double, Sauce sakay" },
      { name: "Frites maison", qty: 1, unitPrice: 6000, optionsText: "Fromage" },
    ],
    "orange_money",
    "en_attente",
    "Lot II B 45, Ambohipo, Antananarivo",
    -18.9252,
    47.5091,
    0.1,
  );

  run("INSERT INTO meta (key, value) VALUES ('seeded_at', ?)", [nowIso()]);
}

if (import.meta.main) {
  seedIfEmpty(true);
  console.log("Base MIHINANA reinitialisee avec les donnees de demonstration.");
}
