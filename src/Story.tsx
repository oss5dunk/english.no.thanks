import { Audio } from "@remotion/media";
import { loadFont } from "@remotion/google-fonts/Gaegu";
import React from "react";
import { AbsoluteFill, Easing, interpolate, Sequence, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import type { Beat, DoodleTimeline } from "./Doodle";

/* "Story line" style: warm page, hand-drawn timeline, words that are characters.
   `have` walks the line and brings the finished state (a parcel) from the past to now. */

const { fontFamily } = loadFont("normal", { weights: ["700"], subsets: ["korean", "latin"] });
const SUB_FONT = "'Malgun Gothic', 'Apple SD Gothic Neo', 'NanumGothic', sans-serif";

const BG = "#fffaf0";
const INK = "#2b2a33";
const FADED = "#b9b4a8";
const TEAL = "#0f8b7e"; // have / has
const PLUM = "#7b4fa3"; // past participle
const SUN = "#f2a516"; // now

const LINE_Y = 960;
const PAST_X = 250;
const NOW_X = 820;

export type StoryArt = "hook" | "carry" | "walk" | "past" | "pastonly" | "full" | "fullnow" | "gone" | "gonenow" | "recap";
/* ---------------- hand-drawn primitives ---------------- */

const wobble = (x1: number, y1: number, x2: number, y2: number, seed = 0): string => {
  const n = 14;
  let d = `M${x1} ${y1}`;
  for (let i = 1; i <= n; i++) {
    const t = i / n;
    const j = i === n ? 0 : Math.sin(i * 2.7 + seed) * 2.6;
    d += ` L${(x1 + (x2 - x1) * t).toFixed(1)} ${(y1 + (y2 - y1) * t + j).toFixed(1)}`;
  }
  return d;
};

const Stroke: React.FC<{ d: string; color?: string; w?: number; draw?: number; fill?: string }> = ({ d, color = INK, w = 6, draw = 1, fill = "none" }) => (
  <path d={d} fill={fill} stroke={color} strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" pathLength={1} strokeDasharray={1} strokeDashoffset={1 - draw} />
);

const Label: React.FC<{ x: number; y: number; size?: number; color?: string; children: React.ReactNode; anchor?: "start" | "middle" | "end" }> = ({
  x,
  y,
  size = 60,
  color = INK,
  children,
  anchor = "middle",
}) => (
  <text x={x} y={y} textAnchor={anchor} fontFamily={fontFamily} fontWeight={700} fontSize={size} fill={color}>
    {children}
  </text>
);

const useIn = (delay = 0) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  return spring({ frame: frame - delay, fps, config: { damping: 13, stiffness: 120 } });
};

const useSlide = (from: number, to: number, start: number, dur: number) => {
  const frame = useCurrentFrame();
  return interpolate(frame, [start, start + dur], [from, to], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.inOut(Easing.cubic) });
};

const Pop: React.FC<{ x: number; y: number; delay?: number; children: React.ReactNode }> = ({ x, y, delay = 0, children }) => {
  const p = useIn(delay);
  return (
    <g transform={`translate(${x} ${y}) scale(${0.3 + 0.7 * p})`} opacity={Math.min(1, p * 2)}>
      {children}
    </g>
  );
};

const Timeline: React.FC<{ y?: number; draw?: number; past?: boolean; now?: boolean; dim?: "now" | "past"; from?: string; to?: string }> = ({ y = LINE_Y, draw = 1, past = true, now = true, dim, from = "과거", to = "지금" }) => (
  <g>
    <Stroke d={wobble(90, y, 990, y, 1)} draw={draw} />
    <Stroke d={`M958 ${y - 24} L994 ${y} L958 ${y + 24}`} draw={draw > 0.95 ? 1 : 0} />
    {past ? (
      <>
        <Stroke d={`M${PAST_X} ${y - 18} V${y + 18}`} />
        <Label x={PAST_X} y={y + 82} color={dim === "past" ? FADED : INK}>{from}</Label>
      </>
    ) : null}
    {now ? (
      <>
        <Stroke d={`M${NOW_X} ${y - 18} V${y + 18}`} color={dim === "now" ? FADED : SUN} />
        <Label x={NOW_X} y={y + 82} color={dim === "now" ? FADED : SUN}>{to}</Label>
      </>
    ) : null}
  </g>
);

