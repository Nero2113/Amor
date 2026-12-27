import { useEffect, useState } from "react";
import {
  AbsoluteFill,
  Easing,
  Img,
  Sequence,
  continueRender,
  delayRender,
  interpolate,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { C, COPY, F } from "./theme";

export type Layout = "vertical" | "landscape";
export const DURATION = 540; // 18 s at 30 fps

// Transitions live here at the root, never inside scenes. xIn: crossfade frames into the scene
// (0 = hard cut; used between text-heavy scenes so text never double-exposes).
const SCENES: {
  id: string;
  from: number;
  to: number;
  xIn: number;
  El: (p: { layout: Layout }) => JSX.Element;
}[] = [
  { id: "hook", from: 0, to: 66, xIn: 0, El: Hook },
  { id: "product", from: 60, to: 96, xIn: 6, El: Product },
  { id: "match", from: 96, to: 168, xIn: 0, El: Match },
  { id: "plan", from: 168, to: 264, xIn: 0, El: Plan },
  { id: "money", from: 264, to: 438, xIn: 0, El: Money },
  { id: "end", from: 432, to: DURATION, xIn: 6, El: EndCard },
];

const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
const ease = Easing.bezier(0.22, 1, 0.36, 1);
const io = (f: number, a: number, b: number, c = 0, d = 1) =>
  interpolate(f, [a, b], [c, d], { ...clamp, easing: ease });
const pop = (f: number, at: number, damping = 12, stiffness = 170) =>
  spring({ frame: f - at, fps: 30, config: { damping, stiffness } });

function useFonts() {
  const [handle] = useState(() => delayRender("fonts"));
  useEffect(() => {
    const w = (n: string) => staticFile(`fonts/nunito-latin-${n}-normal.woff2`);
    const faces = [
      ...["400", "700", "800", "900"].map(
        (n) => new FontFace(F.body, `url(${w(n)})`, { weight: n }),
      ),
      new FontFace(F.display, `url(${staticFile("fonts/anton-latin-400-normal.woff2")})`),
    ];
    Promise.all(faces.map((f) => f.load())).then((loaded) => {
      loaded.forEach((f) => document.fonts.add(f));
      continueRender(handle);
    });
  }, [handle]);
}

export const LaunchVideo = ({ layout }: { layout: Layout }) => {
  useFonts();
  const frame = useCurrentFrame();
  return (
    <AbsoluteFill style={{ background: C.ink, fontFamily: F.body, color: C.peach }}>
      {SCENES.map(({ id, from, to, xIn, El }, i) => {
        const next = SCENES[i + 1];
        const fadeIn = xIn ? interpolate(frame, [from, from + xIn], [0, 1], clamp) : 1;
        const xOut = next?.xIn ?? 0;
        const fadeOut = xOut ? interpolate(frame, [to - xOut, to], [1, 0], clamp) : 1;
        // Hard cuts: the outgoing scene simply ends where the next begins.
        const end = xOut ? to : next ? next.from : to;
        return (
          <Sequence key={id} from={from} durationInFrames={end - from} name={id}>
            <AbsoluteFill style={{ opacity: Math.min(fadeIn, fadeOut) }}>
              <El layout={layout} />
            </AbsoluteFill>
          </Sequence>
        );
      })}
      <Grain />
    </AbsoluteFill>
  );
};

/* ---------- shared bits (styled after the real components) ---------- */

const Pin = ({ size, heart = C.wine }: { size: number; heart?: string }) => (
  <svg viewBox="0 0 74 100" style={{ height: size, width: "auto" }}>
    <path d="M37 98 C37 98 4 62 4 37 A33 33 0 0 1 70 37 C70 62 37 98 37 98Z" fill={C.coral} />
    <path
      d="M37 52 C29 46 23 41 23 34 A7 7 0 0 1 37 31 A7 7 0 0 1 51 34 C51 41 45 46 37 52Z"
      fill={heart}
    />
  </svg>
);

// Logo.tsx onBrand: coral pin, wine heart, gold wordmark; gap 0.25em, tracking -0.03em.
const Logo = ({ size }: { size: number }) => (
  <div style={{ display: "flex", alignItems: "center", gap: size * 0.25, fontSize: size }}>
    <Pin size={size * 1.1} />
    <span style={{ fontWeight: 900, letterSpacing: "-0.03em", color: C.gold, lineHeight: 1.2 }}>
      amor
    </span>
  </div>
);

const Bg = ({ src, dim = 0.55, zoom = 0.08 }: { src: string; dim?: number; zoom?: number }) => {
  const f = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  return (
    <AbsoluteFill>
      <Img
        src={staticFile(src)}
        style={{
          width: "100%",
          height: "100%",
          objectFit: "cover",
          transform: `scale(${1.05 + zoom * (f / Math.max(1, durationInFrames))})`,
        }}
      />
      <AbsoluteFill style={{ background: `rgba(16,4,8,${dim})` }} />
    </AbsoluteFill>
  );
};

const Grain = () => (
  <AbsoluteFill
    style={{
      pointerEvents: "none",
      opacity: 0.08,
      mixBlendMode: "overlay",
      backgroundImage:
        "url(\"data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='220' height='220'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='.9' numOctaves='3' stitchTiles='stitch'/></filter><rect width='100%' height='100%' filter='url(%23n)'/></svg>\")",
    }}
  />
);

// MessageBubble.tsx: mine = wine + white, theirs = white + ink; 14px radius, 4px tail corner.
const Bubble = ({
  text,
  mine,
  size,
  style,
}: {
  text: string;
  mine?: boolean;
  size: number;
  style?: React.CSSProperties;
}) => (
  <div
    style={
      {
        alignSelf: mine ? "flex-end" : "flex-start",
        width: "fit-content",
        maxWidth: "80%",
        padding: `${size * 0.4}px ${size * 0.6}px`,
        borderRadius: size * 0.45,
        [mine ? "borderBottomRightRadius" : "borderBottomLeftRadius"]: size * 0.12,
        background: mine ? C.wine : C.white,
        color: mine ? C.white : C.deep,
        fontWeight: 700,
        fontSize: size,
        lineHeight: 1.25,
        textWrap: "balance",
        boxShadow: "0 6px 18px rgba(0,0,0,.28)",
        ...style,
      } as React.CSSProperties
    }
  >
    {text}
  </div>
);

const Tape = ({
  w = 170,
  h = 48,
  style,
}: {
  w?: number;
  h?: number;
  style?: React.CSSProperties;
}) => (
  <div
    style={{
      position: "absolute",
      width: w,
      height: h,
      background: "rgba(255,181,71,.85)",
      ...style,
    }}
  />
);

// Button.tsx taped button: tilted -1.2deg, soft shadow, small tape at the top-left.
const TapedButton = ({
  label,
  size,
  bg = C.coral,
  color = C.deep,
  tape = "rgba(255,181,71,.85)",
  pressed = 0,
}: {
  label: string;
  size: number;
  bg?: string;
  color?: string;
  tape?: string;
  pressed?: number;
}) => (
  <span
    style={{
      position: "relative",
      display: "inline-block",
      fontWeight: 800,
      fontSize: size,
      background: bg,
      color,
      padding: `${size * 0.45}px ${size * 0.85}px`,
      borderRadius: 6,
      lineHeight: 1.2,
      whiteSpace: "nowrap",
      transform: `rotate(${-1.2 * (1 - pressed)}deg) scale(${1 - 0.06 * pressed})`,
      boxShadow: "0 3px 8px rgba(46,10,20,.25)",
    }}
  >
    <span
      style={{
        position: "absolute",
        top: -size * 0.22,
        left: size * 0.4,
        width: size * 0.95,
        height: size * 0.38,
        background: tape,
        transform: "rotate(-6deg)",
      }}
    />
    {label}
  </span>
);

/* ---------- 1. Hook: the talking stage (0–2.2 s) ---------- */

const HOOK_MSGS: { t: string; mine?: boolean }[] = [
  { t: "hey" },
  { t: "wyd", mine: true },
  { t: "hey" },
  { t: "wyd 👀", mine: true },
  { t: "we should link up" },
  { t: "wyd", mine: true },
];

const HookHeadline = ({ size }: { size: number }) => (
  <div
    style={{
      fontFamily: F.display,
      fontSize: size,
      lineHeight: 1.02,
      textTransform: "uppercase",
      color: C.white,
      textShadow: "0 8px 30px rgba(0,0,0,.6)",
    }}
  >
    Day <span style={{ color: C.coral }}>47</span>
    <br />
    of the talking stage.
  </div>
);

function Hook({ layout }: { layout: Layout }) {
  const f = useCurrentFrame();
  const v = layout === "vertical";
  const bubbles = HOOK_MSGS.map((m, i) => {
    const a = i * 7;
    const q = pop(f, a, 14, 180);
    const old = interpolate(f, [a + 14, a + 30], [1, 0.55], clamp);
    return (
      <Bubble
        key={i}
        text={m.t}
        mine={m.mine}
        size={v ? 50 : 44}
        style={{
          opacity: Math.min(q, old),
          transform: `translateY(${(1 - q) * 40}px) scale(${0.85 + 0.15 * q})`,
        }}
      />
    );
  });
  // The headline is on screen from frame 0 (that frame is the thumbnail); it only settles.
  const settle = io(f, 0, 14);
  const head = (
    <div style={{ transform: `translateY(${(1 - settle) * 16}px)` }}>
      <HookHeadline size={v ? 126 : 120} />
    </div>
  );
  return (
    <AbsoluteFill>
      <Bg src="img/02-rain.jpg" dim={0.5} />
      {v ? (
        // Kept clear of the Reels/TikTok top bar, right rail and caption band.
        <AbsoluteFill
          style={{ padding: "230px 150px 400px 70px", justifyContent: "space-between" }}
        >
          {head}
          <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>{bubbles}</div>
        </AbsoluteFill>
      ) : (
        <AbsoluteFill
          style={{ flexDirection: "row", alignItems: "center", padding: "0 130px", gap: 100 }}
        >
          <div style={{ flex: 1.1 }}>{head}</div>
          <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: 18 }}>
            {bubbles}
          </div>
        </AbsoluteFill>
      )}
    </AbsoluteFill>
  );
}

