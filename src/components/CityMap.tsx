import type { OutletId } from "@/lib/types";

/**
 * A hand-drawn sketch of Yogyakarta, north up: the ring roads, the Tugu–Malioboro–Kraton
 * axis, three rivers, and the two Bakmi Lontar outlets. It is a schematic in Sahut's own
 * style, not a copy of any map service, and not to scale.
 */

export const MAP_W = 600;
export const MAP_H = 660;

/** Where each outlet's pin touches the ground, in map units. */
export const PIN: Record<OutletId, { x: number; y: number }> = {
  kaliurang: { x: 458, y: 116 },
  prawirotaman: { x: 426, y: 588 },
};

const STAR = "M10 1.6l2.6 5.3 5.8.8-4.2 4.1 1 5.8L10 14.9l-5.2 2.7 1-5.8L1.6 7.7l5.8-.8z";

export type PinInfo = { id: OutletId; name: string; rating: string; note: string };

const STREETS = [
  "M-10 64 L610 52",
  "M-10 118 L610 108",
  "M-10 166 L610 158",
  "M-10 276 L610 262",
  "M-10 318 L610 306",
  "M-10 424 L610 412",
  "M-10 512 L610 500",
  "M-10 566 L610 556",
  "M-10 602 L610 596",
  "M62 -10 L70 670",
  "M128 -10 L120 670",
  "M186 -10 L196 670",
  "M276 -10 L268 670",
  "M412 -10 L420 670",
  "M506 -10 L498 670",
  "M574 -10 L582 670",
  "M352 206 L356 352",
  "M392 206 L400 352",
  "M452 352 L458 548",
  "M516 352 L520 628",
  "M224 356 L228 628",
  "M160 372 L166 628",
];

const ROADS = [
  // Jl. Magelang, down to Tugu
  "M150 -10 C200 90 268 220 328 352",
  // Jl. AM Sangaji
  "M322 -10 L326 206 L328 352",
  // Jl. Kaliurang, then on south past the campus
  "M470 -10 C468 60 462 140 458 206 L452 290 L446 352",
  // Jl. Godean
  "M-10 372 L328 352",
  // Jl. Sudirman and Jl. Solo
  "M328 352 L446 352 L610 344",
  // the axis: Tugu, Malioboro, the palace square
  "M328 352 L330 446",
  // Jl. Wates
  "M-10 476 C100 470 200 462 290 450",
  // Jl. Brigjen Katamso
  "M392 352 L396 548",
  // Jl. Kusumanegara
  "M386 452 L610 446",
  // south wall road
  "M290 550 L470 548",
  // Jl. Parangtritis
  "M376 548 L380 640 L384 670",
  // Jl. Prawirotaman
  "M376 588 L470 586",
  // Jl. Sisingamangaraja
  "M470 548 L474 670",
  // Jl. Bantul
  "M300 550 L292 670",
];

const RING = ["M-10 232 C80 212 200 206 330 206 S520 204 610 222", "M-10 628 C120 640 300 644 420 640 S560 630 610 618"];

const RIVERS = [
  "M232 -10 C240 60 210 120 226 190 S250 300 236 380 S214 500 232 580 S246 640 238 670",
  "M372 -10 C366 70 392 130 380 210 S356 300 368 380 S384 470 372 540 S366 620 376 670",
  "M548 -10 C540 80 566 150 552 240 S524 340 540 430 S560 540 546 670",
];

