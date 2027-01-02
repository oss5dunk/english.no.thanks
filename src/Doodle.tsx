import { Audio } from "@remotion/media";
import { loadFont } from "@remotion/google-fonts/Gaegu";
import React from "react";
import { AbsoluteFill, interpolate, Sequence, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";

/* Hand-drawn "whiteboard doodle" look: light gray page, handwritten subtitle on top,
   the speech-bubble character on the left, a few flat-colour props on the right. */

const { fontFamily } = loadFont("normal", { weights: ["700"], subsets: ["korean", "latin"] });

const INK = "#141414";
const BG = "#f4f4f4";
const RED = "#d92b1f";
const BLUE = "#2d6ae3";
const SW = 4.5;

export type Beat = {
  readonly text: string;
  readonly art?: string; // scene drawing id, used by Story.tsx
  // generic Story.tsx scenes:
  readonly word?: "have" | "has" | "had";
  readonly load?: string; // what the word carries
  readonly icon?: string;
  readonly note?: string;
  readonly head?: string; // sentence shown above the drawing
  readonly frm?: string; // timeline labels
  readonly to?: string;
  readonly props: readonly string[];
  readonly pose: "point" | "pocket" | "shrug" | "think";
  readonly a: number;
  readonly b: number;
};
export type DoodleTimeline = {
  readonly fps: number;
  readonly total: number;
  readonly frames: number;
  readonly title: string;
  readonly audio: string;
  readonly amp: readonly number[];
  readonly beats: readonly Beat[];
};

const L = { stroke: INK, strokeWidth: SW, strokeLinejoin: "round", strokeLinecap: "round" } as const;

/* ---------------- props (each drawn in a 200x200 box) ---------------- */

const Person: React.FC<{ x: number; color: string }> = ({ x, color }) => (
  <g transform={`translate(${x} 0)`}>
    <circle cx="0" cy="62" r="17" fill="#fff" {...L} />
    <path d="M-24 150 L-18 88 H18 L24 150 Z" fill={color} {...L} />
    <path d="M-12 150 V182 M12 150 V182" {...L} />
  </g>
);
const People: React.FC = () => (
  <g>
    <Person x={56} color="#5a8fd8" />
    <Person x={100} color="#f0a35a" />
    <Person x={144} color="#7cbf4a" />
  </g>
);

const Calendar: React.FC = () => (
  <g>
    <rect x="28" y="36" width="144" height="136" rx="8" fill="#fff" {...L} />
    <path d="M28 44 Q28 36 36 36 H164 Q172 36 172 44 V70 H28 Z" fill="#e0443a" {...L} />
    {[0, 1, 2, 3, 4].map((c) => [0, 1, 2].map((r) => <rect key={`${c}${r}`} x={40 + c * 26} y={82 + r * 28} width="18" height="18" fill="#fff" stroke={INK} strokeWidth="2.5" />))}
    <path d="M92 84 L110 100 M110 84 L92 100" stroke={RED} strokeWidth="4" strokeLinecap="round" />
  </g>
);

const Document: React.FC = () => (
  <g>
    <rect x="38" y="18" width="124" height="164" fill="#fff" {...L} />
    <text x="100" y="44" textAnchor="middle" fontSize="18" fontWeight="700" fill={INK}>NOTE</text>
    <path d="M52 58 H148 M52 74 H148 M52 90 H148 M52 106 H120" {...L} strokeWidth="3" />
    <circle cx="124" cy="146" r="22" fill="none" stroke={RED} strokeWidth="4" />
    <text x="124" y="154" textAnchor="middle" fontSize="22" fontWeight="700" fill={RED}>A+</text>
  </g>
);

const Chart: React.FC<{ down?: boolean }> = ({ down }) => (
  <g>
    <rect x="22" y="26" width="156" height="118" rx="6" fill="#fff" {...L} />
    <path d="M44 60 V122 H156" {...L} fill="none" strokeWidth="3.5" />
    <path d={down ? "M52 70 L84 90 L104 82 L148 116" : "M52 116 L84 96 L104 104 L148 70"} fill="none" stroke={RED} strokeWidth="8" strokeLinecap="round" strokeLinejoin="round" />
    <path d={down ? "M130 112 L152 120 L146 98 Z" : "M132 66 L154 64 L150 88 Z"} fill={RED} stroke={RED} strokeWidth="4" strokeLinejoin="round" />
    <path d="M78 144 L56 186 M122 144 L144 186" {...L} />
  </g>
);

const Question: React.FC = () => (
  <g>
    <text x="100" y="156" textAnchor="middle" fontSize="170" fontWeight="700" fill={RED} stroke={INK} strokeWidth="5" paintOrder="stroke">?</text>
  </g>
);

const Check: React.FC = () => <path d="M44 106 L84 146 L158 52" fill="none" stroke="#2f9e44" strokeWidth="22" strokeLinecap="round" strokeLinejoin="round" />;

const Plus: React.FC = () => <path d="M100 56 V144 M56 100 H144" stroke={INK} strokeWidth="16" strokeLinecap="round" />;

const ArrowRight: React.FC = () => (
  <g>
    <path d="M30 100 H140" stroke={INK} strokeWidth="14" strokeLinecap="round" />
    <path d="M118 66 L168 100 L118 134" fill="none" stroke={INK} strokeWidth="14" strokeLinecap="round" strokeLinejoin="round" />
  </g>
);

const RedArrow: React.FC<{ down?: boolean }> = ({ down }) => (
  <g transform={down ? "rotate(90 100 100)" : "rotate(-90 100 100)"}>
    <path d="M24 100 H122" stroke={RED} strokeWidth="26" strokeLinecap="round" />
    <path d="M110 52 L176 100 L110 148 Z" fill={RED} stroke="#8c1a12" strokeWidth="4" strokeLinejoin="round" />
    <circle cx="26" cy="100" r="17" fill="#e8483c" stroke="#8c1a12" strokeWidth="3" />
  </g>
);

const Scale: React.FC = () => (
  <g>
    <path d="M100 30 V168 M62 170 H138" {...L} strokeWidth="6" />
    <path d="M36 62 H164" {...L} strokeWidth="6" />
    <path d="M36 62 L20 118 H52 Z" fill="#cfe0ff" {...L} strokeWidth="3.5" />
    <path d="M164 62 L148 118 H180 Z" fill="#ffd9c4" {...L} strokeWidth="3.5" />
    <circle cx="100" cy="30" r="9" fill="#e9c24a" {...L} />
  </g>
);


const Book: React.FC = () => (
  <g>
    <path d="M100 52 Q64 34 22 46 V160 Q64 150 100 168 Z" fill="#fff" {...L} />
    <path d="M100 52 Q136 34 178 46 V160 Q136 150 100 168 Z" fill="#dff0ff" {...L} />
    <path d="M36 74 Q66 68 88 80 M36 96 Q66 90 88 102 M36 118 Q66 112 88 124" fill="none" {...L} strokeWidth="3" />
    <path d="M112 80 Q134 68 164 74 M112 102 Q134 90 164 96" fill="none" {...L} strokeWidth="3" />
    <path d="M100 52 V168" {...L} strokeWidth="5" />
  </g>
);

const Bubble: React.FC = () => (
  <g>
    <path d="M30 48 Q30 28 52 28 H148 Q170 28 170 48 V108 Q170 128 148 128 H92 L56 164 L62 128 H52 Q30 128 30 108 Z" fill="#fff" {...L} />
    <text x="100" y="94" textAnchor="middle" fontSize="54" fontWeight="700" fill={BLUE}>Hi!</text>
  </g>
);

const Bubble2: React.FC = () => (
  <g>
    <path d="M170 48 Q170 28 148 28 H52 Q30 28 30 48 V108 Q30 128 52 128 H108 L144 164 L138 128 H148 Q170 128 170 108 Z" fill="#ffe9a8" {...L} />
    <text x="100" y="94" textAnchor="middle" fontSize="42" fontWeight="700" fill={INK}>안녕!</text>
  </g>
);

const Bulb: React.FC = () => (
  <g>
    <path d="M100 18 Q50 18 50 70 Q50 98 72 118 V138 H128 V118 Q150 98 150 70 Q150 18 100 18 Z" fill="#ffe36b" {...L} />
    <rect x="72" y="138" width="56" height="12" fill="#cfd3dc" {...L} strokeWidth="3.5" />
    <rect x="80" y="150" width="40" height="12" fill="#cfd3dc" {...L} strokeWidth="3.5" />
    <path d="M84 100 L100 76 L116 100 M100 76 V118" fill="none" {...L} strokeWidth="3.5" />
    <path d="M30 40 L12 28 M170 40 L188 28 M24 90 H6 M176 90 H194" {...L} strokeWidth="5" />
  </g>
);

const Headphones: React.FC = () => (
  <g>
    <path d="M36 118 V96 Q36 34 100 34 Q164 34 164 96 V118" fill="none" {...L} strokeWidth="9" />
    <rect x="22" y="104" width="38" height="66" rx="14" fill="#ee6a5b" {...L} />
    <rect x="140" y="104" width="38" height="66" rx="14" fill="#ee6a5b" {...L} />
  </g>
);

const Globe: React.FC = () => (
  <g>
    <circle cx="100" cy="100" r="74" fill="#cfe6ff" {...L} />
    <path d="M52 66 Q76 52 92 70 Q80 92 58 90 Z M110 112 Q136 100 148 122 Q136 146 112 140 Z" fill="#9fd48a" {...L} strokeWidth="3.5" />
    <path d="M100 26 Q60 100 100 174 M100 26 Q140 100 100 174 M28 100 H172" fill="none" {...L} strokeWidth="3" />
  </g>
);

const Clock: React.FC = () => (
  <g>
    <circle cx="100" cy="104" r="72" fill="#fff" {...L} />
    <path d="M100 104 V58 M100 104 L132 124" {...L} strokeWidth="8" />
    <circle cx="100" cy="104" r="7" fill={INK} />
    <path d="M100 40 V50 M164 104 H154 M100 168 V158 M36 104 H46" {...L} strokeWidth="5" />
    <circle cx="52" cy="30" r="16" fill="#ee6a5b" {...L} />
    <circle cx="148" cy="30" r="16" fill="#ee6a5b" {...L} />
  </g>
);

const Pencil: React.FC = () => (
  <g transform="rotate(35 100 100)">
    <rect x="76" y="14" width="48" height="26" rx="6" fill="#f08ea6" {...L} />
    <rect x="76" y="40" width="48" height="14" fill="#cfd3dc" {...L} />
    <rect x="76" y="54" width="48" height="96" fill="#ffd84d" {...L} />
    <path d="M76 150 L100 188 L124 150 Z" fill="#f3d3b0" {...L} />
    <path d="M92 174 L100 188 L108 174 Z" fill={INK} />
  </g>
);

const Abc: React.FC = () => (
  <g>
    {[
      ["A", 6, "#ee6a5b"],
      ["B", 72, "#5a8fd8"],
      ["C", 138, "#7cbf4a"],
    ].map(([ch, x, c]) => (
      <g key={ch as string}>
        <rect x={x as number} y="58" width="56" height="84" rx="10" fill={c as string} {...L} />
        <text x={(x as number) + 28} y="116" textAnchor="middle" fontSize="56" fontWeight="700" fill="#fff" stroke={INK} strokeWidth="2.5" paintOrder="stroke">{ch}</text>
      </g>
    ))}
  </g>
);

const Mic: React.FC = () => (
  <g>
    <rect x="68" y="14" width="64" height="100" rx="32" fill="#cfd3dc" {...L} />
    <path d="M76 52 H124 M76 72 H124" {...L} strokeWidth="3" />
    <path d="M44 88 Q44 150 100 150 Q156 150 156 88" fill="none" {...L} strokeWidth="7" />
    <path d="M100 150 V178 M70 180 H130" {...L} strokeWidth="7" />
  </g>
);

const Flag: React.FC = () => (
  <g>
    <path d="M50 20 V184" {...L} strokeWidth="8" />
    <path d="M54 28 H164 L144 62 L164 96 H54 Z" fill="#ee6a5b" {...L} />
    <text x="104" y="76" textAnchor="middle" fontSize="38" fontWeight="700" fill="#fff" stroke={INK} strokeWidth="2.5" paintOrder="stroke">Go!</text>
  </g>
);

const T_FS = 92;
const unitW = (name: string): number => (name.startsWith("T:") ? Math.max(200, name.split(":")[1].length * T_FS * 0.82 + 24) : 200);

const TextProp: React.FC<{ spec: string; w: number }> = ({ spec, w }) => {
  const [, text, color] = spec.split(":");
  const fill = color === "red" ? RED : color === "blue" ? BLUE : INK;
  return (
    <text x={w / 2} y={100 + T_FS * 0.32} textAnchor="middle" fontSize={T_FS} fontWeight="700" fill={fill}>
      {text}
    </text>
  );
};

const PROPS: Record<string, React.FC> = {
  book: Book,
  bubble: Bubble,
  bubble2: Bubble2,
  bulb: Bulb,
  headphones: Headphones,
  globe: Globe,
  clock: Clock,
  pencil: Pencil,
  abc: Abc,
  mic: Mic,
  flag: Flag,
  people: People,
  calendar: Calendar,
  document: Document,
  chartup: () => <Chart />,
  chartdown: () => <Chart down />,
  question: Question,
  check: Check,
  plus: Plus,
  arrowright: ArrowRight,
  arrowup: () => <RedArrow />,
  arrowdown: () => <RedArrow down />,
  scale: Scale,
};

const PropView: React.FC<{ name: string; k: number; delay: number }> = ({ name, k, delay }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const p = spring({ frame: frame - delay, fps, config: { damping: 11, stiffness: 160 } });
  const Comp = PROPS[name];
  const w = unitW(name);
  return (
    <svg
      viewBox={`0 0 ${w} 200`}
      width={w * k}
      height={200 * k}
      style={{ transform: `scale(${0.4 + 0.6 * p}) rotate(${(1 - p) * -8}deg)`, opacity: Math.min(1, p * 2), overflow: "visible" }}
    >
      {name.startsWith("T:") ? <TextProp spec={name} w={w} /> : Comp ? <Comp /> : null}
    </svg>
  );
};

/* ---------------- the speech-bubble character (doodle style) ---------------- */

const SKIN = "#f3d3b0";
const JACKET = "#2f9e6b"; // green hoodie

const Arm: React.FC<{ pts: string; hand: [number, number] }> = ({ pts, hand }) => (
  <g fill="none" strokeLinecap="round" strokeLinejoin="round">
    <polyline points={pts} stroke={INK} strokeWidth="38" />
    <polyline points={pts} stroke={JACKET} strokeWidth="29" />
    <circle cx={hand[0]} cy={hand[1]} r="15" fill={SKIN} stroke={INK} strokeWidth={SW} />
  </g>
);

const Character: React.FC<{ pose: Beat["pose"]; amp: number; top?: number; left?: number; scale?: number }> = ({ pose, amp, top = 872, left = 28, scale = 1 }) => {
  const frame = useCurrentFrame();
  const bob = Math.sin(frame / 10) * 5;
  const sway = Math.sin(frame / 22) * 1.4;
  const mh = 6 + 26 * amp;
  const mw = 24 + 16 * amp;
  return (
    <div style={{ fontFamily, position: "absolute", left, top, width: 300, height: 560, transform: `translateY(${bob}px) rotate(${sway}deg) scale(${scale})`, transformOrigin: "0% 0%" }}>
      <svg viewBox="0 0 300 560" width={300} height={560} style={{ overflow: "visible" }}>
        {/* body */}
        <path d="M66 232 Q150 206 234 232 L252 548 H48 Z" fill={JACKET} {...L} />
        <path d="M118 214 L150 300 L182 214 Z" fill="#fff" {...L} />
        <path d="M150 300 V548" {...L} strokeWidth="3.5" />
        <circle cx="146" cy="352" r="4" fill={INK} />
        <circle cx="146" cy="412" r="4" fill={INK} />
        {pose === "pocket" ? (
          <>
            <Arm pts="78,236 52,330 96,380" hand={[100, 384]} />
            <Arm pts="222,236 248,330 204,380" hand={[200, 384]} />
          </>
        ) : null}
        {pose === "point" ? (
          <>
            <Arm pts="78,236 54,332 74,400" hand={[76, 404]} />
            <Arm pts="222,236 264,236 292,196" hand={[296, 190]} />
          </>
        ) : null}
        {pose === "shrug" ? (
          <>
            <Arm pts="78,236 40,296 20,262" hand={[18, 254]} />
            <Arm pts="222,236 260,296 280,262" hand={[282, 254]} />
          </>
        ) : null}
        {pose === "think" ? (
          <>
            <Arm pts="78,236 54,332 74,400" hand={[76, 404]} />
            <Arm pts="222,236 250,320 196,258" hand={[188, 244]} />
          </>
        ) : null}
        {pose === "pocket" ? (
          <>
            <ellipse cx="96" cy="384" rx="28" ry="20" fill={JACKET} {...L} />
            <ellipse cx="204" cy="384" rx="28" ry="20" fill={JACKET} {...L} />
          </>
        ) : null}
        {/* head: a speech bubble (tail points down-left) with round glasses */}
        <path d="M130 192 V218 H170 V192 Z" fill={SKIN} {...L} />
        <path d="M150 8 Q250 8 250 100 Q250 192 150 192 H112 L70 222 L82 184 Q50 160 50 100 Q50 8 150 8 Z" fill="#ffffff" {...L} strokeWidth="5.5" />
        <path d="M118 8 Q126 -10 146 -4 M146 -4 Q150 -22 168 -16" fill="none" {...L} strokeWidth="5" />
        <text x="150" y="62" textAnchor="middle" fontSize="44" fontWeight="700" fill={BLUE}>Aa</text>
        <g {...L} strokeWidth="5">
          <circle cx="112" cy="116" r="26" fill="#eaf3ff" />
          <circle cx="188" cy="116" r="26" fill="#eaf3ff" />
          <path d="M138 116 H162 M86 112 L70 106 M214 112 L230 106" fill="none" />
        </g>
        <circle cx="114" cy="120" r="7" fill={INK} />
        <circle cx="186" cy="120" r="7" fill={INK} />
        <circle cx="86" cy="150" r="9" fill="#ffc9c9" />
        <circle cx="214" cy="150" r="9" fill="#ffc9c9" />
        {amp > 0.1 ? (
          <ellipse cx="150" cy={150 + mh / 2} rx={mw / 2} ry={mh / 2} fill="#4a1c24" stroke={INK} strokeWidth="4" />
        ) : (
          <path d="M126 152 Q150 170 174 152" fill="none" stroke={INK} strokeWidth="5" strokeLinecap="round" />
        )}
      </svg>
    </div>
  );
};

/* ---------------- subtitle + props for one beat ---------------- */

const BeatView: React.FC<{ beat: Beat }> = ({ beat }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const enter = interpolate(frame, [0, 6], [0, 1], { extrapolateRight: "clamp" });
  const n = beat.props.length;
  const k = Math.min(1.5, 670 / beat.props.reduce((acc, p) => acc + unitW(p), 0));
  const size = 200 * k;
  void n;
  return (
    <AbsoluteFill style={{ fontFamily }}>
      <div
        style={{
          position: "absolute",
          top: 330,
          left: 60,
          right: 60,
          textAlign: "center",
          fontFamily,
          fontWeight: 700,
          fontSize: 78,
          lineHeight: 1.36,
          color: INK,
          whiteSpace: "pre-line",
          wordBreak: "keep-all",
          opacity: enter,
          transform: `translateY(${(1 - enter) * 14}px)`,
        }}
      >
        {beat.text}
      </div>
      <div style={{ position: "absolute", left: 380, width: 670, top: 1150 - size / 2, display: "flex", alignItems: "center", justifyContent: "center", gap: 0 }}>
        {beat.props.map((p, i) => (
          <PropView key={`${p}${i}`} name={p} k={k} delay={4 + i * 5} />
        ))}
      </div>
      <div style={{ opacity: 0, fontSize: fps }} />
    </AbsoluteFill>
  );
};

export const Doodle: React.FC<{ readonly file: string; readonly timeline: DoodleTimeline | null }> = ({ timeline }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  if (!timeline) {
    return null;
  }
  const t = frame / fps;
  const starts = timeline.beats.map((b, i) => (i === 0 ? 0 : Math.round(b.a * fps)));
  let cur = 0;
  timeline.beats.forEach((b, i) => {
    if (starts[i] <= frame) {
      cur = i;
    }
  });
  const amp = timeline.amp[Math.min(frame, timeline.amp.length - 1)] ?? 0;
  void t;
  return (
    <AbsoluteFill style={{ backgroundColor: BG, backgroundImage: "radial-gradient(circle at 50% 28%, #fafafa 0, #f4f4f4 38%, #efefef 100%)" }}>
      <Audio src={staticFile(timeline.audio)} />
      {timeline.beats.map((b, i) => {
        const end = i + 1 < timeline.beats.length ? starts[i + 1] : timeline.frames;
        return (
          <Sequence key={i} name={`Beat ${i + 1}`} from={starts[i]} durationInFrames={Math.max(1, end - starts[i])} premountFor={fps}>
            <BeatView beat={b} />
          </Sequence>
        );
      })}
      <Character pose={timeline.beats[cur].pose} amp={amp} />
    </AbsoluteFill>
  );
};

/* ---------------- cover image (1080x1920) ---------------- */

// Hangul in Gaegu is ~0.95em wide, space ~0.3em, digits/latin ~0.55em.
const emWidth = (t: string): number => [...t].reduce((w, c) => w + (c === " " ? 0.3 : /[ㄱ-힣]/.test(c) ? 0.95 : 0.55), 0);
const TITLE_W = 940;

// Title is always exactly 2 lines (never wrapped, never behind the art). Font shrinks 190 -> 110;
// if a line still does not fit, rendering fails loudly: shorten it to ~9 Hangul chars.
const titleSize = (a: string, b: string): number => {
  const w = Math.max(emWidth(a), emWidth(b));
  if (w * 110 > TITLE_W) {
    throw new Error(`Thumbnail title line too long (${w.toFixed(1)}em): "${a}" / "${b}" - shorten to ~9 Hangul chars per line`);
  }
  return Math.min(190, Math.floor(TITLE_W / w));
};

export const DoodleThumb: React.FC<{
  readonly kicker: string;
  readonly line1: string;
  readonly line2: string;
  readonly props: readonly string[];
  readonly pose: Beat["pose"];
  readonly tagline: string;
}> = ({ kicker, line1, line2, props, pose, tagline }) => {
  const size = titleSize(line1, line2);
  const k = Math.min(2, 560 / props.reduce((acc, p) => acc + unitW(p), 0));
  return (
    <AbsoluteFill style={{ fontFamily, backgroundColor: BG, backgroundImage: "radial-gradient(circle at 50% 40%, #fafafa 0, #f4f4f4 40%, #ececec 100%)" }}>
      <div style={{ position: "absolute", top: 290, left: 70, fontSize: 60, fontWeight: 700, color: "#777" }}>{kicker}</div>
      <div style={{ position: "absolute", top: 370, left: 70, right: 70, lineHeight: 1.18, whiteSpace: "nowrap", fontWeight: 700 }}>
        <div style={{ fontSize: size, color: INK }}>{line1}</div>
        <div style={{ fontSize: size, color: RED }}>{line2}</div>
      </div>
      <div style={{ position: "absolute", left: 470, width: 560, top: 1180 - 100 * k, display: "flex", alignItems: "center", justifyContent: "center" }}>
        {props.map((p, i) => (
          <PropView key={`${p}${i}`} name={p} k={k} delay={0} />
        ))}
      </div>
      <Character pose={pose} amp={0} top={950} left={40} scale={1.3} />
      <div style={{ position: "absolute", left: 70, top: 790, fontSize: 70, fontWeight: 700, color: INK, background: "linear-gradient(transparent 55%, #ffe36b 55%)", padding: "0 14px" }}>{tagline}</div>
    </AbsoluteFill>
  );
};