/* ---------- 2. Product in: logo only (2.0–3.2 s) ---------- */

function Product({ layout }: { layout: Layout }) {
  const f = useCurrentFrame();
  const v = layout === "vertical";
  const drop = pop(f, 5, 11, 170); // lands after the crossfade, so it never sits on the hook text
  return (
    <AbsoluteFill style={{ background: C.wine, alignItems: "center", justifyContent: "center" }}>
      <div
        style={{
          opacity: drop,
          transform: `translateY(${(1 - drop) * -180}px) scale(${0.75 + 0.25 * drop})`,
        }}
      >
        <Logo size={v ? 200 : 210} />
      </div>
    </AbsoluteFill>
  );
}

/* ---------- 3. Match + the 72-hour rule (3.2–5.6 s) ---------- */

function Match({ layout }: { layout: Layout }) {
  const f = useCurrentFrame();
  const v = layout === "vertical";
  const card = pop(f, 0, 9, 170);
  const rule = io(f, 18, 30);
  const polaroid = (
    <div
      style={{
        position: "relative",
        background: C.white,
        padding: "22px 22px 92px",
        width: v ? 640 : 600,
        transform: `rotate(-3deg) scale(${0.5 + 0.5 * card})`,
        opacity: Math.min(1, card * 1.5),
        boxShadow: "0 30px 70px rgba(0,0,0,.5)",
      }}
    >
      <Img
        src={staticFile("img/06-drinks.jpg")}
        style={{ width: "100%", height: v ? 600 : 470, objectFit: "cover", display: "block" }}
      />
      <div
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          bottom: 18,
          textAlign: "center",
          fontWeight: 900,
          fontSize: 58,
          color: C.wine,
          lineHeight: 1.2,
        }}
      >
        {COPY.match}
      </div>
      <Tape style={{ top: -22, left: 60, transform: "rotate(-5deg)" }} />
    </div>
  );
  const line = (
    <div
      style={
        {
          fontWeight: 900,
          fontSize: v ? 62 : 64,
          color: C.white,
          opacity: rule,
          transform: `translateY(${(1 - rule) * 24}px)`,
          textAlign: v ? "center" : "left",
          maxWidth: v ? 900 : 720,
          lineHeight: 1.2,
          textWrap: "balance",
          textShadow: "0 6px 20px rgba(0,0,0,.6)",
        } as React.CSSProperties
      }
    >
      {COPY.matchRule}
    </div>
  );
  return (
    <AbsoluteFill
      style={{ background: `radial-gradient(circle at 50% 40%, ${C.wine}, ${C.deep} 72%)` }}
    >
      {v ? (
        <AbsoluteFill
          style={{
            alignItems: "center",
            justifyContent: "center",
            gap: 80,
            padding: "200px 60px 360px",
          }}
        >
          {polaroid}
          {line}
        </AbsoluteFill>
      ) : (
        <AbsoluteFill
          style={{
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "center",
            gap: 120,
            padding: 100,
          }}
        >
          {polaroid}
          {line}
        </AbsoluteFill>
      )}
    </AbsoluteFill>
  );
}