export function CityMap({ pins, active, onPick, labels }: { pins: PinInfo[]; active?: OutletId; onPick?: (id: OutletId) => void; labels: { north: string; scale: string; merapi: string; pick: (name: string) => string } }) {
  return (
    <svg className="citymap" viewBox={`0 0 ${MAP_W} ${MAP_H}`} preserveAspectRatio="xMidYMid slice" role="group" aria-label="Yogyakarta">
      <rect className="m-land" x="0" y="0" width={MAP_W} height={MAP_H} />
      <ellipse className="m-urban" cx="344" cy="430" rx="250" ry="262" />
      <g className="m-field">
        <path d="M-10 -10h120l-18 84-102 22z" />
        <path d="M498 -10h112v108l-96-14z" />
        <path d="M-10 250l92-16 10 92-102 18z" />
        <path d="M-10 652l150-4 6 22H-10z" />
        <path d="M560 470l50-6v112l-44 6z" />
      </g>
      <g className="m-street">
        {STREETS.map((d) => (
          <path key={d} d={d} />
        ))}
      </g>
      <g className="m-park">
        <rect x="468" y="232" width="68" height="70" rx="9" />
        <rect x="316" y="448" width="28" height="24" rx="3" />
        <rect x="319" y="518" width="23" height="21" rx="3" />
        <path d="M548 452l40-6 4 46-40 8z" />
        <path d="M250 96c18-10 40-6 46 10s-8 30-26 32-34-28-20-42z" />
      </g>
      <g className="m-water">
        {RIVERS.map((d) => (
          <path key={d} d={d} />
        ))}
      </g>
      <path className="m-rail" d="M-10 396 L250 388 L336 384 L610 372" />
      <g className="m-road-case">
        {ROADS.map((d) => (
          <path key={d} d={d} />
        ))}
      </g>
      <g className="m-ring-case">
        {RING.map((d) => (
          <path key={d} d={d} />
        ))}
      </g>
      <rect className="m-wall" x="290" y="440" width="96" height="110" rx="5" />
      <rect className="m-kraton" x="314" y="480" width="34" height="30" rx="3" />
      <g className="m-road">
        {ROADS.map((d) => (
          <path key={d} d={d} />
        ))}
      </g>
      <g className="m-ring">
        {RING.map((d) => (
          <path key={d} d={d} />
        ))}
      </g>
      <g className="m-poi">
        <circle cx="328" cy="352" r="4.5" />
      </g>

      <g className="m-label-area" aria-hidden>
        <text x="40" y="150">SLEMAN</text>
        <text x="34" y="420">YOGYAKARTA</text>
        <text x="60" y="612">BANTUL</text>
      </g>
      <g className="m-label" aria-hidden>
        <text transform="translate(92 204) rotate(-4)">RING ROAD UTARA</text>
        <text transform="translate(120 630) rotate(3)">RING ROAD SELATAN</text>
        <text transform="translate(441 338) rotate(-86)">JL. KALIURANG</text>
        <text transform="translate(343 432) rotate(-89)">MALIOBORO</text>
        <text x="284" y="344" textAnchor="end">
          TUGU
        </text>
        <text x="282" y="499" textAnchor="end">
          KRATON
        </text>
        <text x="502" y="271" textAnchor="middle">
          UGM
        </text>
        <text x="540" y="340" textAnchor="middle">
          JL. SOLO
        </text>
      </g>
      <g className="m-label m-label-water" aria-hidden>
        <text transform="translate(389 286) rotate(-84)">KALI CODE</text>
        <text transform="translate(247 300) rotate(-82)">WINONGO</text>
      </g>

      <g className="m-compass" transform="translate(46 50)" aria-hidden>
        <circle r="19" />
        <path d="M0 -13 L5 6 L0 2 L-5 6 Z" />
        <text y="-24" textAnchor="middle">
          {labels.north}
        </text>
      </g>
      <g className="m-merapi" transform="translate(494 30)" aria-hidden>
        <path d="M0 4 L0 -12 M-4 -7 L0 -12 L4 -7" />
        <text x="9" y="1">
          {labels.merapi}
        </text>
      </g>
      <g className="m-scale" transform="translate(34 644)" aria-hidden>
        <path d="M0 -4 V0 H64 V-4" />
        <text x="72" y="1">
          {labels.scale}
        </text>
      </g>

      {pins.map((pin) => {
        const at = PIN[pin.id];
        const on = active === pin.id;
        return (
          <g
            key={pin.id}
            className={`m-pin ${on ? "on" : ""} ${onPick ? "can-pick" : ""}`}
            transform={`translate(${at.x} ${at.y})`}
            role={onPick ? "button" : undefined}
            tabIndex={onPick ? 0 : undefined}
            aria-label={onPick ? labels.pick(pin.name) : undefined}
            onClick={onPick ? () => onPick(pin.id) : undefined}
            onKeyDown={
              onPick
                ? (event) => {
                    if (event.key === "Enter" || event.key === " ") {
                      event.preventDefault();
                      onPick(pin.id);
                    }
                  }
                : undefined
            }
          >
            <circle className="m-pin-pulse" r="12" />
            <circle className="m-pin-pulse p2" r="12" />
            <ellipse className="m-pin-shadow" cx="0" cy="1" rx="9" ry="3.4" />
            <g className="m-pin-body">
              <path className="m-pin-shape" d="M0 0C-9-13-15-19.5-15-28a15 15 0 1 1 30 0C15-19.5 9-13 0 0z" />
              <path className="m-pin-star" d={STAR} transform="translate(-8.6 -36.6) scale(.86)" />
            </g>
            <g className="m-pin-label">
              <text className="m-pin-name" x="24" y="-27">
                {pin.name}
              </text>
              <path className="m-pin-ministar" d={STAR} transform="translate(24 -21.4) scale(.56)" />
              <text className="m-pin-meta" x="38" y="-12">
                {pin.rating} · {pin.note}
              </text>
            </g>
            <rect className="m-pin-hit" x="-22" y="-50" width="150" height="58" />
          </g>
        );
      })}
    </svg>
  );
}