// Rough text width in ems: Hangul ~0.95, latin ~0.55.
const emWidth = (t: string): number => [...t].reduce((w, c) => w + (c === " " ? 0.3 : /[ㄱ-힣]/.test(c) ? 0.95 : 0.55), 0);

/* ---------------- characters ---------------- */

/** The word `have` as a little walker holding whatever it carries above its head. Origin = feet. */
const Walker: React.FC<{ word?: string; walking?: boolean; carry?: React.ReactNode; happy?: boolean }> = ({ word = "have", walking, carry, happy = true }) => {
  const frame = useCurrentFrame();
  const s = walking ? Math.sin(frame / 2.6) : 0;
  const bob = walking ? -Math.abs(Math.cos(frame / 2.6)) * 10 : Math.sin(frame / 12) * 3;
  return (
    <g>
      <Stroke d={`M-38 -86 L${-46 + s * 26} -4 h-18`} color={TEAL} w={11} />
      <Stroke d={`M38 -86 L${46 - s * 26} -4 h18`} color={TEAL} w={11} />
      <g transform={`translate(0 ${bob})`}>
        <rect x={-112} y={-196} width={224} height={116} rx={54} fill="#dff3ef" stroke={TEAL} strokeWidth={9} />
        <Label x={0} y={-116} size={92} color={TEAL}>{word}</Label>
        <circle cx={-88} cy={-166} r={7} fill={INK} />
        <circle cx={88} cy={-166} r={7} fill={INK} />
        {happy ? null : <Stroke d="M-14 -96 q14 -10 28 0" w={5} />}
        {carry ? (
          <>
            <Stroke d="M-108 -140 Q-146 -200 -78 -246" color={TEAL} w={11} />
            <Stroke d="M108 -140 Q146 -200 78 -246" color={TEAL} w={11} />
            <g transform="translate(0 -266)">{carry}</g>
          </>
        ) : (
          <>
            <Stroke d={`M-108 -136 q-46 14 -50 ${52 + s * 12}`} color={TEAL} w={11} />
            <Stroke d={`M108 -136 q46 14 50 ${52 - s * 12}`} color={TEAL} w={11} />
          </>
        )}
      </g>
    </g>
  );
};

/** A parcel labelled with the finished state. Origin = centre. */
const Parcel: React.FC<{ word: string; w?: number }> = ({ word, w = 270 }) => (
  <g>
    <rect x={-w / 2} y={-56} width={w} height={112} rx={18} fill="#f0e6fa" stroke={PLUM} strokeWidth={8} />
    <Stroke d={`M${-w / 2 + 16} -34 H${-w / 2 + 44}`} color={PLUM} w={5} />
    <Label x={0} y={24} size={74} color={PLUM}>{word}</Label>
  </g>
);

const Phone: React.FC<{ level: number; unknown?: boolean }> = ({ level, unknown }) => (
  <g>
    <rect x={-100} y={-180} width={200} height={360} rx={34} fill="#fff" stroke={INK} strokeWidth={9} />
    <Stroke d="M-30 -150 H30" />
    <rect x={-56} y={-92} width={112} height={196} rx={14} fill="none" stroke={INK} strokeWidth={7} />
    <rect x={-22} y={-112} width={44} height={20} rx={6} fill={INK} />
    {unknown ? (
      <Label x={0} y={42} size={130} color={FADED}>?</Label>
    ) : (
      <rect x={-44} y={92 - 172 * level} width={88} height={172 * level} rx={8} fill="#3fae5a" />
    )}
  </g>
);

const House: React.FC = () => (
  <g>
    <Stroke d="M-110 0 V-130 L0 -220 L110 -130 V0 Z" w={8} fill="#fdeccb" />
    <Stroke d="M-26 0 V-76 H26 V0" w={7} />
  </g>
);