/* ---------- 4. Plan a date (5.6–8.8 s): the real light sheet ---------- */

function Plan({ layout }: { layout: Layout }) {
  const f = useCurrentFrame();
  const v = layout === "vertical";
  const sheetIn = pop(f, 0, 16, 150);
  const chosen = f > 16;
  const toTimes = f > 30;
  const press = interpolate(f, [62, 66, 74], [0, 1, 0], clamp);
  const tab = (label: string, n: number, on: boolean) => (
    <span
      key={label}
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: 14,
        fontWeight: 700,
        fontSize: 40,
        padding: "14px 30px",
        borderRadius: 999,
        background: on ? C.wine : C.white,
        color: on ? C.app : C.deep,
        boxShadow: on ? "none" : "inset 0 0 0 2px #EAD7CE",
        lineHeight: 1,
      }}
    >
      <span
        style={{
          display: "inline-grid",
          placeItems: "center",
          width: 48,
          height: 48,
          borderRadius: 99,
          background: on ? C.app : C.wine,
          color: on ? C.wine : C.app,
          fontSize: 30,
          lineHeight: 1,
        }}
      >
        {n}
      </span>
      {label}
      {n === 2 && toTimes && f > 50 ? " (3)" : ""}
    </span>
  );
  const notes = ["Fri 2 Jan, 7:00pm", "Sat 3 Jan, 6:00pm", "Sun 4 Jan, 4:00pm"];
  return (
    <AbsoluteFill style={{ background: C.deep, alignItems: "center", justifyContent: "center" }}>
      <div
        style={{
          width: v ? 980 : 1150,
          background: C.app,
          color: C.deep,
          borderRadius: 30,
          overflow: "hidden",
          boxShadow: "0 30px 80px rgba(0,0,0,.6)",
          transform: `translateY(${(1 - sheetIn) * 380}px)`,
          opacity: sheetIn,
        }}
      >
        <div style={{ padding: "46px 50px 30px" }}>
          <div style={{ fontWeight: 900, fontSize: 66, lineHeight: 1.2 }}>{COPY.sheet}</div>
          <div style={{ display: "flex", gap: 16, marginTop: 24 }}>
            {tab(COPY.spots, 1, !toTimes)}
            {tab(COPY.times, 2, toTimes)}
          </div>
          <div
            style={{
              fontWeight: 400,
              fontSize: 36,
              color: C.muted,
              marginTop: 26,
              lineHeight: 1.3,
              minHeight: 96,
            }}
          >
            {toTimes ? COPY.timesHint : COPY.spotsHint}
          </div>
          <div style={{ minHeight: 250, marginTop: 18 }}>
            {!toTimes ? (
              <div
                style={{
                  display: "flex",
                  gap: 28,
                  alignItems: "center",
                  background: C.white,
                  borderRadius: 4,
                  padding: 24,
                  border: `4px solid ${chosen ? C.wine : "#EAD7CE"}`,
                  opacity: io(f, 4, 12),
                  transform: `translateX(${(1 - io(f, 4, 14)) * 160}px)`,
                }}
              >
                <Img
                  src={staticFile("img/04-suya.jpg")}
                  style={{
                    width: 170,
                    height: 170,
                    objectFit: "cover",
                    transform: "rotate(-3deg)",
                    boxShadow: "0 4px 10px rgba(0,0,0,.2)",
                  }}
                />
                <div>
                  <div style={{ fontWeight: 900, fontSize: 52, lineHeight: 1.2 }}>Suya Spot</div>
                  <div style={{ fontWeight: 400, fontSize: 36, color: C.muted, lineHeight: 1.3 }}>
                    {COPY.kind}
                  </div>
                  <div
                    style={{
                      display: "inline-block",
                      marginTop: 10,
                      background: C.gold,
                      color: C.deep,
                      fontWeight: 700,
                      fontSize: 32,
                      padding: "6px 18px",
                      borderRadius: 999,
                      lineHeight: 1.2,
                    }}
                  >
                    {COPY.reason}
                  </div>
                </div>
              </div>
            ) : (
              <div
                style={{
                  display: "flex",
                  flexDirection: v ? "column" : "row",
                  gap: 16,
                  flexWrap: "wrap",
                }}
              >
                {notes.map((n, i) => {
                  const q = pop(f, 34 + i * 6, 12, 200);
                  return (
                    <span
                      key={n}
                      style={{
                        width: "fit-content",
                        fontWeight: 700,
                        fontSize: 40,
                        padding: "18px 26px",
                        borderRadius: 3,
                        background: i % 2 ? C.coralSoft : C.note,
                        color: C.deep,
                        transform: `rotate(${i % 2 ? 0.6 : -0.6}deg) scale(${0.6 + 0.4 * q})`,
                        opacity: Math.min(1, q * 1.5),
                        boxShadow: "0 3px 8px rgba(46,10,20,.15)",
                        lineHeight: 1.2,
                      }}
                    >
                      {n} <span style={{ color: C.muted, marginLeft: 8 }}>✕</span>
                    </span>
                  );
                })}
              </div>
            )}
          </div>
        </div>
        {/* PlanSheet footer: dashed border, summary, Send on the right. */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 20,
            borderTop: "3px dashed #E2C9BE",
            padding: "30px 50px 40px",
            background: C.white,
          }}
        >
          <span style={{ fontWeight: 700, fontSize: 34, lineHeight: 1.2 }}>
            {toTimes && f > 50 ? COPY.summary : "📍 Suya Spot"}
          </span>
          <TapedButton label={COPY.send} size={46} pressed={press} />
        </div>
      </div>
      <AbsoluteFill
        style={{
          background: C.coral,
          opacity: interpolate(f, [64, 66, 74], [0, 0.35, 0], clamp),
          pointerEvents: "none",
        }}
      />
    </AbsoluteFill>
  );
}

