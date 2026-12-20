import { dishById, outletById, topicLabel } from "../data/business.ts";
import type { Theme } from "./stats.ts";
import type { Lang, Mode, OutletId, Risk, Topic } from "./types.ts";

/** Everything the weekly summary is written from. The browser computes it; the API re-checks it. */
export type ReportFacts = {
  count: number;
  prevCount: number;
  avg: number | null;
  prevAvg: number | null;
  replied: number;
  medianMin: number | null;
  themes: Theme[];
  quotes: { topic: Topic; text: string }[];
  praiseTop?: Topic;
  praiseCount: number;
  dish?: string;
  risks: Partial<Record<Risk, number>>;
  outlets: { id: OutletId; avg: number | null; prevAvg: number | null; count: number }[];
};

export type ReportAction = { title: string; detail: string };
export type Report = { lang: Lang; headline: string; summary: string; actions: ReportAction[]; praise: string; mode: Mode; model?: string };

const fmt = (value: number | null, lang: Lang) => (value === null ? "–" : value.toFixed(1).replace(".", lang === "id" ? "," : "."));

export function minutesLabel(min: number | null, lang: Lang): string {
  if (min === null) return "–";
  if (min < 60) return lang === "id" ? `${Math.max(1, Math.round(min))} menit` : `${Math.max(1, Math.round(min))} min`;
  if (min < 48 * 60) return lang === "id" ? `${Math.round(min / 60)} jam` : `${Math.round(min / 60)} h`;
  return lang === "id" ? `${Math.round(min / 1440)} hari` : `${Math.round(min / 1440)} days`;
}

/** What to do about each kind of complaint. Facts come from data/business.ts. */
function actionFor(theme: Theme, lang: Lang): ReportAction {
  const where = theme.outlet ? outletById(theme.outlet).short : lang === "id" ? "kedua cabang" : "both outlets";
  const n = theme.now;
  const id = lang === "id";
  switch (theme.topic) {
    case "tunggu":
      return id
        ? { title: `Pangkas waktu tunggu di ${where}`, detail: `${n} keluhan menunggu minggu ini (${theme.prev} minggu lalu). Pastikan tungku tambahan menyala Jumat–Minggu dan kasir menyebut perkiraan waktu saat menerima pesanan.` }
        : { title: `Cut the waiting time at ${where}`, detail: `${n} waiting complaints this week (${theme.prev} last week). Keep the extra stove running Friday to Sunday and have the cashier quote a wait time when taking orders.` };
    case "pelayanan":
      return id
        ? { title: "Briefing 10 menit sebelum buka", detail: `${n} ulasan menyebut tamu tidak dikabari atau pesanan terselip. Ingatkan tim: kabari tamu bila pesanan lebih dari 20 menit dan layani sesuai nomor antrean.` }
        : { title: "A 10-minute briefing before opening", detail: `${n} reviews mention guests not being updated or orders getting lost. Remind the team to update guests after 20 minutes and serve by queue number.` };
    case "parkir":
      return id
        ? { title: "Arahkan tamu ke kantong parkir", detail: `${n} keluhan parkir. Pasang papan arah ke kantong parkir dan tulis info parkir di deskripsi profil Maps.` }
        : { title: "Point guests to the parking lot", detail: `${n} parking complaints. Put up a sign to the parking lot and add parking info to the Maps profile description.` };
    case "kebersihan":
      return id
        ? { title: "Cek kebersihan meja dan alat makan", detail: `${n} ulasan soal kebersihan. Jadwalkan lap meja dan cek alat makan tiap 30 menit saat ramai.` }
        : { title: "Check tables and cutlery", detail: `${n} reviews on cleanliness. Wipe tables and check cutlery every 30 minutes at busy times.` };
    case "rasa":
      return id
        ? { title: "Samakan takaran bumbu", detail: `${n} keluhan soal rasa (misalnya keasinan). Samakan takaran antar juru masak dengan sendok takar.` }
        : { title: "Standardise the seasoning", detail: `${n} complaints about taste (too salty, for example). Use measuring spoons so every cook seasons the same way.` };
    case "suasana":
      return id
        ? { title: "Bikin ruang makan lebih nyaman", detail: `${n} ulasan soal tempat (panas, kursi, colokan). Tambah kipas di area dalam saat jam ramai.` }
        : { title: "Make the dining room more comfortable", detail: `${n} reviews on comfort (heat, seats, sockets). Add fans indoors at peak hours.` };
    case "harga":
    case "porsi":
      return id
        ? { title: "Jaga porsi tetap sepadan", detail: `${n} keluhan soal harga atau porsi. Timbang porsi mie standar supaya konsisten di semua shift.` }
        : { title: "Keep portions worth the price", detail: `${n} complaints on price or portion. Weigh a standard noodle portion so every shift serves the same.` };
    case "kemasan":
      return id ? { title: "Rapikan bungkus take away", detail: `${n} keluhan soal bungkus. Pastikan kuah selalu dikemas terpisah.` } : { title: "Tidy up take-away packing", detail: `${n} take-away complaints. Always pack the broth separately.` };
    case "lokasi":
      return id
        ? { title: "Pastikan papan nama terlihat", detail: `${n} tamu kesulitan menemukan lokasi. Cek papan nama menyala sudah terpasang dan foto depan di Maps terbaru.` }
        : { title: "Make the sign easy to spot", detail: `${n} guests struggled to find the place. Check the new lit sign is up and the storefront photo on Maps is current.` };
  }
}