const Friend: React.FC<{ walking?: boolean }> = ({ walking }) => {
  const frame = useCurrentFrame();
  const s = walking ? Math.sin(frame / 2.6) * 24 : 0;
  return (
    <g>
      <circle cx={0} cy={-170} r={40} fill="#fff" stroke={INK} strokeWidth={8} />
      <Stroke d="M-42 -184 Q-6 -232 40 -190" w={14} />
      <Stroke d="M0 -130 V-62" w={9} />
      <Stroke d={`M0 -62 L${-26 + s} 0 M0 -62 L${26 - s} 0`} w={9} />
      <Stroke d={`M0 -116 L${-36 - s} -76 M0 -116 L${36 + s} -76`} w={8} />
    </g>
  );
};

const Sentence: React.FC<{ y: number; parts: readonly [string, string][] }> = ({ y, parts }) => (
  <text x={540} y={y} textAnchor="middle" fontFamily={fontFamily} fontWeight={700} fontSize={90}>
    {parts.map(([t, c], i) => (
      <tspan key={i} fill={c}>{t}</tspan>
    ))}
  </text>
);

/* ---------------- one drawing per scene ---------------- */

const Hook: React.FC = () => {
  const x = useSlide(-160, 370, 0, 30);
  const q = useIn(30);
  return (
    <g>
      <Timeline past={false} now={false} />
      <g transform={`translate(${x} ${LINE_Y})`}>
        <Walker walking={x < 369} happy={false} />
      </g>
      <Pop x={720} y={LINE_Y - 130} delay={14}>
        <Parcel word="과거분사" />
      </Pop>
      <Label x={540} y={640} size={Math.round(230 * q)} color={SUN}>?</Label>
    </g>
  );
};

const Carry: React.FC = () => {
  const drop = useSlide(440, LINE_Y - 266, 8, 22);
  const caught = useCurrentFrame() >= 30;
  return (
    <g>
      <Timeline past={false} now={false} />
      <g transform={`translate(540 ${LINE_Y})`}>
        <Walker carry={caught ? <Parcel word="p.p." w={230} /> : <g />} />
      </g>
      {caught ? null : (
        <g transform={`translate(540 ${drop})`}>
          <Parcel word="p.p." w={230} />
        </g>
      )}
      <Pop x={860} y={650} delay={34}>
        <Label x={0} y={0} size={72} color={TEAL}>가지고 있다</Label>
      </Pop>
    </g>
  );
};

const Walk: React.FC = () => {
  const x = useSlide(PAST_X, NOW_X, 14, 62);
  const moving = x > PAST_X && x < NOW_X;
  return (
    <g>
      <Timeline />
      <Stroke d={wobble(PAST_X, LINE_Y, Math.max(x, PAST_X + 1), LINE_Y, 1)} color={TEAL} w={13} />
      <g transform={`translate(${x} ${LINE_Y - 8})`}>
        <Walker walking={moving} carry={<Parcel word="p.p." w={230} />} />
      </g>
    </g>
  );
};

const Past: React.FC<{ only?: boolean }> = ({ only }) => {
  const draw = useSlide(0, 1, 0, 16);
  return (
    <g>
      {only ? <Sentence y={420} parts={[["I ", INK], ["charged", PLUM], [" my phone.", INK]]} /> : null}
      <Timeline draw={only ? 1 : draw} dim="now" />
      <Pop x={PAST_X} y={LINE_Y - 76} delay={only ? 0 : 12}>
        <Parcel word="charged" w={300} />
      </Pop>
      {only ? (
        <>
          <Pop x={NOW_X} y={LINE_Y - 250} delay={6}>
            <Phone level={0} unknown />
          </Pop>
          <Pop x={PAST_X} y={LINE_Y - 250} delay={16}>
            <Label x={0} y={0} color={PLUM}>여기서 끝!</Label>
          </Pop>
        </>
      ) : null}
    </g>
  );
};

const Full: React.FC = () => {
  const x = useSlide(PAST_X, NOW_X, 12, 46);
  return (
    <g>
      <Timeline />
      <Stroke d={wobble(PAST_X, LINE_Y, Math.max(x, PAST_X + 1), LINE_Y, 1)} color={TEAL} w={13} />
      <g transform={`translate(${x} ${LINE_Y - 8})`}>
        <Walker walking={x > PAST_X && x < NOW_X} carry={<Parcel word="charged" w={300} />} />
      </g>
    </g>
  );
};