/* ---------- 5. Money shot: before / after (8.8–14.6 s) ---------- */

const AT = 34; // AFTER crashes in ~1.1 s after BEFORE lands

function DateCardHero({ f, width, photoH }: { f: number; width: number; photoH: number }) {
  // Details build after the crash, so the hold keeps moving.
  const b = (at: number) => pop(f, AT + at, 13, 200);
  const stamp = b(6),
    time = b(10),
    place = b(18),
    btn1 = b(30),
    btn2 = b(38);
  const enter = (q: number) => ({
    opacity: Math.min(1, q * 1.4),
    transform: `translateY(${(1 - q) * 18}px)`,
  });
  return (
    <div style={{ position: "relative", width }}>
      {/* the suya photo as a taped polaroid behind the card */}
      <div
        style={{
          position: "absolute",
          right: -30,
          top: -photoH * 0.62,
          width: width * 0.55,
          background: C.white,
          padding: 14,
          paddingBottom: 40,
          transform: "rotate(6deg)",
          boxShadow: "0 18px 40px rgba(0,0,0,.45)",
        }}
      >
        <Img
          src={staticFile("img/04-suya.jpg")}
          style={{ width: "100%", height: photoH, objectFit: "cover", display: "block" }}
        />
        <Tape
          w={120}
          h={34}
          style={{ top: -16, left: "50%", marginLeft: -60, transform: "rotate(-4deg)" }}
        />
      </div>
      {/* DateCard.tsx: white, gold left border, slight tilt */}
      <div
        style={{
          position: "relative",
          background: C.white,
          color: C.deep,
          borderRadius: 4,
          borderLeft: `14px solid ${C.gold}`,
          padding: "34px 40px 38px",
          transform: "rotate(-0.4deg)",
          boxShadow: "0 24px 60px rgba(0,0,0,.5)",
        }}
      >
        <div
          style={{
            fontWeight: 700,
            fontSize: 40,
            color: C.muted,
            lineHeight: 1.2,
            ...enter(stamp),
          }}
        >
          {COPY.set}
        </div>
        <div
          style={{
            fontWeight: 900,
            fontSize: width > 860 ? 70 : 64,
            color: C.wine,
            lineHeight: 1.12,
            marginTop: 10,
            ...enter(time),
          }}
        >
          <span style={{ whiteSpace: "nowrap" }}>{COPY.setTime}</span>
          <br />
          {COPY.setWith}
        </div>
        <div style={{ marginTop: 16, ...enter(place) }}>
          <div style={{ fontWeight: 900, fontSize: 50, lineHeight: 1.2 }}>Suya Spot</div>
          <div style={{ fontWeight: 400, fontSize: 38, color: C.muted, lineHeight: 1.3 }}>
            {COPY.kind}
          </div>
        </div>
        <div style={{ display: "flex", gap: 26, marginTop: 34, flexWrap: "wrap" }}>
          <span style={enter(btn1)}>
            <TapedButton
              label={COPY.directions}
              size={38}
              bg={C.note}
              color={C.deep}
              tape="rgba(255,107,74,.6)"
            />
          </span>
          <span style={enter(btn2)}>
            <TapedButton
              label={COPY.tellFriend}
              size={38}
              bg={C.gold}
              color={C.deep}
              tape="rgba(255,107,74,.6)"
            />
          </span>
        </div>
      </div>
    </div>
  );
}

