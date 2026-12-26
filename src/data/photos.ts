import type { Analysis } from "../lib/types.ts";

/**
 * Photos shown on the simulated listing and under reviews that came with pictures.
 * All of them are free-to-use Unsplash photos of Indonesian noodle dishes; none shows
 * a real restaurant's name. Credits are listed in the README and the page footer.
 */
export const listingPhotos = { cover: "/photos/cover.webp", interior: "/photos/interior.webp" };

const GODHOG = ["/photos/godhog-2.webp", "/photos/godhog-3.webp", "/photos/godhog-1.webp"];
const GORENG = ["/photos/goreng-4.webp", "/photos/goreng-2.webp", "/photos/goreng-3.webp", "/photos/goreng-1.webp"];
const PLACE = ["/photos/place-1.webp"];

export const photoCredits = ["Sandi Firmansyah", "Fariz Albar", "Ikhsan Baihaqi", "Salman Mukti", "Muhammad Fawdy", "Yosafat Herdian", "Mufid Majnun"];

function hash(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return h >>> 0;
}

/** Which pictures a review shows: fried or soupy noodles by the dish it names, plus the dining room when it praises the place. */
export function photosFor(review: { id: string; photos: number }, analysis: Pick<Analysis, "dishes" | "praise">): string[] {
  if (!review.photos) return [];
  const seed = hash(review.id);
  const fried = analysis.dishes.some((dish) => dish === "goreng" || dish === "magelangan");
  const soupy = analysis.dishes.some((dish) => dish === "godhog" || dish === "nyemek" || dish === "capcay");
  const food = fried && !soupy ? GORENG : soupy && !fried ? GODHOG : seed % 2 ? [...GODHOG, ...GORENG] : [...GORENG, ...GODHOG];
  const out: string[] = [];
  const count = Math.min(3, review.photos);
  for (let i = 0; i < count; i++) {
    const next = i === count - 1 && count > 1 && analysis.praise.includes("suasana") ? PLACE[0]! : food[(seed + i) % food.length]!;
    if (!out.includes(next)) out.push(next);
    else out.push(food[(seed + i + 1) % food.length]!);
  }
  return [...new Set(out)];
}