const FullNow: React.FC = () => {
  const level = useSlide(0.15, 1, 20, 40);
  return (
    <g>
      <Sentence y={420} parts={[["I ", INK], ["have ", TEAL], ["charged", PLUM], [" my phone.", INK]]} />
      <Timeline />
      <Stroke d={wobble(PAST_X, LINE_Y, NOW_X, LINE_Y, 1)} color={TEAL} w={13} />
      <g transform={`translate(${NOW_X} ${LINE_Y - 8})`}>
        <Walker carry={<Parcel word="charged" w={300} />} />
      </g>
      <Pop x={330} y={690} delay={8}>
        <Phone level={level} />
      </Pop>
    </g>
  );
};

const Gone: React.FC<{ now?: boolean }> = ({ now }) => {
  const friend = useSlide(560, 350, 4, 34);
  const have = useSlide(PAST_X, NOW_X, 18, 44);
  const hx = now ? NOW_X : have;
  return (
    <g>
      {now ? <Sentence y={420} parts={[["She ", INK], ["has ", TEAL], ["gone", PLUM], [" home.", INK]]} /> : null}
      <g transform={`translate(190 620) scale(0.8)`}>
        <House />
      </g>
      <g transform={`translate(${now ? 340 : friend} 620) scale(${now ? 0.55 : 0.7})`}>
        <Friend walking={!now && friend > 351} />
      </g>
      <Timeline />
      <Stroke d={wobble(PAST_X, LINE_Y, Math.max(hx, PAST_X + 1), LINE_Y, 1)} color={TEAL} w={13} />
      <g transform={`translate(${hx} ${LINE_Y - 8})`}>
        <Walker word="has" walking={!now && hx > PAST_X && hx < NOW_X} carry={<Parcel word="gone" w={230} />} />
      </g>
      {now ? (
        <Pop x={660} y={560} delay={10}>
          <rect x={-150} y={-66} width={300} height={100} rx={40} fill="#fff" stroke={SUN} strokeWidth={8} />
          <Label x={0} y={4} size={62}>여기 없음!</Label>
        </Pop>
      ) : null}
    </g>
  );
};

const Recap: React.FC = () => (
  <g>
    <Timeline />
    <Stroke d={wobble(PAST_X, LINE_Y, NOW_X, LINE_Y, 1)} color={TEAL} w={13} />
    <g transform={`translate(${NOW_X - 20} ${LINE_Y - 8})`}>
      <Walker carry={<Parcel word="p.p." w={230} />} />
    </g>
    <Pop x={540} y={430} delay={8}>
      <Label x={0} y={0} size={110}>
        <tspan fill={TEAL}>have</tspan> + <tspan fill={PLUM}>p.p.</tspan>
      </Label>
    </Pop>
    <Pop x={330} y={700} delay={18}>
      <Label x={0} y={0} size={66}>과거 → <tspan fill={SUN}>지금까지</tspan></Label>
    </Pop>
  </g>
);

const ART: Record<StoryArt, React.ReactElement> = {
  hook: <Hook />,
  carry: <Carry />,
  walk: <Walk />,
  past: <Past />,
  pastonly: <Past only />,
  full: <Full />,
  fullnow: <FullNow />,
  gone: <Gone />,
  gonenow: <Gone now />,
  recap: <Recap />,
};

/* ---------------- generic scenes, driven by beat fields (word, load, icon, ...) ---------------- */

