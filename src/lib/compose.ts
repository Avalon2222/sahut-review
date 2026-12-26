import { business, dishById, outletById } from "../data/business.ts";
import type { Analysis, Lang, OutletId, Settings, Tone, Topic } from "./types.ts";

/**
 * Quick mode: writes a reply from hand-made sentences, picked by what the review says.
 * It only uses facts from data/business.ts, never promises money back, and never admits
 * fault on food-safety claims; those get an apology and a private follow-up instead.
 * `variant` picks other sentences, so "rewrite" gives a fresh version.
 */

type ReplyInput = { id: string; author: string; stars: number; text: string; outlet: OutletId };
type Line = Record<Lang, string[]>;

/** Stand-in names for a reviewer who gave none: greeting them by it would read "Halo Kak Tamu". */
const NO_NAME = /^(tamu|guest|anonim|anonymous|pelanggan|pengguna|user|kak)$/i;

export function firstName(author: string): string {
  const first = (author.trim().split(/\s+/)[0] || "").replace(/[^\p{L}'-]/gu, "");
  return NO_NAME.test(first) ? "" : first;
}

/** A small stable hash, so the same review and variant always give the same reply. */
export function hash(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return h >>> 0;
}

const pick = <T,>(list: T[], seed: number): T => list[seed % list.length]!;

const GREETING: Record<Tone, Line> = {
  warm: { id: ["Halo Kak {n}!", "Hai Kak {n},", "Halo Kak {n},"], en: ["Hi {n}!", "Hello {n},", "Hi {n},"] },
  pro: { id: ["Halo Kak {n},", "Kak {n} yang baik,"], en: ["Dear {n},", "Hello {n},"] },
  short: { id: ["Makasih Kak {n}!", "Terima kasih Kak {n}!"], en: ["Thank you, {n}!", "Thanks so much, {n}!"] },
};

const THANKS: Record<"positive" | "mixed" | "negative", Record<Tone, Line>> = {
  positive: {
    warm: {
      id: ["Terima kasih banyak sudah mampir dan menulis ulasan sehangat ini.", "Senang sekali membaca ulasan Kakak, terima kasih sudah meluangkan waktu.", "Ulasan seperti ini bikin semangat tim dapur. Terima kasih banyak!"],
      en: ["Thank you so much for stopping by and for such a kind review.", "Your review made the whole kitchen smile. Thank you!", "Thank you for taking the time to write this, it means a lot to us."],
    },
    pro: {
      id: ["Terima kasih atas ulasan dan bintang {s} dari Kakak.", "Terima kasih sudah berkunjung dan berbagi pengalaman."],
      en: ["Thank you for your review and the {s}-star rating.", "Thank you for visiting and sharing your experience."],
    },
    short: { id: [""], en: [""] },
  },
  mixed: {
    warm: {
      id: ["Terima kasih sudah mampir dan memberi masukan yang jujur.", "Terima kasih atas ulasannya, masukan seperti ini sangat membantu kami."],
      en: ["Thank you for visiting and for the honest feedback.", "Thanks for the review, feedback like this really helps us."],
    },
    pro: {
      id: ["Terima kasih atas ulasan dan masukannya.", "Terima kasih telah berkunjung dan menyampaikan masukan."],
      en: ["Thank you for your review and feedback.", "Thank you for visiting and sharing your thoughts."],
    },
    short: { id: [""], en: [""] },
  },
  negative: {
    warm: {
      id: ["Terima kasih sudah cerita, dan mohon maaf kunjungan Kakak tidak berjalan seperti seharusnya.", "Mohon maaf atas pengalaman yang kurang menyenangkan, dan terima kasih sudah memberi tahu kami."],
      en: ["Thank you for telling us, and we're sorry your visit wasn't what it should have been.", "We're sorry about this experience, and thank you for letting us know."],
    },
    pro: {
      id: ["Mohon maaf atas pengalaman yang Kakak alami, dan terima kasih telah menyampaikannya.", "Terima kasih atas ulasannya. Kami mohon maaf atas ketidaknyamanan ini."],
      en: ["We apologise for your experience and thank you for sharing it.", "Thank you for your review. We apologise for the inconvenience."],
    },
    short: { id: ["Mohon maaf atas pengalamannya."], en: ["We're sorry about your visit."] },
  },
};

function praiseLine(topic: Topic, lang: Lang, dish: string | undefined, seed: number): string | undefined {
  const lines: Partial<Record<Topic, Line>> = {
    rasa: dish
      ? { id: [`Senang sekali ${dish} kami cocok di lidah Kakak.`, `${dish} memang andalan dapur kami, senang Kakak suka.`], en: [`We're so glad the ${dish} hit the spot.`, `The ${dish} is our kitchen's pride, so happy you loved it.`] }
      : { id: ["Senang sekali rasanya cocok di lidah Kakak.", "Senang bakminya bisa menemani malam Kakak."], en: ["So glad you enjoyed the food.", "Happy the noodles made your evening."] },
    pelayanan: { id: ["Pujian untuk tim sudah kami sampaikan, pasti mereka senang.", "Kata-kata baik Kakak langsung kami teruskan ke tim."], en: ["We've passed your kind words on to the team.", "The team will be thrilled to read this."] },
    tunggu: { id: ["Kami memang berusaha supaya pesanan cepat sampai di meja."], en: ["We work hard to get every bowl out quickly."] },
    kebersihan: { id: ["Kebersihan memang kami jaga setiap hari."], en: ["Keeping the place clean matters a lot to us."] },
    harga: { id: ["Kami ingin bakmi enak tetap terjangkau untuk semua."], en: ["We want good bakmi to stay affordable for everyone."] },
    porsi: { id: ["Porsinya memang dibuat supaya pulang kenyang."], en: ["Our portions are meant to send you home full."] },
    suasana: { id: ["Senang Kakak betah dengan suasananya."], en: ["Glad you enjoyed the atmosphere."] },
    kemasan: { id: ["Senang bungkusnya sampai rapi di rumah."], en: ["Glad the take-away arrived neat and tidy."] },
  };
  const line = lines[topic];
  return line ? pick(line[lang], seed) : undefined;
}

function complaintLine(topic: Topic, lang: Lang, outlet: OutletId, analysis: Analysis, dish: string | undefined, short = false): string | undefined {
  const isP = outlet === "prawirotaman";
  const wait = analysis.waitMinutes;
  switch (topic) {
    case "tunggu": {
      const long = wait && wait >= 30 ? (wait >= 60 ? { id: "Hampir satu jam", en: "Almost an hour" } : { id: `${wait} menit`, en: `${wait} minutes` }) : undefined;
      if (short)
        return lang === "id"
          ? `${long ? `${long.id} memang terlalu lama. ` : ""}${isP ? "Mulai minggu ini ada tungku tambahan dan nomor antrean di akhir pekan." : "Waktu tunggu jadi fokus tim dapur kami."}`
          : `${long ? `${long.en} is far too long. ` : ""}${isP ? "From this week we have an extra stove and weekend queue numbers." : "Waiting time is now our kitchen's focus."}`;
      return lang === "id"
        ? `${long ? `${long.id} menunggu memang terlalu lama.` : "Kami paham menunggu itu bikin kesal."} Setiap porsi kami masak satu per satu di atas anglo arang, jadi saat ramai antrean bisa panjang.${isP ? " Mulai minggu ini kami menambah satu tungku arang dan nomor antrean di kasir pada Jumat sampai Minggu." : " Masukan ini kami bahas bersama tim dapur Kaliurang."}`
        : `${long ? `${long.en} is far too long to wait.` : "We know waiting is frustrating."} Every portion is cooked one by one over charcoal, so queues build up at busy times.${isP ? " From this week we have an extra charcoal stove and queue numbers at the cashier Friday to Sunday." : " We're going through this with the Kaliurang kitchen team."}`;
    }
    case "pelayanan":
      if (short) return lang === "id" ? "Masukan soal pelayanan sudah kami teruskan ke tim." : "We've passed this on to the team.";
      return lang === "id"
        ? "Masukan soal pelayanan sudah kami sampaikan ke tim, supaya setiap tamu dilayani dengan ramah dan dikabari bila pesanan butuh waktu lebih."
        : "We've shared this with the team so every guest is served kindly and told when an order takes longer.";
    case "kebersihan":
      return lang === "id" ? "Soal kebersihan, ini langsung kami cek bersama tim hari ini." : "We're checking cleanliness with the team today.";
    case "rasa":
      return lang === "id"
        ? `Terima kasih masukannya soal rasa${dish ? ` ${dish}` : ""}; takaran bumbunya akan kami cek lagi di dapur.`
        : `Thanks for the note on the taste${dish ? ` of the ${dish}` : ""}; we'll check the seasoning in the kitchen.`;
    case "harga":
      return lang === "id" ? "Soal harga, masukannya kami catat. Kami berusaha menjaga porsi dan kualitas tetap sepadan." : "We've noted your point on price; we try hard to keep portion and quality worth it.";
    case "porsi":
      return lang === "id" ? "Takaran porsi akan kami cek ulang supaya tetap konsisten." : "We'll re-check our portion sizes so they stay consistent.";
    case "suasana":
      return lang === "id" ? "Masukan soal kenyamanan tempat sudah kami catat untuk perbaikan." : "We've noted your comments on comfort for our next improvements.";
    case "parkir":
      return lang === "id"
        ? isP
          ? "Parkir mobil di depan memang hanya muat 3, tapi ada kantong parkir resmi sekitar 50 m ke arah timur."
          : "Untuk mobil, ada area parkir di sisi kanan bangunan yang muat 8 mobil."
        : isP
          ? "Only 3 cars fit in front, but there is an official parking lot about 50 m to the east."
          : "For cars, there is parking on the right side of the building for 8 cars.";
    case "kemasan":
      return lang === "id" ? "Masukan soal bungkus kami teruskan ke tim kasir." : "We've passed your take-away feedback to the cashier team.";
    case "lokasi":
      return lang === "id"
        ? isP
          ? "Kami catat supaya papan nama lebih terlihat dari jalan."
          : "Kabar baik: papan nama baru yang menyala dipasang minggu ini, jadi lebih mudah ditemukan malam hari."
        : isP
          ? "We'll make our sign easier to spot from the street."
          : "Good news: a new lit sign goes up this week, so we're easier to find at night.";
  }
}

function riskLine(analysis: Analysis, lang: Lang): string | undefined {
  const wa = business.whatsapp;
  const owner = business.owner;
  if (analysis.risks.includes("food-safety"))
    return lang === "id"
      ? `Ini serius untuk kami dan kami mohon maaf sebesar-besarnya. Kami ingin menindaklanjutinya langsung: boleh hubungi Mas ${owner} di WhatsApp ${wa} supaya kami bisa mendengar detailnya?`
      : `We take this very seriously and are deeply sorry. We'd like to follow up personally: could you message ${owner} on WhatsApp ${wa} so we can hear the details?`;
  if (analysis.risks.includes("billing"))
    return lang === "id"
      ? `Mohon maaf atas kekeliruan di kasir. Boleh kirim foto struknya ke WhatsApp ${wa}? Kami cek dan selesaikan secepatnya.`
      : `We're sorry about the mistake at the cashier. Could you send a photo of the receipt to WhatsApp ${wa}? We'll check and sort it out quickly.`;
  if (analysis.risks.length)
    return lang === "id" ? `Kami ingin mendengar ceritanya langsung. Boleh hubungi Mas ${owner} di WhatsApp ${wa}?` : `We'd like to hear more directly. Could you message ${owner} on WhatsApp ${wa}?`;
  return undefined;
}

const GESTURE: Line = {
  id: ["Kalau berkenan, di kunjungan berikutnya wedang jahe dari kami ya, cukup tunjukkan balasan ini ke kasir."],
  en: ["If you'll give us another try, your next wedang jahe (ginger drink) is on us; just show this reply at the cashier."],
};

const CLOSING: Record<"positive" | "mixed" | "negative", Record<Tone, Line>> = {
  positive: {
    warm: { id: ["Ditunggu kunjungan berikutnya ya, Kak! 🙏", "Sampai jumpa lagi di {o}! 🍜", "Semoga bisa mampir lagi bareng keluarga 🙏"], en: ["Hope to see you again soon! 🙏", "See you again at {o}! 🍜"] },
    pro: { id: ["Kami tunggu kunjungan berikutnya.", "Sampai jumpa kembali di {o}."], en: ["We look forward to your next visit.", "We hope to welcome you back to {o}."] },
    short: { id: ["Ditunggu lagi ya!", "Sampai jumpa lagi!"], en: ["See you again soon!", "Come back anytime!"] },
  },
  mixed: {
    warm: { id: ["Semoga di kunjungan berikutnya kami bisa memberi pengalaman yang lebih baik 🙏", "Kami tunggu kedatangan Kakak lagi ya."], en: ["We hope to make your next visit even better 🙏", "Hope to see you again soon."] },
    pro: { id: ["Kami berharap dapat melayani Kakak lebih baik di kunjungan berikutnya."], en: ["We hope to serve you better on your next visit."] },
    short: { id: ["Ditunggu lagi ya."], en: ["Hope to see you again."] },
  },
  negative: {
    warm: { id: ["Kami harap masih diberi kesempatan untuk memperbaikinya 🙏", "Semoga kami masih diberi kesempatan menebusnya."], en: ["We hope you'll give us another chance to make it right 🙏"] },
    pro: { id: ["Kami berharap masih diberi kesempatan untuk memperbaikinya."], en: ["We hope for the chance to make it right."] },
    short: { id: ["Semoga diberi kesempatan memperbaikinya."], en: ["We hope to make it right."] },
  },
};

const fill = (text: string, values: Record<string, string>) => text.replace(/\{(\w)\}/g, (_, key: string) => values[key] ?? "");

export function composeReply(review: ReplyInput, analysis: Analysis, settings: Pick<Settings, "signature" | "offerGesture">, tone: Tone, variant = 0): string {
  const lang = analysis.lang;
  const seed = hash(`${review.id}:${tone}`) + variant;
  const name = firstName(review.author) || (lang === "id" ? "" : "there");
  const outlet = outletById(review.outlet);
  const dishId = analysis.dishes[0];
  const dish = dishId ? dishById(dishId)?.name : undefined;
  const values = { n: name, s: String(review.stars), o: outlet.name };
  const mood = analysis.sentiment;
  const parts: string[] = [];

  const greeting = fill(pick(GREETING[tone][lang], seed), values).replace(/ ([!,])/, "$1");

  if (!review.text.trim()) {
    // rating-only review
    if (review.stars >= 4) {
      parts.push(lang === "id" ? `Terima kasih atas bintang ${review.stars}-nya.` : `Thank you for the ${review.stars}-star rating.`);
      parts.push(fill(pick(CLOSING.positive[tone][lang], seed), values));
    } else {
      parts.push(
        lang === "id"
          ? `Terima kasih sudah berkunjung. Kalau ada yang kurang, kami ingin tahu ceritanya, boleh ditulis di sini atau lewat WhatsApp ${business.whatsapp}.`
          : `Thank you for visiting. If something wasn't right, we'd love to hear about it here or on WhatsApp ${business.whatsapp}.`,
      );
    }
    return finish(greeting, parts, tone, settings.signature, lang);
  }

  const thanks = fill(pick(THANKS[mood][tone][lang], seed), values);
  if (thanks) parts.push(thanks);

  const risk = riskLine(analysis, lang);
  const maxPraise = tone === "short" ? 1 : mood === "positive" ? 2 : 1;
  const praise = risk ? [] : analysis.praise.slice(0, maxPraise).map((topic, index) => praiseLine(topic, lang, topic === "rasa" ? dish : undefined, seed + index)).filter(Boolean) as string[];
  const maxComplaints = tone === "short" ? 1 : 2;
  const complaints = risk
    ? []
    : analysis.complaints.slice(0, maxComplaints).map((topic) => complaintLine(topic, lang, review.outlet, analysis, topic === "rasa" ? dish : undefined, tone === "short")).filter(Boolean) as string[];

  if (tone === "short") {
    const one = risk || complaints[0] || praise[0];
    if (one) parts.push(one);
  } else {
    if (mood !== "negative") parts.push(...praise);
    if (risk) parts.push(risk);
    parts.push(...complaints);
  }

  if (settings.offerGesture && review.stars <= 3 && !analysis.risks.length) parts.push(pick(GESTURE[lang], seed));
  parts.push(fill(pick(CLOSING[mood][tone][lang], seed), values));
  return finish(greeting, parts, tone, settings.signature, lang);
}

const SIGN_OFF: Record<Tone, Record<Lang, string>> = {
  warm: { id: "Salam hangat,\n", en: "Warm regards,\n" },
  pro: { id: "Hormat kami,\n", en: "Kind regards,\n" },
  short: { id: "– ", en: "– " },
};

function finish(greeting: string, parts: string[], tone: Tone, signature: string, lang: Lang): string {
  let body = parts.filter(Boolean).join(" ").replace(/\s+/g, " ").trim();
  body = tone === "short" ? `${greeting} ${body}` : `${greeting}\n${body}`;
  if (tone !== "warm") body = stripEmoji(body);
  const sign = signature.trim().slice(0, 60);
  return sign ? `${body}\n\n${SIGN_OFF[tone][lang]}${sign}` : body;
}

export function stripEmoji(text: string): string {
  return text.replace(/\s*[\p{Extended_Pictographic}\u{1F3FB}-\u{1F3FF}\uFE0F]+/gu, "").replace(/\s+([.,!?])/g, "$1").trim();
}
