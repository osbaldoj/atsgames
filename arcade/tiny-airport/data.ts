import type { Copy } from "../kit/core";
export type Pair = [string, string];
export const say = (t: Copy, p: Pair) => t(...p);
export const gates = ["A", "B", "C"];
export const airlines = [
  {
    name: ["Island", "Isla"],
    color: "#ff855b",
    code: "IS",
    seats: 30,
    hours: 1,
    fare: 17,
    cities: ["Faro", "Ibiza", "Málaga", "Palma", "Bilbao", "Sevilla"],
  },
  {
    name: ["Coast", "Costa"],
    color: "#56d4ff",
    code: "CO",
    seats: 70,
    hours: 2,
    fare: 32,
    cities: ["Lisboa", "Oporto", "Madrid", "Barcelona", "Valencia", "Tenerife"],
  },
  {
    name: ["Atlas", "Atlas"],
    color: "#b69aff",
    code: "AT",
    seats: 115,
    hours: 3,
    fare: 46,
    cities: ["Roma", "París", "Berlín", "Viena", "Lima", "Bogotá"],
  },
] satisfies {
  name: Pair;
  color: string;
  code: string;
  seats: number;
  hours: number;
  fare: number;
  cities: string[];
}[];
export const english: Record<string, string> = {
  Lisboa: "Lisbon",
  Oporto: "Porto",
  Roma: "Rome",
  París: "Paris",
  Berlín: "Berlin",
  Viena: "Vienna",
};
export const pricing = {
  cash: 70,
  rush: 45,
  bonus: 40,
  groups: 12,
  partnerBonus: 110,
  bonusSeats: 10,
  coffee: 6,
  premium: 18,
};
export const works = [
  {
    id: "b",
    price: 100,
    name: ["Gate B", "Puerta B"],
    info: ["Serve two flights at once.", "Prepara dos vuelos a la vez."],
  },
  {
    id: "c",
    price: 380,
    name: ["Gate C", "Puerta C"],
    info: ["Serve three flights at once.", "Prepara tres vuelos a la vez."],
  },
  {
    id: "cafe",
    price: 125,
    name: ["Café", "Cafetería"],
    info: ["+ $6 per new flight.", "+$6 por cada vuelo nuevo."],
  },
  {
    id: "crew",
    price: 720,
    name: ["Baggage team", "Equipo de equipaje"],
    info: ["Atlas takes one hour less.", "Atlas tarda una hora menos."],
  },
  {
    id: "lounge",
    price: 780,
    name: ["Departure lounge", "Sala de embarque"],
    info: [
      "+10 passengers on each new flight.",
      "+10 pasajeros por vuelo nuevo.",
    ],
  },
  {
    id: "roof",
    price: 455,
    name: ["Covered gates", "Puertas cubiertas"],
    info: ["No more rain delays.", "Evita demoras por lluvia."],
  },
] satisfies { id: string; name: Pair; info: Pair; price: number }[];
export type Day = {
  name: Pair;
  start: number;
  hours: number;
  goal: number;
  rain: number[];
  contract: [number, number];
  tip: Pair;
};
export const week: Day[] = [
  {
    name: ["Opening day", "Inauguración"],
    start: 8,
    hours: 5,
    goal: 120,
    rain: [],
    contract: [0, 2],
    tip: [
      "More gates let you prepare flights together.",
      "Con otra puerta puedes preparar dos vuelos a la vez.",
    ],
  },
  {
    name: ["Island connections", "Conexiones"],
    start: 9,
    hours: 6,
    goal: 350,
    rain: [],
    contract: [1, 3],
    tip: [
      "Mix short trips with bigger planes. Tap a gate to speed up service.",
      "Combina vuelos cortos y largos. Toca una puerta para acelerar el servicio.",
    ],
  },
  {
    name: ["Summer showers", "Lluvia de verano"],
    start: 7,
    hours: 8,
    goal: 550,
    rain: [2, 3, 6],
    contract: [0, 5],
    tip: [
      "Rain adds one hour to new Coast and Atlas flights.",
      "La lluvia añade 1 h a los nuevos vuelos de Costa y Atlas.",
    ],
  },
  {
    name: ["Festival", "Festival"],
    start: 12,
    hours: 9,
    goal: 810,
    rain: [],
    contract: [2, 3],
    tip: [
      "Look for the gold fare. One airline pays a premium each hour.",
      "Busca la tarifa dorada. Cada hora una aerolínea paga más.",
    ],
  },
  {
    name: ["Trade winds", "Alisios"],
    start: 8,
    hours: 10,
    goal: 1040,
    rain: [1, 2, 4, 7, 8],
    contract: [1, 5],
    tip: [
      "A roof keeps flights on schedule during showers.",
      "Las puertas cubiertas evitan las demoras por lluvia.",
    ],
  },
  {
    name: ["Night shift", "Turno de noche"],
    start: 12,
    hours: 11,
    goal: 1500,
    rain: [2, 3, 7],
    contract: [2, 5],
    tip: [
      "Hire baggage handlers to speed up Atlas flights.",
      "El equipo de equipaje reduce el tiempo de los vuelos de Atlas.",
    ],
  },
  {
    name: ["Grand finale", "Gran final"],
    start: 9,
    hours: 13,
    goal: 2100,
    rain: [2, 3, 6, 7, 8, 10],
    contract: [2, 7],
    tip: [
      "Use express service and all three gates to reach the target.",
      "Combina servicio exprés y tres puertas para alcanzar la meta.",
    ],
  },
];
export const classic: Day = {
  name: ["850 challenge", "Reto 850"],
  start: 5,
  hours: 18,
  goal: 850,
  rain: [],
  contract: [1, 5],
  tip: [
    "Board 850 passengers in 18 hours.",
    "Embarca a 850 pasajeros en 18 horas.",
  ],
};
export const time = (h: number) => String(h).padStart(2, "0") + ":00";
