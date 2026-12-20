import type { OutletId } from "../lib/types.ts";

/**
 * Written reviews of the fictional Bakmi Lontar. Names and texts are made up.
 * `daysAgo` is counted back from the moment a visitor first opens the demo.
 * The story inside: Kaliurang stays steady; Prawirotaman gets busier on weekends
 * and waiting-time complaints climb over the last two weeks.
 */
export type SeedReview = {
  outlet: OutletId;
  stars: 1 | 2 | 3 | 4 | 5;
  daysAgo: number;
  author: string;
  authorReviews: number;
  photos: number;
  text: string;
};

const K: OutletId = "kaliurang";
const P: OutletId = "prawirotaman";

type Row = [OutletId, 1 | 2 | 3 | 4 | 5, number, string, number, number, string];

const rows: Row[] = [
  // this week, still open in the inbox
  [P, 2, 0.08, "Rizky Aditya", 14, 0, "Rasanya enak tapi nunggunya hampir 50 menit, padahal cuma pesan 2 bakmi godhog. Pelayan juga nggak ngabarin kalau bakal lama. Sayang banget."],
  [P, 5, 0.2, "Sarah Mitchell", 63, 3, "Best bakmi we had in Jogja! The charcoal smoke gives it such a deep flavour. Staff explained the menu in English. Worth the wait."],
  [K, 1, 0.35, "Hendra Wijaya", 8, 1, "Di bakmi goreng saya ada rambut. Sudah bilang ke kasir tapi cuma diganti tanpa minta maaf. Kecewa."],
  [K, 5, 0.5, "Nadia Putri", 41, 2, "Bakmi nyemeknya juara, kuahnya kental gurih. Wedang jahenya anget pas buat malam hujan. Bakal balik lagi sama keluarga."],
  [P, 3, 0.7, "Ayu Lestari", 22, 0, "Bakminya oke, porsinya pas. Tapi parkir mobil susah banget, muter dua kali baru dapat."],
  [P, 4, 0.9, "Bagus Santoso", 5, 0, "Enak, harga masuk akal. Cuma tempatnya agak panas kalau lagi rame."],
  [K, 4, 1.1, "Lukas Becker", 112, 1, "Very tasty noodles and friendly staff. A bit hard to find at night, the sign is small."],
  [P, 2, 1.3, "Dimas Prakoso", 17, 0, "Antrean panjang, pesanan saya malah keselip, yang datang belakangan dilayani duluan. Tolong sistem antreannya dibenahi."],
  [K, 5, 1.5, "Fitri Handayani", 9, 0, "Pelayanannya ramah banget, mas-masnya inget pesanan langganan saya. Nasi goreng magelangannya mantap."],
  // this week, already answered
  [P, 3, 2.4, "Yoga Pratama", 30, 0, "Rasa enak tapi nunggu 40 menit. Weekend memang rame sih."],
  [K, 5, 3.1, "Melati Sari", 12, 2, "Langganan dari kuliah, rasanya nggak pernah berubah. Bakmi godhog terbaik di Jogja."],
  [P, 4, 3.6, "Emma Laurent", 87, 2, "Lovely place, authentic taste. We waited about 30 minutes but the staff kept us updated."],
  [K, 4, 4.2, "Arif Rahman", 6, 0, "Bakmi gorengnya enak, tapi kemarin agak keasinan dikit. Overall tetap recommended."],
  [P, 2, 4.8, "Rani Kusuma", 19, 0, "Nunggu lama banget, 45 menit. Pas tanya cuma dijawab 'sabar ya mbak'. Rasa sih enak."],
  [K, 5, 5.5, "Joko Susilo", 3, 1, "Tempatnya bersih, makanan cepat datang, harga bersahabat. Cocok buat makan malam bareng keluarga."],
  [P, 5, 6.2, "Tika Ramadhani", 25, 1, "Capcay jawanya enak banget, sayurnya segar. Mas kasirnya ramah."],
  // last week
  [P, 2, 7.4, "Andre Wijaya", 11, 0, "Pesan jam 8 malam, bakmi datang jam 9 kurang. Kelamaan buat makan malam."],
  [K, 5, 8.0, "Siti Aminah", 4, 0, "Rasa juara, porsi banyak, harga mahasiswa. Mantul!"],
  [P, 3, 8.7, "Michael Tan", 56, 0, "Good food but slow service on Saturday night. Maybe add more cooks?"],
  [K, 4, 9.3, "Putri Ayuningtyas", 15, 1, "Bakmi nyemeknya enak, cuma sendok garpunya kurang bersih, ada noda."],
  [P, 4, 10.1, "Wahyu Hidayat", 33, 0, "Rasa autentik, masaknya pakai arang. Parkir motor gampang."],
  [P, 2, 11.0, "Clara Hutapea", 7, 0, "Sudah 40 menit belum datang. Akhirnya dibungkus. Rasanya enak sih tapi pengalaman makannya kurang."],
  [K, 5, 11.8, "Bayu Nugroho", 20, 1, "Wedang jahe plus bakmi godhog di malam hari, sempurna."],
  [P, 3, 12.6, "Lina Marlina", 10, 0, "Harga naik tapi porsinya kayaknya mengecil ya. Rasa masih enak."],
  [K, 5, 13.4, "Galih Saputra", 2, 0, "Pelayanan cepat, makanan panas, stafnya sopan."],
  // two weeks ago
  [P, 3, 14.5, "Desi Anggraini", 13, 0, "Rame banget, nunggu 35 menit. Kursinya juga kurang."],
  [K, 5, 15.3, "Hannah Kim", 74, 4, "Our favourite dinner spot in Jogja. The fried noodles are amazing."],
  [P, 4, 16.2, "Rudi Hartono", 9, 0, "Enak, tapi parkir mobil cuma muat 3."],
  [K, 2, 17.0, "Indra Gunawan", 6, 0, "Kasirnya judes, ditanya menu malah ketus. Makanannya sih enak."],
  [P, 5, 18.1, "Maya Anggraeni", 28, 2, "Bakmi godhognya bikin kangen. Suasana Prawirotaman malam hari asik."],
  [K, 4, 19.0, "Teguh Prasetyo", 16, 0, "Rasa mantap, harga oke. Bungkusnya rapi, kuah nggak tumpah."],
  [P, 4, 20.2, "Oliver Grant", 91, 1, "Great value and real charcoal cooking. Can get busy."],
  // three weeks ago
  [K, 5, 21.6, "Ratna Dewi", 18, 1, "Mienya kenyal, bumbunya meresap. Suka banget."],
  [P, 4, 22.4, "Fajar Kurniawan", 12, 0, "Enak, nunggunya sekitar 20 menit, masih wajar."],
  [K, 3, 23.5, "Sinta Maharani", 8, 0, "Rasa enak tapi mejanya lengket, kurang dilap."],
  [P, 5, 24.4, "Eko Wibowo", 37, 1, "Bakmi jawa paling enak di Prawirotaman. Stafnya ramah ke turis juga."],
  [K, 4, 25.6, "Nur Aisyah", 5, 0, "Porsinya besar, harga terjangkau. Cuma colokan nggak ada."],
  [P, 3, 26.8, "Agus Salim", 21, 0, "Parkir susah, harus jalan agak jauh. Makanannya enak."],
  // four weeks ago
  [K, 5, 28.9, "Yuni Astuti", 10, 0, "Sejak dulu langganan, kualitasnya tetap terjaga."],
  [P, 4, 30.2, "Daniel Wong", 48, 1, "Tasty bakmi, friendly owner. Parking is tricky."],
  [K, 2, 31.5, "Bambang Sutrisno", 4, 0, "Bakmi gorengnya keasinan banget, nggak bisa habis."],
  [P, 5, 32.6, "Laras Wulandari", 26, 3, "Suasananya hangat, lampu-lampunya cantik. Bakminya enak!"],
  [K, 4, 34.0, "Rio Firmansyah", 7, 0, "Enak dan cepat. Kemasan take away rapi."],
  // before Sahut
  [P, 3, 36.2, "Wulan Sari", 15, 0, "Enak tapi tempatnya panas, kipasnya cuma satu."],
  [K, 5, 37.5, "Hadi Kusumo", 23, 0, "Bakmi godhog terenak. Kuahnya gurih alami."],
  [P, 1, 39.0, "Kevin Pratama", 6, 0, "Pesanan salah dua kali dan dihitung lebih mahal di kasir. Tolong diperbaiki."],
  [K, 4, 40.5, "Dewi Lestari", 11, 0, "Enak, cuma sambalnya kurang pedas buat saya."],
  [P, 4, 42.0, "Sophie Martin", 59, 2, "Charming spot with tasty noodles. A menu in English would help."],
  [K, 3, 44.0, "Irfan Hakim", 9, 0, "Rasa oke, tapi pelayanannya agak lambat."],
  [P, 5, 45.5, "Anisa Rahma", 14, 1, "Nasi goreng magelangannya enak, porsinya besar."],
  [K, 5, 47.8, "Tommy Halim", 40, 0, "Sudah coba banyak bakmi jawa, ini top 3."],
  [P, 2, 49.5, "Reza Mahendra", 3, 0, "Parkir penuh, nunggu lama, tempatnya panas. Kurang nyaman."],
  [K, 4, 51.0, "Anjani Putri", 12, 0, "Enak, bersih, harga sesuai."],
  [P, 4, 53.0, "Benny Setiawan", 19, 0, "Bakminya enak, teh pocinya juga mantap."],
  [K, 5, 55.0, "Citra Kirana", 27, 2, "Favorit keluarga kami tiap malam Minggu."],
];