const ICONS: Record<string, React.ReactElement> = {
  face: (
    <g>
      <circle r={105} fill="#fdeccb" stroke={INK} strokeWidth={8} />
      <circle cx={-38} cy={-22} r={11} fill={INK} />
      <circle cx={38} cy={-22} r={11} fill={INK} />
      <Stroke d="M-48 28 Q0 82 48 28" w={9} />
    </g>
  ),
  phone: <Phone level={0.15} />,
  house: (
    <g transform="translate(0 100)">
      <House />
    </g>
  ),
  laptop: (
    <g>
      <rect x={-120} y={-95} width={240} height={160} rx={14} fill="#fff" stroke={INK} strokeWidth={8} />
      <Stroke d="M-160 95 H160 L130 65 H-130 Z" w={8} fill="#e8e4da" />
    </g>
  ),
  tv: (
    <g>
      <rect x={-135} y={-90} width={270} height={180} rx={20} fill="#e6f0ff" stroke={INK} strokeWidth={8} />
      <Stroke d="M-50 -135 L0 -90 L50 -135" w={7} />
      <Stroke d="M-28 -38 L38 0 L-28 38 Z" w={8} fill="#fff" />
    </g>
  ),
  meal: (
    <g>
      <Stroke d="M-130 0 Q-110 100 0 100 Q110 100 130 0 Z" w={8} fill="#fff" />
      <Stroke d="M-105 0 Q-70 -70 0 -55 Q70 -75 105 0" w={8} fill="#fdeccb" />
      <Stroke d="M-40 -90 q-20 -22 0 -44 M30 -90 q-20 -22 0 -44" color={FADED} w={7} />
    </g>
  ),
  tree: (
    <g>
      <Stroke d="M0 110 V10" w={16} />
      <circle cy={-35} r={85} fill="#cdeac4" stroke={INK} strokeWidth={8} />
    </g>
  ),
  note: (
    <g>
      <Stroke d="M-40 60 V-100 L80 -125 V35" w={11} />
      <ellipse cx={-72} cy={62} rx={36} ry={28} fill={INK} />
      <ellipse cx={48} cy={38} rx={36} ry={28} fill={INK} />
    </g>
  ),
};

const Head: React.FC<{ text: string; load?: string }> = ({ text, load }) => {
  const parts = text.split(new RegExp(`(\\bha(?:ve|s|d)\\b${load && /^[a-z ]+$/i.test(load) ? `|${load}` : ""})`, "g"));
  return (
    <text x={540} y={420} textAnchor="middle" fontFamily={fontFamily} fontWeight={700} fontSize={Math.min(90, Math.floor(1900 / Math.max(1, text.length)))}>
      {parts.map((t, i) => (
        <tspan key={i} fill={/^ha(ve|s|d)$/.test(t) ? TEAL : t === load ? PLUM : INK}>{t}</tspan>
      ))}
    </text>
  );
};

const parcelWidth = (t: string) => Math.max(230, Math.ceil(emWidth(t) * 74) + 60);

const Generic: React.FC<{ beat: Beat }> = ({ beat }) => {
  const { art, word = "have", load = "p.p.", icon, note, head, frm, to } = beat;
  const timed = Boolean(frm || to);
  const walks = art === "walk" || art === "say" || art === "hook" || art === "ask";
  const start = timed ? PAST_X : 220;
  const end = timed ? NOW_X : 700;
  const slid = useSlide(start, end, 6, 44);
  const x = walks ? slid : end;
  return (
    <g>
      {head ? <Head text={head} load={load} /> : null}
      <Timeline past={timed} now={timed} from={frm} to={to} />
      {timed ? <Stroke d={wobble(PAST_X, LINE_Y, Math.max(x, PAST_X + 1), LINE_Y, 1)} color={TEAL} w={13} /> : null}
      <g transform={`translate(${x} ${LINE_Y - 8})`}>
        <Walker word={word} walking={x > start && x < end} happy={art !== "ask"} carry={<Parcel word={load} w={parcelWidth(load)} />} />
      </g>
      {icon ? (
        <Pop x={250} y={timed ? 590 : 680} delay={10}>
          <g transform={timed ? "scale(0.75)" : undefined}>{ICONS[icon]}</g>
        </Pop>
      ) : null}
      {art === "ask" ? (
        <Pop x={800} y={600} delay={18}>
          <Label x={0} y={0} size={200} color={SUN}>?</Label>
        </Pop>
      ) : null}
      {note ? (
        <Pop x={700} y={560} delay={14}>
          <rect x={-170} y={-66} width={340} height={100} rx={40} fill="#fff" stroke={SUN} strokeWidth={8} />
          <Label x={0} y={4} size={60}>{note}</Label>
        </Pop>
      ) : null}
    </g>
  );
};

const GENERIC = new Set(["walk", "say", "done", "tip", "ask", "recap", "hook"]);

/* ---------------- subtitle under the drawing ---------------- */