const riskText: Record<Risk, Record<Lang, string>> = {
  "food-safety": { id: "keamanan makanan", en: "food safety" },
  billing: { id: "salah tagih", en: "billing" },
  staff: { id: "sikap staf", en: "staff conduct" },
  threat: { id: "ancaman viral/laporan", en: "public threat" },
  watch: { id: "kata yang dipantau", en: "watch words" },
};

export function riskLabel(risk: Risk, lang: Lang) {
  return riskText[risk][lang];
}

export function quickReport(facts: ReportFacts, lang: Lang): Report {
  const id = lang === "id";
  const top = facts.themes.find((theme) => theme.now > 0);
  const label = (topic: Topic) => topicLabel[topic][lang].toLowerCase();
  const where = top?.outlet ? ` ${id ? "di" : "at"} ${outletById(top.outlet).short}` : "";

  const headline = top
    ? id
      ? `${topicLabel[top.topic].id}${where} jadi keluhan nomor satu minggu ini`
      : `${topicLabel[top.topic].en}${where} is this week's number one complaint`
    : id
      ? "Minggu yang tenang: tidak ada keluhan berulang"
      : "A calm week: no recurring complaints";

  const delta = facts.avg !== null && facts.prevAvg !== null ? facts.avg - facts.prevAvg : null;
  const trend =
    delta === null || Math.abs(delta) < 0.05
      ? id
        ? "stabil dari minggu lalu"
        : "flat on last week"
      : id
        ? `${delta > 0 ? "naik" : "turun"} ${fmt(Math.abs(delta), lang)} dari minggu lalu`
        : `${delta > 0 ? "up" : "down"} ${fmt(Math.abs(delta), lang)} on last week`;
  const replyRate = facts.count ? Math.round((facts.replied / facts.count) * 100) : 100;
  const summary = id
    ? `${facts.count} ulasan baru, rata-rata ${fmt(facts.avg, lang)}★ (${trend}). ${replyRate}% sudah dibalas, median ${minutesLabel(facts.medianMin, lang)} setelah ulasan masuk.${top ? ` Keluhan soal ${label(top.topic)} muncul ${top.now} kali (minggu lalu ${top.prev}).` : ""}`
    : `${facts.count} new reviews, averaging ${fmt(facts.avg, lang)}★ (${trend}). ${replyRate}% answered, a median of ${minutesLabel(facts.medianMin, lang)} after each review arrived.${top ? ` ${topicLabel[top.topic].en} came up ${top.now} times (${top.prev} last week).` : ""}`;

  const actions = facts.themes
    .filter((theme) => theme.now > 0)
    .slice(0, 3)
    .map((theme) => actionFor(theme, lang));
  const riskEntries = Object.entries(facts.risks).filter(([, count]) => count) as [Risk, number][];
  if (riskEntries.length && actions.length >= 3) actions.pop();
  if (riskEntries.length) {
    const list = riskEntries.map(([risk, count]) => `${count} ${riskLabel(risk, lang)}`).join(", ");
    actions.unshift(
      id
        ? { title: "Tangani langsung ulasan berisiko", detail: `${list}. Balasan ditahan Sahut; hubungi pengulas secara pribadi hari ini sebelum membalas publik.` }
        : { title: "Handle risky reviews personally", detail: `${list}. Sahut held these replies; contact the reviewer privately today before answering in public.` },
    );
  }
  if (!actions.length)
    actions.push(id ? { title: "Pertahankan ritme", detail: "Tidak ada keluhan berulang. Minta tamu yang puas menulis ulasan lewat QR di meja." } : { title: "Keep the rhythm", detail: "No recurring complaints. Ask happy guests to leave a review via the QR code on each table." });

  const dish = facts.dish ? dishById(facts.dish)?.name : undefined;
  const praise = facts.praiseTop
    ? id
      ? `Yang paling dipuji: ${label(facts.praiseTop)} (${facts.praiseCount} ulasan)${dish ? `, terutama ${dish}` : ""}.`
      : `Most praised: ${label(facts.praiseTop)} (${facts.praiseCount} reviews)${dish ? `, especially the ${dish}` : ""}.`
    : "";

  return { lang, headline, summary, actions: actions.slice(0, 3), praise, mode: "quick" };
}

/** The weekly WhatsApp message to the owner, plain text with WhatsApp *bold*. */
export function reportMessage(report: Report, facts: ReportFacts, range: string, url: string): string {
  const id = report.lang === "id";
  const lines = [
    `*${id ? "Laporan ulasan mingguan" : "Weekly review report"} · Bakmi Lontar*`,
    range,
    "",
    `*${report.headline}*`,
    report.summary,
    "",
    `*${id ? "3 hal untuk minggu ini" : "3 things for this week"}:*`,
    ...report.actions.map((action, index) => `${index + 1}. *${action.title}*: ${action.detail}`),
  ];
  if (report.praise) lines.push("", report.praise);
  for (const outlet of facts.outlets) lines.push(`${outletById(outlet.id).short}: ${fmt(outlet.avg, report.lang)}★ (${outlet.count} ${id ? "ulasan" : "reviews"})`);
  lines.push("", `${id ? "Buka dashboard" : "Open dashboard"}: ${url}`);
  return lines.join("\n");
}
