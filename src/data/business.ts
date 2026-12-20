import type { Lang, OutletId, Settings, Topic } from "../lib/types.ts";

type Text = Record<Lang, string>;

/** Bakmi Lontar is a fictional restaurant. Every fact the replies may use lives here. */
export const business = {
  name: "Bakmi Lontar",
  category: { id: "Restoran bakmi jawa", en: "Javanese noodle restaurant" } as Text,
  owner: "Danu",
  ownerFull: "Danu Prasetyo",
  /** Fake number (555 range) used in replies that invite a private follow-up. */
  whatsapp: "0812-5550-3190",
  since: 1998,
  hours: "16.00–23.00",
};

export type Outlet = { id: OutletId; name: string; short: string; address: string; facts: Text[] };

export const outlets: Outlet[] = [
  {
    id: "kaliurang",
    name: "Bakmi Lontar Kaliurang",
    short: "Kaliurang",
    address: "Jl. Kaliurang Km 6, Sleman",
    facts: [
      { id: "Parkir motor di halaman depan, parkir mobil di sisi kanan bangunan (muat 8 mobil).", en: "Motorbike parking in front, car parking on the right side of the building (8 cars)." },
      { id: "Papan nama baru yang menyala dipasang minggu ini supaya lebih mudah ditemukan malam hari.", en: "A new lit sign goes up this week so the place is easier to find at night." },
    ],
  },
  {
    id: "prawirotaman",
    name: "Bakmi Lontar Prawirotaman",
    short: "Prawirotaman",
    address: "Jl. Prawirotaman II, Yogyakarta",
    facts: [
      { id: "Parkir mobil di depan hanya muat 3; ada kantong parkir resmi 50 m ke arah timur.", en: "Only 3 cars fit in front; there is an official parking lot 50 m to the east." },
      { id: "Mulai minggu ini ada satu tungku arang tambahan dan nomor antrean di kasir pada Jumat sampai Minggu.", en: "From this week there is one extra charcoal stove and queue numbers at the cashier Friday to Sunday." },
      { id: "Menu berbahasa Inggris tersedia, minta saja ke kasir.", en: "An English menu is available at the cashier." },
    ],
  },
];

export const outletById = (id: OutletId) => outlets.find((outlet) => outlet.id === id)!;

/** Facts that hold for both outlets. */
export const generalFacts: Text[] = [
  { id: "Setiap porsi dimasak satu per satu di atas anglo arang, jadi saat ramai waktu tunggu bisa 20–30 menit.", en: "Every portion is cooked one by one over a charcoal stove, so at busy times the wait can be 20–30 minutes." },
  { id: "Jam buka setiap hari 16.00–23.00 WIB.", en: "Open every day 16:00–23:00 WIB." },
  { id: "Pesanan bisa dibungkus; kuah dikemas terpisah supaya tidak tumpah.", en: "Take-away is available; the broth is packed separately so it does not spill." },
];

export type Dish = { id: string; name: string; price: number; words: string[] };

export const dishes: Dish[] = [
  { id: "godhog", name: "Bakmi Godhog", price: 25000, words: ["godhog", "godog", "bakmi rebus", "noodle soup"] },
  { id: "goreng", name: "Bakmi Goreng", price: 25000, words: ["bakmi goreng", "mie goreng", "fried noodle", "fried noodles"] },
  { id: "nyemek", name: "Bakmi Nyemek", price: 26000, words: ["nyemek"] },
  { id: "magelangan", name: "Nasi Goreng Magelangan", price: 27000, words: ["magelangan"] },
  { id: "capcay", name: "Capcay Jawa", price: 24000, words: ["capcay", "cap cay"] },
  { id: "jahe", name: "Wedang Jahe", price: 10000, words: ["wedang jahe", "jahe", "ginger"] },
  { id: "poci", name: "Teh Poci", price: 12000, words: ["teh poci", "poci"] },
];

export const dishById = (id: string) => dishes.find((dish) => dish.id === id);

export const topicLabel: Record<Topic, Text> = {
  rasa: { id: "Rasa", en: "Taste" },
  porsi: { id: "Porsi", en: "Portion" },
  pelayanan: { id: "Pelayanan", en: "Service" },
  tunggu: { id: "Waktu tunggu", en: "Waiting time" },
  kebersihan: { id: "Kebersihan", en: "Cleanliness" },
  harga: { id: "Harga", en: "Price" },
  suasana: { id: "Tempat & suasana", en: "Place & vibe" },
  parkir: { id: "Parkir", en: "Parking" },
  kemasan: { id: "Bungkus", en: "Take-away" },
  lokasi: { id: "Mudah dicari", en: "Easy to find" },
};

export const defaultSettings: Settings = {
  autopilot: true,
  autoMinStars: 4,
  delaySeconds: 30,
  tone: "warm",
  signature: "Danu, Bakmi Lontar",
  offerGesture: false,
  waAlert: true,
  watchWords: ["keracunan", "sakit perut", "basi", "kecoa", "viral"],
};

/** The day Sahut was switched on, counted back from the moment the demo is first opened. */
export const SAHUT_DAYS_AGO = 35;