const colorWords = (text: string): React.ReactNode =>
  text.split(/(have|has|had|charged|gone|started|made|과거분사)/g).map((t, i) => {
    const color = t === "have" || t === "has" || t === "had" ? TEAL : ["charged", "gone", "started", "made", "과거분사"].includes(t) ? PLUM : undefined;
    return color ? <span key={i} style={{ color }}>{t}</span> : t;
  });

const Subtitle: React.FC<{ text: string }> = ({ text }) => {
  const frame = useCurrentFrame();
  const enter = interpolate(frame, [0, 6], [0, 1], { extrapolateRight: "clamp" });
  return (
    <div
      style={{
        position: "absolute",
        top: 1140,
        left: 60,
        right: 60,
        textAlign: "center",
        whiteSpace: "pre-line",
        wordBreak: "keep-all",
        fontFamily: SUB_FONT,
        fontWeight: 700,
        fontSize: 62,
        lineHeight: 1.45,
        color: INK,
        opacity: enter,
        transform: `translateY(${(1 - enter) * 12}px)`,
      }}
    >
      {colorWords(text)}
    </div>
  );
};

const Handle: React.FC = () => (
  <div style={{ position: "absolute", top: 1470, left: 0, right: 0, textAlign: "center", fontFamily: SUB_FONT, fontSize: 32, color: FADED }}>@english.no.thanks</div>
);

export const Story: React.FC<{ readonly timeline: DoodleTimeline | null }> = ({ timeline }) => {
  const { fps } = useVideoConfig();
  if (!timeline) {
    return null;
  }
  const starts = timeline.beats.map((b, i) => (i === 0 ? 0 : Math.round(b.a * fps)));
  return (
    <AbsoluteFill style={{ backgroundColor: BG }}>
      <Audio src={staticFile(timeline.audio)} />
      {timeline.beats.map((b, i) => {
        const end = i + 1 < timeline.beats.length ? starts[i + 1] : timeline.frames;
        return (
          <Sequence key={i} name={`Beat ${i + 1} ${b.art}`} from={starts[i]} durationInFrames={Math.max(1, end - starts[i])} premountFor={fps}>
            <svg viewBox="0 0 1080 1920" width={1080} height={1920}>
              {b.word && GENERIC.has(b.art ?? "") ? <Generic beat={b} /> : ART[b.art as StoryArt]}
            </svg>
            <Subtitle text={b.text} />
          </Sequence>
        );
      })}
      <Handle />
    </AbsoluteFill>
  );
};

/* ---------------- cover image ---------------- */

// Shrink a title line so it stays on one row.
const fit = (t: string, max: number): number => Math.min(max, Math.floor(960 / emWidth(t)));

export const StoryThumb: React.FC<{ readonly line1: string; readonly line2: string; readonly tagline: string; readonly props: readonly string[] }> = ({ line1, line2, tagline, props }) => (
  <AbsoluteFill style={{ backgroundColor: BG, fontFamily }}>
    <div style={{ position: "absolute", top: 330, left: 0, right: 0, textAlign: "center", fontWeight: 700, lineHeight: 1.2 }}>
      <div style={{ fontSize: fit(line1, 120), color: INK }}>{line1}</div>
      <div style={{ fontSize: fit(line2, 170), color: TEAL }}>{line2}</div>
    </div>
    <svg viewBox="0 0 1080 1920" width={1080} height={1920} style={{ position: "absolute" }}>
      <g transform="translate(0 260)">
        <Timeline />
        <Stroke d={wobble(PAST_X, LINE_Y, NOW_X, LINE_Y, 1)} color={TEAL} w={13} />
        <g transform={`translate(540 ${LINE_Y - 8}) scale(1.3)`}>
          <Walker word={line2.startsWith("has") ? "has" : line2.startsWith("had") || line1.startsWith("had") ? "had" : "have"} carry={<Parcel word={props[0] ?? "p.p."} w={230} />} />
        </g>
      </g>
    </svg>
    <div style={{ position: "absolute", top: 1400, left: 0, right: 0, textAlign: "center", fontSize: Math.min(72, Math.floor(1900 / tagline.length)), fontWeight: 700, color: INK }}>
      <span style={{ background: "linear-gradient(transparent 55%, #ffe08a 55%)", padding: "0 14px" }}>{tagline}</span>
    </div>
  </AbsoluteFill>
);