function Money({ layout }: { layout: Layout }) {
  const f = useCurrentFrame();
  const v = layout === "vertical";
  const beforeIn = interpolate(f, [0, 6], [0.7, 1], clamp); // readable from the first frames
  const dim = interpolate(f, [AT, AT + 12], [1, 0.6], clamp);
  const after = spring({
    frame: f - AT,
    fps: 30,
    config: { damping: 8, stiffness: 150, mass: 0.9 },
  });
  const flash = interpolate(f, [AT, AT + 3, AT + 14], [0, 0.85, 0], clamp);
  const label = (t: string, col: string, size: number) => (
    <div
      style={{
        fontFamily: F.display,
        fontSize: size,
        color: col,
        letterSpacing: "0.04em",
        lineHeight: 1.1,
        marginBottom: 16,
      }}
    >
      {t}
    </div>
  );
  // BEFORE calls back to the hook: same rain photo, same bubbles.
  const before = (w: number, bub: number) => (
    <div style={{ width: w, opacity: beforeIn * dim, filter: `grayscale(${(1 - dim) * 2})` }}>
      {label("BEFORE · DAY 47", "rgba(255,237,228,.85)", v ? 64 : 64)}
      <div
        style={{
          position: "relative",
          borderRadius: 22,
          overflow: "hidden",
          padding: 30,
          display: "flex",
          flexDirection: "column",
          gap: 14,
        }}
      >
        <Img
          src={staticFile("img/02-rain.jpg")}
          style={{
            position: "absolute",
            inset: 0,
            width: "100%",
            height: "100%",
            objectFit: "cover",
          }}
        />
        <div style={{ position: "absolute", inset: 0, background: "rgba(16,4,8,.5)" }} />
        <div style={{ position: "relative", display: "flex", flexDirection: "column", gap: 14 }}>
          <Bubble text="wyd" size={bub} mine />
          <Bubble text="we should link up" size={bub} />
          <Bubble text="wyd" size={bub} mine />
        </div>
      </div>
    </div>
  );
  const afterBlock = (w: number, photoH: number) => (
    <div
      style={{
        width: w,
        opacity: Math.min(1, after * 2),
        transform: `scale(${0.55 + 0.45 * after}) rotate(${(1 - after) * 8}deg)`,
        transformOrigin: "50% 30%",
      }}
    >
      {label("AFTER", C.gold, v ? 80 : 76)}
      <DateCardHero f={f} width={w} photoH={photoH} />
    </div>
  );
  return (
    <AbsoluteFill
      style={{ background: `radial-gradient(circle at 50% 45%, ${C.wine}, ${C.ink} 75%)` }}
    >
      {v ? (
        // Both blocks are always laid out: nothing reflows when AFTER arrives. Safe zone y 220–1520.
        <AbsoluteFill style={{ alignItems: "center", padding: "220px 60px 0", gap: 60 }}>
          {before(900, 42)}
          <div style={{ marginTop: 120 }}>{afterBlock(900, 210)}</div>
        </AbsoluteFill>
      ) : (
        <AbsoluteFill
          style={{
            flexDirection: "row",
            alignItems: "flex-start",
            justifyContent: "center",
            gap: 100,
            paddingTop: 210,
          }}
        >
          {before(700, 44)}
          <div style={{ marginTop: 0 }}>{afterBlock(860, 230)}</div>
        </AbsoluteFill>
      )}
      <AbsoluteFill style={{ background: C.coral, opacity: flash, pointerEvents: "none" }} />
    </AbsoluteFill>
  );
}