export const seedReviews: SeedReview[] = rows.map(([outlet, stars, daysAgo, author, authorReviews, photos, text]) => ({ outlet, stars, daysAgo, author, authorReviews, photos, text }));

/** Reviews the "play demo" scenario drops in, one after another. */
export const scenarioReviews: Omit<SeedReview, "daysAgo">[] = [
  { outlet: K, stars: 5, author: "Gilang Ramadhan", authorReviews: 31, photos: 2, text: "Bakmi godhognya mantap, kuahnya gurih banget. Pelayanannya cepat dan ramah. Pasti balik lagi!" },
  { outlet: P, stars: 2, author: "Mega Pratiwi", authorReviews: 9, photos: 0, text: "Nunggu hampir 1 jam, minuman datang duluan terus bakminya lupa dibuat. Rasanya sih enak, tapi kapok datang pas malam Minggu." },
  { outlet: P, stars: 5, author: "James Carter", authorReviews: 120, photos: 1, text: "Fantastic fried noodles cooked over charcoal. Friendly staff and fair prices. A must in Prawirotaman." },
  { outlet: K, stars: 1, author: "Yudi Hermawan", authorReviews: 4, photos: 1, text: "Habis makan di sini malamnya sakit perut sekeluarga. Tolong dicek kebersihan dapurnya." },
  { outlet: K, stars: 4, author: "Nabila Zahra", authorReviews: 16, photos: 0, text: "Enak dan porsinya pas. Cuma parkir mobil agak sempit." },
];

/** Names for rating-only reviews (no text), shown with initials only. */
export const ratingOnlyNames = [
  "Ardi", "Bella", "Cahyo", "Dina", "Erwin", "Farah", "Gita", "Hanif", "Ika", "Johan", "Kirana", "Lutfi", "Mira", "Nanda", "Oki", "Pandu", "Qori", "Rahma", "Satria", "Tari",
  "Umar", "Vina", "Wisnu", "Yasmin", "Zaki", "Alya", "Bima", "Citra", "Damar", "Elsa", "Fikri", "Gendis", "Hana", "Ilham", "Jihan", "Kemal", "Laila", "Malik", "Nisa", "Okta",
];