/* ---------- 6. End card: one headline + one CTA (14.4–18 s) ---------- */

function EndCard({ layout }: { layout: Layout }) {
  const f = useCurrentFrame();
  const v = layout === "vertical";
  const logo = pop(f, 2, 12, 150);
  const line = io(f, 8, 20);
  const cta = pop(f, 22, 10, 160);
  return (
    <AbsoluteFill
      style={{
        background: C.wine,
        alignItems: "center",
        justifyContent: "center",
        gap: v ? 64 : 46,
        padding: v ? "200px 0 360px" : 0,
      }}
    >
      <div style={{ transform: `scale(${0.7 + 0.3 * logo})`, opacity: logo }}>
        <Logo size={v ? 160 : 140} />
      </div>
      <div
        style={{
          fontFamily: F.display,
          fontSize: v ? 144 : 124,
          lineHeight: 1.05,
          textAlign: "center",
          textTransform: "uppercase",
          color: C.white,
          opacity: line,
          transform: `translateY(${(1 - line) * 30}px)`,
        }}
      >
        Real people.
        <br />
        <span style={{ color: C.coral }}>Real dates.</span>
      </div>
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          gap: 30,
          transform: `scale(${0.7 + 0.3 * cta})`,
          opacity: Math.min(1, cta * 1.5),
        }}
      >
        <TapedButton label={COPY.cta} size={v ? 72 : 64} />
        <span style={{ fontWeight: 700, fontSize: v ? 44 : 40, color: C.peach, lineHeight: 1.2 }}>
          {COPY.url}
        </span>
      </div>
    </AbsoluteFill>
  );
}
