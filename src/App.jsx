import React, { useState, useEffect, useMemo, useRef, useContext, createContext } from "react";
import {
  Sun, Monitor, Eye, Clock, Timer as TimerIcon, CheckCircle2, AlertTriangle,
  ArrowRight, ArrowLeft, Printer, RotateCcw, Info, Sparkles, Play,
  QrCode, Lock, User, MessageCircle, Send, ShieldCheck, LogOut,
  Moon, SunMedium, Trash2, Plus, Flame, BookOpen, Share2, Bell,
  Home as HomeIcon, Lightbulb, BarChart3, UserCircle2, Camera, Volume2, VolumeX, Square
} from "lucide-react";

// ---------- sound alert (no external audio file needed) ----------
function beep(freq = 880, ms = 150) {
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    const ctx = new Ctx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.frequency.value = freq;
    osc.type = "sine";
    gain.gain.setValueAtTime(0.15, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + ms / 1000);
    osc.connect(gain).connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + ms / 1000);
  } catch (e) { /* audio not available in this environment — fail silently */ }
}

// ---------- theme ----------
const LIGHT = {
  ink: "#141B2E", sub: "#5B6478", paper: "#F7F8FA", card: "#FFFFFF", line: "#E4E7EE",
  amber: "#E8963C", amberSoft: "#FBEEDD", blue: "#2F6FED", blueSoft: "#E8EFFD",
  violet: "#7C5CBF", violetSoft: "#EFE9FA", red: "#C4593D", redSoft: "#FBEAE4",
  sage: "#4C8B6B", sageSoft: "#E7F1EC", axiom: "#141B2E",
};
const DARK = {
  ink: "#F2F4F8", sub: "#9AA3B5", paper: "#0F1420", card: "#1A2033", line: "#2A3149",
  amber: "#F0A94E", amberSoft: "#3A2E1A", blue: "#5B8DF5", blueSoft: "#1C2A4A",
  violet: "#9A7FD4", violetSoft: "#2B2340", red: "#DD7259", redSoft: "#3A2220",
  sage: "#6FB58C", sageSoft: "#1E3226", axiom: "#05070C",
};
const ThemeCtx = createContext(LIGHT);

const DISPLAY = "'Space Grotesk', sans-serif";
const BODY = "'Inter', sans-serif";

function useGoogleFonts() {
  useEffect(() => {
    const id = "vho-fonts";
    if (document.getElementById(id)) return;
    const link = document.createElement("link");
    link.id = id;
    link.rel = "stylesheet";
    link.href = "https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@500;600;700&family=Inter:wght@400;500;600;700&display=swap";
    document.head.appendChild(link);
  }, []);
}

// ---------- study reference stats (from the YSK report, n=120 baseline) ----------
const STUDY = { avgScreen: 5.8, avgOutdoor: 0.7 };

// EDIT THESE before printing your QR code / exhibition materials:
const APP_URL = "https://vho-app.vercel.app"; // replace with your real deployed URL
const ACCESS_CODE = "YSK2026";

// ---------- citation-backed facts (rotating) ----------
const FACTS = [
  { text: "Blinking spreads a tear film across the eye that helps protect it from screen-related dryness.", src: "Ocular Surface Journal, 2022" },
  { text: "Natural outdoor light appears to help regulate eye growth in children — one reason outdoor time is protective against myopia.", src: "Rose et al., 2008" },
  { text: "Screens aren't inherently harder on the eyes than paper — reduced blink rate and closer viewing distance are usually the real cause of strain.", src: "AAO, 2021" },
  { text: "Looking far away for a short stretch relaxes the eye's focusing muscle after sustained close-up work — the logic behind the 20-20-20 rule.", src: "AAO Consensus, 2021" },
  { text: "Holding a phone closer than arm's length increases focusing effort noticeably compared to normal reading distance.", src: "Saw et al., 2002" },
  { text: "Even sitting near a window provides meaningfully more light than typical indoor lighting alone.", src: "Morgan et al., 2012" },
];

// ---------- recommendation logic (mirrors Appendix B) ----------
const RULES = [
  {
    id: "screen7", priority: "HIGH", test: (a, d) => a.screenHours > 7,
    title: "Cut unbroken screen stretches",
    action: "After 45 minutes on any device, take a full 10-minute screen break. Switch your phone to grayscale after 8pm, and ask a teacher about reducing digital homework load where possible.",
    evidence: "Huang et al., 2015",
  },
  {
    id: "outdoor30", priority: "HIGH", test: (a, d) => d.avgOutdoor < 0.5,
    title: "Get outdoors, even briefly",
    action: "Aim for 2 hours outdoors a day, starting by swapping one indoor break for an outdoor one. Natural light before 10am and after 3pm gives the biggest benefit.",
    evidence: "Wu et al., 2013",
  },
  {
    id: "combined", priority: "HIGH", test: (a, d) => d.avgOutdoor < 1 && a.screenHours > 5,
    title: "Outdoor time is your highest-leverage fix",
    action: "With low outdoor time and high screen time together, extra time outside reduces your risk more than cutting the same amount of screen time would.",
    evidence: "Rose et al., 2008",
  },
  {
    id: "rule2020", priority: "MED", test: (a, d) => a.adherence === "never" || a.adherence === "rarely",
    title: "Start the 20-20-20 rule",
    action: "Every 20 minutes, look at something 20 feet (about 6m) away for 20 seconds. Try the timer in the Nudges tab — it does the counting for you.",
    evidence: "AAO Consensus, 2021",
  },
  {
    id: "distance", priority: "MED", test: (a, d) => a.screenDistance === "close",
    title: "Add some distance",
    action: "Hold your phone at arm's length (roughly 35cm) rather than close to your face, and prop devices up instead of holding them.",
    evidence: "Saw et al., 2002",
  },
  {
    id: "lighting", priority: "MED", test: (a, d) => a.lighting === "dim" || a.lighting === "dark",
    title: "Fix your lighting",
    action: "Use devices in a well-lit room and match your screen brightness to the room, not the other way around.",
    evidence: "Morgan et al., 2012",
  },
  {
    id: "maintain", priority: "LOW", test: () => true,
    title: "Keep building on good habits",
    action: "Maintain your current routine and try adding 30 more minutes of outdoor time a day — small, steady habits compound over months.",
    evidence: "Holden et al., 2016",
  },
];

const PRIORITY_STYLE = {
  HIGH: { bg: LIGHT.redSoft, fg: LIGHT.red, label: "High priority" },
  MED: { bg: LIGHT.amberSoft, fg: "#9A6423", label: "Worth addressing" },
  LOW: { bg: LIGHT.sageSoft, fg: LIGHT.sage, label: "Keep it up" },
};

// ---------- Habit Builder tiers ----------
const TIERS = [
  { name: "Habit Rookie", min: 0 },
  { name: "Habit Builder", min: 5 },
  { name: "Habit Pro", min: 15 },
  { name: "Habit Master", min: 30 },
];
function tierFor(points) {
  let current = TIERS[0], next = TIERS[1];
  for (let i = 0; i < TIERS.length; i++) {
    if (points >= TIERS[i].min) { current = TIERS[i]; next = TIERS[i + 1] || null; }
  }
  return { current, next };
}

const DEFAULT_ANSWERS = {
  age: 15, level: "Senior Secondary",
  diagnosed: "not_sure", wearsGlasses: "no", whiteboard: "never",
  screenHours: 5, screenDistance: "arm", lighting: "bright",
  schoolOutdoor: 1, weekendOutdoor: 2,
  heardRule: "yes", adherence: "sometimes",
  comfort: 6, symptoms: [],
};

// This rule-based score is the fallback / MVP scorer. Once you export a trained
// model to ONNX (see BUILD_GUIDE.md), swap this for an async predictRisk(answers),
// keeping this function as an automatic fallback if the model fails to load.
function computeRisk(a) {
  const avgOutdoor = (a.schoolOutdoor * 5 + a.weekendOutdoor * 2) / 7;
  const screenComp = Math.min(1, a.screenHours / 10) * 31;
  const outdoorComp = Math.max(0, (2 - avgOutdoor) / 2) * 28;
  const adherenceMap = { never: 17, rarely: 13, sometimes: 8, often: 3, always: 0 };
  const adherenceComp = adherenceMap[a.adherence] ?? 8;
  const distanceComp = a.screenDistance === "close" ? 6 : a.screenDistance === "arm" ? 2 : 0;
  const lightingComp = a.lighting === "dark" ? 6 : a.lighting === "dim" ? 3 : 0;
  const symptomCount = a.symptoms.filter((s) => s !== "none").length;
  const comfortComp = ((10 - a.comfort) / 10) * 6;
  const symptomComp = Math.min(1, symptomCount / 5) * 6;
  const raw = screenComp + outdoorComp + adherenceComp + distanceComp + lightingComp + comfortComp + symptomComp;
  const score = Math.max(2, Math.min(98, Math.round(raw)));
  const tier = score < 35 ? "Low" : score < 65 ? "Medium" : "High";
  return { score, tier, avgOutdoor };
}

// ---------- small UI atoms ----------
function Shell({ children, dark }) {
  useGoogleFonts();
  const T = dark ? DARK : LIGHT;
  return (
    <ThemeCtx.Provider value={T}>
      <div style={{ background: T.paper, minHeight: "100vh", fontFamily: BODY, color: T.ink }} className="w-full">
        {children}
      </div>
    </ThemeCtx.Provider>
  );
}

function Pill({ children, bg, fg }) {
  return (
    <span className="inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold" style={{ background: bg, color: fg }}>
      {children}
    </span>
  );
}

function ProgressBar({ step, total }) {
  const T = useContext(ThemeCtx);
  return (
    <div className="w-full h-1.5 rounded-full overflow-hidden" style={{ background: T.line }}>
      <div className="h-full rounded-full transition-all duration-500" style={{ width: `${(step / total) * 100}%`, background: `linear-gradient(90deg, ${T.amber}, ${T.blue})` }} />
    </div>
  );
}

function NavButtons({ onBack, onNext, nextLabel = "Continue", backDisabled }) {
  const T = useContext(ThemeCtx);
  return (
    <div className="flex items-center justify-between mt-10">
      <button onClick={onBack} disabled={backDisabled} className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg text-sm font-semibold disabled:opacity-0" style={{ color: T.sub }}>
        <ArrowLeft size={16} /> Back
      </button>
      <button onClick={onNext} className="inline-flex items-center gap-2 px-6 py-3 rounded-lg text-sm font-semibold text-white shadow-sm" style={{ background: T.ink }}>
        {nextLabel} <ArrowRight size={16} />
      </button>
    </div>
  );
}

function Choice({ options, value, onChange, columns = 1 }) {
  const T = useContext(ThemeCtx);
  return (
    <div className={`grid gap-2.5 ${columns === 2 ? "grid-cols-2" : "grid-cols-1"}`}>
      {options.map((o) => {
        const active = value === o.value;
        return (
          <button key={o.value} onClick={() => onChange(o.value)} className="text-left rounded-xl border px-4 py-3.5 transition-colors"
            style={{ borderColor: active ? T.blue : T.line, background: active ? T.blueSoft : T.card }}>
            <div className="font-semibold text-sm" style={{ color: T.ink }}>{o.label}</div>
            {o.hint && <div className="text-xs mt-0.5" style={{ color: T.sub }}>{o.hint}</div>}
          </button>
        );
      })}
    </div>
  );
}

function Slider({ value, onChange, min, max, step = 1, unit }) {
  const T = useContext(ThemeCtx);
  return (
    <div>
      <div className="flex items-baseline gap-1.5 mb-3">
        <span className="text-3xl font-bold" style={{ fontFamily: DISPLAY, color: T.ink }}>{value}</span>
        <span className="text-sm" style={{ color: T.sub }}>{unit}</span>
      </div>
      <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(parseFloat(e.target.value))} className="w-full" style={{ accentColor: T.blue }} />
      <div className="flex justify-between text-xs mt-1" style={{ color: T.sub }}><span>{min}{unit}</span><span>{max}{unit}</span></div>
    </div>
  );
}

function Card({ children, className = "" }) {
  const T = useContext(ThemeCtx);
  return (
    <div className={`rounded-2xl border p-6 ${className}`} style={{ background: T.card, borderColor: T.line }}>
      {children}
    </div>
  );
}

// ---------- access gate ----------
function Gate({ onEnter }) {
  const T = useContext(ThemeCtx);
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [touched, setTouched] = useState(false);
  const ok = code.trim().toUpperCase() === ACCESS_CODE;

  return (
    <div className="max-w-sm mx-auto px-6 pt-24 pb-16">
      <div className="flex flex-col items-center text-center mb-8">
        <div className="w-14 h-14 rounded-full flex items-center justify-center mb-4" style={{ background: `conic-gradient(${T.amber}, ${T.blue})` }}>
          <div className="w-11 h-11 rounded-full flex items-center justify-center" style={{ background: T.paper }}>
            <Lock size={18} style={{ color: T.ink }} />
          </div>
        </div>
        <h1 className="text-xl font-bold" style={{ fontFamily: DISPLAY, color: T.ink }}>Sign in to VHO</h1>
        <p className="text-sm mt-1.5" style={{ color: T.sub }}>Exhibition access — enter the code from the project board.</p>
      </div>
      <Card>
        <label className="text-xs font-semibold" style={{ color: T.sub }}>Your name</label>
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Amina"
          className="w-full mt-1.5 mb-4 px-3.5 py-2.5 rounded-lg border text-sm outline-none" style={{ borderColor: T.line, background: T.card, color: T.ink }} />
        <label className="text-xs font-semibold" style={{ color: T.sub }}>Access code</label>
        <input value={code} onChange={(e) => setCode(e.target.value)} placeholder="Ask at the booth"
          className="w-full mt-1.5 px-3.5 py-2.5 rounded-lg border text-sm outline-none tracking-widest uppercase" style={{ borderColor: touched && !ok ? T.red : T.line, background: T.card, color: T.ink }} />
        {touched && !ok && <div className="text-xs mt-1.5" style={{ color: T.red }}>That code isn't right — check the poster.</div>}
        <button onClick={() => { setTouched(true); if (ok) onEnter(name || "Guest"); }}
          className="w-full mt-5 inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg text-sm font-semibold text-white" style={{ background: T.ink }}>
          <ShieldCheck size={16} /> Continue
        </button>
      </Card>
    </div>
  );
}

// ---------- share ----------
function ShareCard() {
  const T = useContext(ThemeCtx);
  const qrSrc = `https://api.qrserver.com/v1/create-qr-code/?size=220x220&margin=8&data=${encodeURIComponent(APP_URL)}`;
  return (
    <Card className="!p-5">
      <div className="flex items-center gap-2 mb-3"><QrCode size={16} style={{ color: T.blue }} /><div className="font-semibold text-sm">Try it on your own phone</div></div>
      <div className="flex items-center gap-4">
        <img src={qrSrc} alt="QR code to open VHO" width={96} height={96} className="rounded-lg border" style={{ borderColor: T.line }} />
        <div>
          <p className="text-xs" style={{ color: T.sub }}>Scan, or visit:</p>
          <p className="text-xs font-semibold break-all mt-0.5" style={{ color: T.blue }}>{APP_URL}</p>
        </div>
      </div>
    </Card>
  );
}

function WhatsAppShare({ score, tier, streak }) {
  const T = useContext(ThemeCtx);
  const text = encodeURIComponent(`My Visual Habit Optimizer results: ${tier} risk (score ${score}/100), ${streak}-day streak. Check your own eye habits: ${APP_URL}`);
  return (
    <a href={`https://wa.me/?text=${text}`} target="_blank" rel="noreferrer"
      className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 rounded-lg text-sm font-semibold text-white" style={{ background: "#25D366" }}>
      <Share2 size={16} /> Share my stats on WhatsApp
    </a>
  );
}

// ---------- AI counselor (rule-grounded; wire to a real model per BUILD_GUIDE.md) ----------
function counselorReply(question, ruleContext) {
  const q = question.toLowerCase();
  if (/sleep|tired|fatigue/.test(q)) return "Tired eyes by evening usually trace back to unbroken screen stretches and dim lighting late at night. Try the 20-20-20 rule during evening study, and keep the room lit rather than working by screen-glow alone.";
  if (/outdoor|sun|outside/.test(q)) return "Outdoor time is the single strongest protective factor in our study data — even 40 extra minutes a day, split across breaks, measurably lowers risk.";
  if (/screen|phone|laptop/.test(q)) return "It's less about total hours and more about unbroken stretches. Aim to break up any 45+ minute session with a real 10-minute look-away break, ideally outdoors.";
  if (/20.?20.?20|break/.test(q)) return "Every 20 minutes, look at something roughly 20 feet (6m) away for 20 seconds. Use the timer in the Nudges tab — it does the counting for you.";
  if (/study|pomodoro|cbc|focus/.test(q)) return "CBC Study Mode alternates focused work blocks with real breaks — that helps both concentration and eye fatigue, since sustained close-up focus is what strains the eyes most.";
  if (/motivat|hard|can'?t|difficult/.test(q)) return "Start with just one habit — most students find the 20-20-20 rule easiest to stick to because it takes seconds, not minutes. Build from there rather than changing everything at once.";
  const fallback = ruleContext[0];
  return fallback ? `Based on your results, the highest-impact thing you can work on is: ${fallback.title.toLowerCase()}. ${fallback.action}`
    : "Good habits here are simple: more outdoor time, regular screen breaks, and the 20-20-20 rule. Ask me about any of those.";
}

function Counselor({ recommendations }) {
  const T = useContext(ThemeCtx);
  const [messages, setMessages] = useState([{ from: "bot", text: "Hi, I'm the VHO habit counselor. Ask me anything about your results — e.g. \"why is outdoor time so important?\"" }]);
  const [input, setInput] = useState("");
  const send = () => {
    const text = input.trim();
    if (!text) return;
    const reply = counselorReply(text, recommendations);
    setMessages((m) => [...m, { from: "user", text }, { from: "bot", text: reply }]);
    setInput("");
  };
  return (
    <Card className="!p-5">
      <div className="flex items-center gap-2 mb-3"><MessageCircle size={16} style={{ color: T.violet }} /><div className="font-semibold text-sm">Ask the AI habit counselor</div></div>
      <div className="space-y-2.5 mb-3 max-h-56 overflow-y-auto pr-1">
        {messages.map((m, i) => (
          <div key={i} className={`text-sm rounded-xl px-3.5 py-2.5 max-w-[85%] ${m.from === "user" ? "ml-auto text-white" : ""}`}
            style={{ background: m.from === "user" ? T.blue : T.blueSoft, color: m.from === "user" ? "#fff" : T.ink }}>
            {m.text}
          </div>
        ))}
      </div>
      <div className="flex gap-2">
        <input value={input} onChange={(e) => setInput(e.target.value)} onKeyDown={(e) => e.key === "Enter" && send()} placeholder="Type a question…"
          className="flex-1 px-3.5 py-2.5 rounded-lg border text-sm outline-none" style={{ borderColor: T.line, background: T.card, color: T.ink }} />
        <button onClick={send} className="w-10 h-10 rounded-lg flex items-center justify-center text-white shrink-0" style={{ background: T.ink }}><Send size={15} /></button>
      </div>
    </Card>
  );
}

// ---------- fact card ----------
function FactCard() {
  const T = useContext(ThemeCtx);
  const [i, setI] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setI((n) => (n + 1) % FACTS.length), 8000);
    return () => clearInterval(id);
  }, []);
  const f = FACTS[i];
  return (
    <div className="rounded-2xl p-5" style={{ background: T.axiom }}>
      <div className="flex items-center gap-2 mb-2"><BookOpen size={13} style={{ color: T.amber }} /><span className="text-xs font-semibold tracking-wide" style={{ color: T.amber }}>DID YOU KNOW</span></div>
      <p className="text-sm leading-relaxed" style={{ color: "#F2F4F8" }}>{f.text}</p>
      <p className="text-xs mt-2" style={{ color: "#8A92A6" }}>Source: {f.src}</p>
    </div>
  );
}

// ---------- screens: onboarding ----------
function Landing({ onStart, user }) {
  const T = useContext(ThemeCtx);
  return (
    <div className="max-w-3xl mx-auto px-6 pt-20 pb-16 text-center">
      <div className="inline-flex items-center gap-2 mb-8">
        <div className="relative w-11 h-11 rounded-full flex items-center justify-center" style={{ background: `conic-gradient(${T.amber}, ${T.blue})` }}>
          <div className="w-8 h-8 rounded-full flex items-center justify-center" style={{ background: T.paper }}><Eye size={17} style={{ color: T.ink }} /></div>
        </div>
        <span className="text-sm font-semibold tracking-wide" style={{ color: T.sub }}>VISUAL HABIT OPTIMIZER</span>
      </div>
      <h1 className="text-4xl sm:text-5xl font-bold leading-tight" style={{ fontFamily: DISPLAY, color: T.ink }}>
        Your eyes split their day between <span style={{ color: T.amber }}>sunlight</span> and <span style={{ color: T.blue }}>screens.</span>
      </h1>
      <p className="mt-5 text-base sm:text-lg" style={{ color: T.sub }}>
        Answer a two-minute survey and get a personalised, evidence-based plan to lower your myopia risk —
        built on the YSK 2026 Kisumu study of 120 students.
      </p>
      <button onClick={onStart} className="mt-9 inline-flex items-center gap-2 px-7 py-3.5 rounded-full text-white font-semibold shadow-sm" style={{ background: T.ink }}>
        <Sparkles size={18} /> Take the assessment
      </button>
      <p className="mt-10 text-xs" style={{ color: T.sub }}>Educational prototype for a school research project — not a medical device or diagnosis.</p>
    </div>
  );
}

const STEP_META = [
  { key: "about", title: "A bit about you" }, { key: "vision", title: "Vision history" },
  { key: "screen", title: "Screen habits" }, { key: "outdoor", title: "Outdoor time" },
  { key: "habits", title: "20-20-20 rule" }, { key: "comfort", title: "Eye comfort" },
];

function Assessment({ answers, setAnswers, step, setStep, onFinish }) {
  const T = useContext(ThemeCtx);
  const total = STEP_META.length;
  const meta = STEP_META[step];
  const set = (k, v) => setAnswers((a) => ({ ...a, [k]: v }));

  const body = () => {
    switch (meta.key) {
      case "about":
        return (<>
          <Slider value={answers.age} onChange={(v) => set("age", v)} min={11} max={18} unit=" yrs old" />
          <div className="mt-6">
            <div className="text-sm font-semibold mb-2.5" style={{ color: T.ink }}>School level</div>
            <Choice columns={2} value={answers.level} onChange={(v) => set("level", v)}
              options={[{ value: "Junior Secondary", label: "Junior Secondary" }, { value: "Senior Secondary", label: "Senior Secondary" }]} />
          </div>
        </>);
      case "vision":
        return (<>
          <div className="text-sm font-semibold mb-2.5">Ever been diagnosed short-sighted?</div>
          <Choice columns={2} value={answers.diagnosed} onChange={(v) => set("diagnosed", v)}
            options={[{ value: "yes", label: "Yes" }, { value: "no", label: "No" }, { value: "not_sure", label: "Not sure" }, { value: "never_checked", label: "Never checked" }]} />
          <div className="text-sm font-semibold mt-6 mb-2.5">Difficulty reading the whiteboard from the back?</div>
          <Choice value={answers.whiteboard} onChange={(v) => set("whiteboard", v)}
            options={[{ value: "never", label: "Never" }, { value: "sometimes", label: "Sometimes" }, { value: "often", label: "Often" }]} />
        </>);
      case "screen":
        return (<>
          <div className="text-sm font-semibold mb-2.5">Daily hours on all devices (phone, tablet, laptop, TV)</div>
          <Slider value={answers.screenHours} onChange={(v) => set("screenHours", v)} min={0} max={14} unit="h" />
          <div className="text-sm font-semibold mt-7 mb-2.5">Typical distance from the screen</div>
          <Choice value={answers.screenDistance} onChange={(v) => set("screenDistance", v)}
            options={[{ value: "close", label: "Close", hint: "Less than ~20cm" }, { value: "arm", label: "Arm's length", hint: "About 20–35cm" }, { value: "far", label: "Further away", hint: "More than 35cm" }]} />
          <div className="text-sm font-semibold mt-7 mb-2.5">Lighting while using devices</div>
          <Choice value={answers.lighting} onChange={(v) => set("lighting", v)}
            options={[{ value: "bright", label: "Bright, well-lit room" }, { value: "dim", label: "Dim room" }, { value: "dark", label: "Fully dark room" }]} />
        </>);
      case "outdoor":
        return (<>
          <div className="text-sm font-semibold mb-2.5">Outdoor time on a typical school day</div>
          <Slider value={answers.schoolOutdoor} onChange={(v) => set("schoolOutdoor", v)} min={0} max={5} step={0.5} unit="h" />
          <div className="text-sm font-semibold mt-7 mb-2.5">Outdoor time on a typical weekend day</div>
          <Slider value={answers.weekendOutdoor} onChange={(v) => set("weekendOutdoor", v)} min={0} max={8} step={0.5} unit="h" />
        </>);
      case "habits":
        return (<>
          <div className="text-sm font-semibold mb-2.5">Heard of the 20-20-20 rule?</div>
          <Choice columns={2} value={answers.heardRule} onChange={(v) => set("heardRule", v)} options={[{ value: "yes", label: "Yes" }, { value: "no", label: "No" }]} />
          <div className="text-sm font-semibold mt-7 mb-2.5">How often do you practise it?</div>
          <Choice value={answers.adherence} onChange={(v) => set("adherence", v)}
            options={[{ value: "never", label: "Never" }, { value: "rarely", label: "Rarely" }, { value: "sometimes", label: "Sometimes" }, { value: "often", label: "Often" }, { value: "always", label: "Always" }]} />
        </>);
      case "comfort":
        return (<>
          <div className="text-sm font-semibold mb-2.5">Eye comfort at the end of the school day</div>
          <Slider value={answers.comfort} onChange={(v) => set("comfort", v)} min={0} max={10} unit="/10" />
          <div className="text-sm font-semibold mt-7 mb-2.5">Any symptoms after extended device use?</div>
          <div className="grid grid-cols-2 gap-2.5">
            {["tired eyes", "headaches", "blurred vision", "dry eyes", "light sensitivity", "none"].map((s) => {
              const active = answers.symptoms.includes(s);
              return (
                <button key={s} onClick={() => {
                  let next;
                  if (s === "none") next = active ? [] : ["none"];
                  else next = active ? answers.symptoms.filter((x) => x !== s) : [...answers.symptoms.filter((x) => x !== "none"), s];
                  set("symptoms", next);
                }} className="text-left rounded-xl border px-4 py-3 text-sm font-medium capitalize" style={{ borderColor: active ? T.blue : T.line, background: active ? T.blueSoft : T.card }}>
                  {s}
                </button>
              );
            })}
          </div>
        </>);
      default: return null;
    }
  };

  return (
    <div className="max-w-xl mx-auto px-6 pt-14 pb-20">
      <div className="flex items-center justify-between mb-3">
        <span className="text-xs font-semibold tracking-wide" style={{ color: T.sub }}>STEP {step + 1} OF {total}</span>
        <span className="text-xs font-semibold" style={{ color: T.sub }}>{meta.title}</span>
      </div>
      <ProgressBar step={step + 1} total={total} />
      <h2 className="text-2xl font-bold mt-8 mb-7" style={{ fontFamily: DISPLAY, color: T.ink }}>{meta.title}</h2>
      {body()}
      <NavButtons backDisabled={step === 0} onBack={() => setStep((s) => Math.max(0, s - 1))}
        onNext={() => (step === total - 1 ? onFinish() : setStep((s) => s + 1))}
        nextLabel={step === total - 1 ? "See my results" : "Continue"} />
    </div>
  );
}

// ---------- gauge / compare ----------
function Gauge({ score, tier }) {
  const T = useContext(ThemeCtx);
  const tierColor = tier === "Low" ? T.sage : tier === "Medium" ? T.amber : T.red;
  return (
    <div>
      <div className="flex items-end justify-between mb-2">
        <div><div className="text-5xl font-bold" style={{ fontFamily: DISPLAY, color: T.ink }}>{score}</div><div className="text-xs" style={{ color: T.sub }}>risk score out of 100</div></div>
        <Pill bg={`${tierColor}22`} fg={tierColor}>{tier} risk</Pill>
      </div>
      <div className="relative h-3 rounded-full overflow-hidden mt-4" style={{ background: T.line }}>
        <div className="absolute inset-y-0 left-0" style={{ width: "35%", background: T.sage }} />
        <div className="absolute inset-y-0" style={{ left: "35%", width: "30%", background: T.amber }} />
        <div className="absolute inset-y-0" style={{ left: "65%", width: "35%", background: T.red }} />
        <div className="absolute -top-1.5 w-1.5 h-6 rounded-full bg-white shadow" style={{ left: `calc(${score}% - 3px)`, border: `2px solid ${T.ink}` }} />
      </div>
      <div className="flex justify-between text-[11px] mt-1.5" style={{ color: T.sub }}><span>Low</span><span>Medium</span><span>High</span></div>
    </div>
  );
}

function CompareBar({ label, value, studyAvg, unit, color }) {
  const T = useContext(ThemeCtx);
  const max = Math.max(value, studyAvg) * 1.25 || 1;
  return (
    <div className="mb-5 last:mb-0">
      <div className="flex justify-between text-xs mb-1.5"><span className="font-semibold" style={{ color: T.ink }}>{label}</span></div>
      <div className="flex items-center gap-3 mb-1.5">
        <span className="text-xs w-14 shrink-0" style={{ color: T.sub }}>You</span>
        <div className="flex-1 h-3 rounded-full" style={{ background: T.line }}><div className="h-full rounded-full" style={{ width: `${(value / max) * 100}%`, background: color }} /></div>
        <span className="text-xs font-semibold w-12 text-right">{value}{unit}</span>
      </div>
      <div className="flex items-center gap-3">
        <span className="text-xs w-14 shrink-0" style={{ color: T.sub }}>Study avg</span>
        <div className="flex-1 h-3 rounded-full" style={{ background: T.line }}><div className="h-full rounded-full opacity-40" style={{ width: `${(studyAvg / max) * 100}%`, background: color }} /></div>
        <span className="text-xs w-12 text-right" style={{ color: T.sub }}>{studyAvg}{unit}</span>
      </div>
    </div>
  );
}

// ---------- timers ----------
function TwentyTwentyTimer({ onComplete, soundOn }) {
  const T = useContext(ThemeCtx);
  const [phase, setPhase] = useState("idle");
  const [secondsLeft, setSecondsLeft] = useState(20 * 60);
  useEffect(() => {
    if (phase === "idle") return;
    const id = setInterval(() => {
      setSecondsLeft((s) => {
        if (s <= 1) {
          setPhase((p) => {
            const next = p === "work" ? "break" : "work";
            if (soundOn) beep(next === "break" ? 660 : 990);
            if (p === "break") onComplete && onComplete();
            return next;
          });
          return phase === "work" ? 20 : 20 * 60;
        }
        return s - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [phase, soundOn]);
  const mm = String(Math.floor(secondsLeft / 60)).padStart(2, "0");
  const ss = String(secondsLeft % 60).padStart(2, "0");
  return (
    <Card>
      <div className="flex items-center gap-2 mb-1"><TimerIcon size={17} style={{ color: T.blue }} /><div className="font-semibold text-sm">20-20-20 timer</div></div>
      <p className="text-xs mb-4" style={{ color: T.sub }}>Every 20 minutes, look 20 feet away for 20 seconds.</p>
      <div className="flex items-center gap-5">
        <div className="text-4xl font-bold tabular-nums" style={{ fontFamily: DISPLAY, color: phase === "break" ? T.amber : T.ink }}>{phase === "idle" ? "20:00" : `${mm}:${ss}`}</div>
        <div className="text-xs font-semibold" style={{ color: T.sub }}>
          {phase === "idle" && "Ready to start"}{phase === "work" && "Working — stay focused"}{phase === "break" && "Look 20 feet away now"}
        </div>
      </div>
      <div className="flex gap-2 mt-4">
        {phase === "idle" ? (
          <button onClick={() => { setPhase("work"); setSecondsLeft(20 * 60); }} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-semibold text-white" style={{ background: T.ink }}><Play size={14} /> Start</button>
        ) : (
          <button onClick={() => setPhase("idle")} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-semibold" style={{ color: T.sub, border: `1px solid ${T.line}` }}><RotateCcw size={14} /> Reset</button>
        )}
      </div>
    </Card>
  );
}

function StudyTimer({ onComplete, soundOn }) {
  const T = useContext(ThemeCtx);
  const FOCUS = 25 * 60, BREAK = 5 * 60;
  const [phase, setPhase] = useState("idle");
  const [secondsLeft, setSecondsLeft] = useState(FOCUS);
  useEffect(() => {
    if (phase === "idle") return;
    const id = setInterval(() => {
      setSecondsLeft((s) => {
        if (s <= 1) {
          setPhase((p) => {
            if (p === "focus") { if (soundOn) beep(660); onComplete && onComplete(); return "break"; }
            if (soundOn) beep(990);
            return "focus";
          });
          return phase === "focus" ? BREAK : FOCUS;
        }
        return s - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [phase, soundOn]);
  const mm = String(Math.floor(secondsLeft / 60)).padStart(2, "0");
  const ss = String(secondsLeft % 60).padStart(2, "0");
  return (
    <Card>
      <div className="flex items-center gap-2 mb-1"><BookOpen size={17} style={{ color: T.violet }} /><div className="font-semibold text-sm">CBC Study Mode</div></div>
      <p className="text-xs mb-4" style={{ color: T.sub }}>25-min focus blocks with real breaks — reduces cognitive and eye fatigue together.</p>
      <div className="flex items-center gap-5">
        <div className="text-4xl font-bold tabular-nums" style={{ fontFamily: DISPLAY, color: phase === "break" ? T.amber : T.ink }}>{phase === "idle" ? "25:00" : `${mm}:${ss}`}</div>
        <div className="text-xs font-semibold" style={{ color: T.sub }}>
          {phase === "idle" && "Ready to start"}{phase === "focus" && "Focused study block"}{phase === "break" && "Break — try the 20-20-20 rule too"}
        </div>
      </div>
      <div className="flex gap-2 mt-4">
        {phase === "idle" ? (
          <button onClick={() => { setPhase("focus"); setSecondsLeft(FOCUS); }} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-semibold text-white" style={{ background: T.ink }}><Play size={14} /> Start</button>
        ) : (
          <button onClick={() => setPhase("idle")} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-semibold" style={{ color: T.sub, border: `1px solid ${T.line}` }}><RotateCcw size={14} /> Reset</button>
        )}
      </div>
    </Card>
  );
}

// ---------- ambient light (real reading, honestly labeled — not a calibrated lux meter) ----------
function AmbientLight() {
  const T = useContext(ThemeCtx);
  const [on, setOn] = useState(false);
  const [level, setLevel] = useState(null);
  const [error, setError] = useState(null);
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const intervalRef = useRef(null);

  useEffect(() => {
    if (!on) return;
    let cancelled = false;
    (async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ video: true });
        if (cancelled) { stream.getTracks().forEach((t) => t.stop()); return; }
        streamRef.current = stream;
        const video = document.createElement("video");
        video.srcObject = stream;
        video.playsInline = true;
        await video.play();
        videoRef.current = video;
        const canvas = document.createElement("canvas");
        const ctx = canvas.getContext("2d", { willReadFrequently: true });
        intervalRef.current = setInterval(() => {
          if (video.readyState < 2) return;
          canvas.width = 64; canvas.height = 48; // small sample size — fast, plenty accurate for a brightness estimate
          ctx.drawImage(video, 0, 0, 64, 48);
          const d = ctx.getImageData(0, 0, 64, 48).data;
          let sum = 0;
          for (let i = 0; i < d.length; i += 4) sum += 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
          setLevel(Math.round(sum / (d.length / 4)));
        }, 1000);
      } catch (e) {
        setError("Camera access denied or unavailable — this feature is optional.");
        setOn(false);
      }
    })();
    return () => {
      cancelled = true;
      if (intervalRef.current) clearInterval(intervalRef.current);
      if (streamRef.current) streamRef.current.getTracks().forEach((t) => t.stop());
    };
  }, [on]);

  const label = level == null ? "—" : level < 60 ? "Too dark" : level < 110 ? "A bit dim" : "Good lighting";
  const color = level == null ? T.sub : level < 60 ? T.red : level < 110 ? T.amber : T.sage;

  return (
    <Card className="!p-5">
      <div className="flex items-center justify-between mb-1">
        <div className="flex items-center gap-2"><Camera size={16} style={{ color: T.blue }} /><div className="font-semibold text-sm">Ambient light check</div></div>
        <button onClick={() => setOn((o) => !o)} className="w-11 h-6 rounded-full relative transition-colors shrink-0" style={{ background: on ? T.blue : T.line }}>
          <span className="absolute top-0.5 w-5 h-5 rounded-full bg-white transition-all" style={{ left: on ? 22 : 2 }} />
        </button>
      </div>
      <p className="text-xs mb-3" style={{ color: T.sub }}>Reads real relative brightness from your camera feed — not a calibrated light meter, just a directional check.</p>
      {error && <p className="text-xs" style={{ color: T.red }}>{error}</p>}
      {on && !error && (
        <div className="flex items-center gap-3">
          <div className="text-2xl font-bold" style={{ fontFamily: DISPLAY, color: T.ink }}>{level ?? "…"}</div>
          <Pill bg={`${color}22`} fg={color}>{label}</Pill>
        </div>
      )}
    </Card>
  );
}

// ---------- screen-time tracker (real elapsed time, toggle-based — not OS-level tracking) ----------
function ScreenTimeTracker({ onLogMinutes, totalTodayMinutes }) {
  const T = useContext(ThemeCtx);
  const [active, setActive] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const lastTickRef = useRef(null);

  useEffect(() => {
    if (!active) return;
    lastTickRef.current = Date.now();
    const id = setInterval(() => {
      const now = Date.now();
      const delta = (now - lastTickRef.current) / 1000;
      lastTickRef.current = now;
      setSeconds((s) => s + delta);
    }, 1000);
    return () => clearInterval(id);
  }, [active]);

  const stop = () => {
    setActive(false);
    const mins = Math.round(seconds / 60);
    if (mins > 0) onLogMinutes(mins);
    setSeconds(0);
  };

  const mm = String(Math.floor(seconds / 60)).padStart(2, "0");
  const ss = String(Math.floor(seconds % 60)).padStart(2, "0");

  return (
    <Card className="!p-5">
      <div className="flex items-center gap-2 mb-1"><Clock size={16} style={{ color: T.blue }} /><div className="font-semibold text-sm">Screen time tracker</div></div>
      <p className="text-xs mb-4" style={{ color: T.sub }}>Counts real elapsed time while toggled on — a web app can't see other apps, so this only tracks time spent here, honestly.</p>
      <div className="flex items-center justify-between">
        <div className="text-3xl font-bold tabular-nums" style={{ fontFamily: DISPLAY, color: T.ink }}>{mm}:{ss}</div>
        <div className="text-xs" style={{ color: T.sub }}>{totalTodayMinutes}m logged today</div>
      </div>
      <div className="mt-4">
        {!active ? (
          <button onClick={() => setActive(true)} className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-sm font-semibold text-white" style={{ background: T.ink }}><Play size={14} /> Start tracking</button>
        ) : (
          <button onClick={stop} className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-sm font-semibold text-white" style={{ background: T.red }}><Square size={14} /> Stop & log</button>
        )}
      </div>
    </Card>
  );
}


function BottomNav({ tab, setTab }) {
  const T = useContext(ThemeCtx);
  const items = [
    { key: "home", label: "Home", icon: HomeIcon },
    { key: "nudges", label: "Nudges", icon: Lightbulb },
    { key: "history", label: "History", icon: BarChart3 },
    { key: "profile", label: "Profile", icon: UserCircle2 },
  ];
  return (
    <div className="fixed bottom-0 left-0 right-0 border-t print:hidden" style={{ background: T.card, borderColor: T.line }}>
      <div className="max-w-xl mx-auto flex">
        {items.map((it) => {
          const Icon = it.icon;
          const active = tab === it.key;
          return (
            <button key={it.key} onClick={() => setTab(it.key)} className="flex-1 flex flex-col items-center gap-1 py-3">
              <div className="w-9 h-9 rounded-full flex items-center justify-center" style={{ background: active ? `${T.red}1A` : "transparent" }}>
                <Icon size={18} style={{ color: active ? T.red : T.sub }} />
              </div>
              <span className="text-[10px] font-semibold tracking-wide" style={{ color: active ? T.red : T.sub }}>{it.label.toUpperCase()}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function Header({ user, tierName }) {
  const T = useContext(ThemeCtx);
  return (
    <div className="flex items-center justify-between px-6 pt-6 pb-4">
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-full flex items-center justify-center font-bold text-sm text-white" style={{ background: `conic-gradient(${T.amber}, ${T.blue})` }}>
          {(user || "G").slice(0, 1).toUpperCase()}
        </div>
        <div><div className="text-xs font-bold" style={{ color: T.red }}>{(user || "Guest").toUpperCase()}</div><div className="text-sm font-semibold" style={{ color: T.ink }}>{tierName}</div></div>
      </div>
      <div className="w-9 h-9 rounded-full flex items-center justify-center border" style={{ borderColor: T.line }}><Bell size={16} style={{ color: T.sub }} /></div>
    </div>
  );
}

// ---------- tabs ----------
function HomeTab({ answers, events, streak, onLogScreenTime }) {
  const T = useContext(ThemeCtx);
  const { score, tier, avgOutdoor } = useMemo(() => computeRisk(answers), [answers]);
  const applicable = useMemo(() => RULES.filter((r) => r.test(answers, { avgOutdoor })), [answers, avgOutdoor]);
  const shownRecs = applicable.filter((r) => r.priority !== "LOW").slice(0, 4);

  const today = new Date().toDateString();
  const todays = events.filter((e) => new Date(e.time).toDateString() === today);
  const breaksToday = todays.filter((e) => e.type === "2020").length;
  const focusMinutesToday = todays.filter((e) => e.type === "study").length * 25;
  const screenMinutesToday = todays.filter((e) => e.type === "screentime").reduce((sum, e) => sum + (e.minutes || 0), 0);

  return (
    <div className="px-5 pb-24 space-y-5">
      <FactCard />
      <Card><Gauge score={score} tier={tier} /></Card>

      <div className="grid grid-cols-2 gap-3">
        <Card className="!p-4"><Clock size={16} style={{ color: T.blue }} /><div className="mt-2 text-xs" style={{ color: T.sub }}>Focus time today</div><div className="text-lg font-bold" style={{ fontFamily: DISPLAY }}>{focusMinutesToday}m</div></Card>
        <Card className="!p-4"><CheckCircle2 size={16} style={{ color: T.sage }} /><div className="mt-2 text-xs" style={{ color: T.sub }}>Breaks today</div><div className="text-lg font-bold" style={{ fontFamily: DISPLAY }}>{breaksToday}</div></Card>
        <Card className="!p-4"><Sun size={16} style={{ color: T.amber }} /><div className="mt-2 text-xs" style={{ color: T.sub }}>Outdoor time (self-reported)</div><div className="text-lg font-bold" style={{ fontFamily: DISPLAY }}>{avgOutdoor.toFixed(1)}h</div></Card>
        <Card className="!p-4"><Flame size={16} style={{ color: T.red }} /><div className="mt-2 text-xs" style={{ color: T.sub }}>Day streak</div><div className="text-lg font-bold" style={{ fontFamily: DISPLAY }}>{streak}</div></Card>
      </div>

      <ScreenTimeTracker onLogMinutes={onLogScreenTime} totalTodayMinutes={screenMinutesToday} />

      <Card>
        <div className="text-sm font-semibold mb-4">You vs. the study sample</div>
        <CompareBar label="Daily screen time" value={answers.screenHours} studyAvg={STUDY.avgScreen} unit="h" color={T.blue} />
        <CompareBar label="Daily outdoor time" value={Number(avgOutdoor.toFixed(1))} studyAvg={STUDY.avgOutdoor} unit="h" color={T.amber} />
        <p className="text-xs mt-3" style={{ color: T.sub }}>From the YSK 2026 Kisumu baseline study (n=120).</p>
      </Card>

      {events.length > 0 && (
        <Card className="!bg-transparent !p-4" style={{ background: T.sageSoft, borderColor: T.sageSoft }}>
          <div className="flex items-center gap-2"><Sparkles size={15} style={{ color: T.sage }} />
            <p className="text-sm font-medium" style={{ color: T.ink }}>{events.length} action{events.length === 1 ? "" : "s"} logged so far — that's real, measurable progress.</p>
          </div>
        </Card>
      )}

      <WhatsAppShare score={score} tier={tier} streak={streak} />
      <Counselor recommendations={shownRecs} />
    </div>
  );
}

function NudgesTab({ answers, onLogBreak, onLogStudy, soundOn, setSoundOn }) {
  const T = useContext(ThemeCtx);
  const { avgOutdoor } = useMemo(() => computeRisk(answers), [answers]);
  const applicable = useMemo(() => RULES.filter((r) => r.test(answers, { avgOutdoor })), [answers, avgOutdoor]);
  const highMed = applicable.filter((r) => r.priority !== "LOW").slice(0, 4);
  const closing = applicable.find((r) => r.priority === "LOW");
  const shown = closing && !highMed.find((r) => r.id === closing.id) ? [...highMed, closing] : highMed;

  return (
    <div className="px-5 pb-24 space-y-5">
      <Card className="!p-4 flex items-center justify-between">
        <div className="flex items-center gap-2">{soundOn ? <Volume2 size={16} style={{ color: T.blue }} /> : <VolumeX size={16} style={{ color: T.sub }} />}<span className="text-sm font-medium">Sound alerts on timers</span></div>
        <button onClick={() => setSoundOn((s) => !s)} className="w-11 h-6 rounded-full relative transition-colors shrink-0" style={{ background: soundOn ? T.blue : T.line }}>
          <span className="absolute top-0.5 w-5 h-5 rounded-full bg-white transition-all" style={{ left: soundOn ? 22 : 2 }} />
        </button>
      </Card>

      <div className="flex items-center gap-2 pt-1"><Sparkles size={16} style={{ color: T.violet }} /><div className="text-sm font-semibold">Recommended actions, in priority order</div></div>
      <div className="space-y-3">
        {shown.map((r) => {
          const st = PRIORITY_STYLE[r.priority];
          return (
            <Card key={r.id} className="!p-5">
              <Pill bg={st.bg} fg={st.fg}>{st.label}</Pill>
              <div className="font-semibold text-sm mt-2 mb-1">{r.title}</div>
              <p className="text-sm" style={{ color: T.sub }}>{r.action}</p>
              <div className="flex items-center gap-1 mt-2 text-[11px]" style={{ color: T.sub }}><Info size={11} /> Evidence: {r.evidence}</div>
            </Card>
          );
        })}
      </div>
      <TwentyTwentyTimer onComplete={onLogBreak} soundOn={soundOn} />
      <StudyTimer onComplete={onLogStudy} soundOn={soundOn} />
      <AmbientLight />
    </div>
  );
}

function HistoryTab({ events, addEvent }) {
  const T = useContext(ThemeCtx);
  const [text, setText] = useState("");

  const days = [...Array(7)].map((_, i) => {
    const d = new Date(); d.setDate(d.getDate() - (6 - i));
    return d;
  });
  const counts = days.map((d) => events.filter((e) => new Date(e.time).toDateString() === d.toDateString()).length);
  const maxCount = Math.max(1, ...counts);

  const log = () => {
    const t = text.trim();
    if (!t) return;
    addEvent(t, "manual");
    setText("");
  };

  const sorted = [...events].sort((a, b) => b.time - a.time);

  return (
    <div className="px-5 pb-24 space-y-5">
      <Card className="pt-1">
        <div className="flex items-center justify-between mb-1"><div className="font-semibold text-sm">Weekly activity</div></div>
        <p className="text-xs mb-4" style={{ color: T.sub }}>Logged actions per day — real entries only, no simulated data.</p>
        <div className="flex items-end justify-between gap-2 h-28">
          {counts.map((c, i) => (
            <div key={i} className="flex-1 flex flex-col items-center gap-1.5">
              <div className="w-full rounded-md" style={{ height: `${Math.max(6, (c / maxCount) * 90)}px`, background: c > 0 ? T.sage : T.line }} />
              <span className="text-[10px]" style={{ color: T.sub }}>{"SMTWTFS"[days[i].getDay()]}</span>
            </div>
          ))}
        </div>
      </Card>

      <Card>
        <div className="font-semibold text-sm mb-3">Add to your log</div>
        <div className="flex gap-2">
          <input value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => e.key === "Enter" && log()} placeholder="e.g. 5-min distant horizon look"
            className="flex-1 px-3.5 py-2.5 rounded-lg border text-sm outline-none" style={{ borderColor: T.line, background: T.card, color: T.ink }} />
          <button onClick={log} className="px-4 py-2.5 rounded-lg text-sm font-semibold text-white inline-flex items-center gap-1.5" style={{ background: T.sage }}><Plus size={14} /> Log</button>
        </div>
      </Card>

      <div>
        <div className="text-xs font-semibold mb-2.5" style={{ color: T.sub }}>DAILY LOG</div>
        <div className="space-y-2">
          {sorted.length === 0 && <p className="text-sm" style={{ color: T.sub }}>Nothing logged yet — completed timers and manual entries will show up here.</p>}
          {sorted.map((e) => (
            <Card key={e.id} className="!p-3.5 flex items-center gap-3">
              <CheckCircle2 size={16} style={{ color: T.sage }} />
              <div className="flex-1"><div className="text-sm font-medium">{e.text}</div><div className="text-xs" style={{ color: T.sub }}>{new Date(e.time).toLocaleString()}</div></div>
            </Card>
          ))}
        </div>
      </div>
    </div>
  );
}

function ProfileTab({ user, points, dark, setDark, onErase, onSignOut, onRetake }) {
  const T = useContext(ThemeCtx);
  const { current, next } = tierFor(points);
  const nextMin = next ? next.min : current.min;
  const progress = next ? Math.min(100, Math.round(((points - current.min) / (nextMin - current.min)) * 100)) : 100;
  const [confirmErase, setConfirmErase] = useState(false);

  return (
    <div className="px-5 pb-24 space-y-5">
      <Card className="flex flex-col items-center text-center !pt-8">
        <div className="w-16 h-16 rounded-full flex items-center justify-center text-xl font-bold text-white mb-3" style={{ background: `conic-gradient(${T.amber}, ${T.blue})` }}>
          {(user || "G").slice(0, 1).toUpperCase()}
        </div>
        <div className="font-bold text-lg">{user || "Guest"}</div>
        <button onClick={onRetake} className="text-xs font-semibold mt-2" style={{ color: T.blue }}>Retake the assessment</button>
      </Card>

      <Card>
        <div className="flex items-center justify-between mb-1"><div className="font-semibold text-sm">{current.name}</div><Pill bg={T.redSoft} fg={T.red}>{points} pts</Pill></div>
        <div className="w-full h-2 rounded-full overflow-hidden mt-3 mb-1.5" style={{ background: T.line }}>
          <div className="h-full rounded-full" style={{ width: `${progress}%`, background: T.red }} />
        </div>
        <p className="text-xs" style={{ color: T.sub }}>{next ? `${nextMin - points > 0 ? nextMin - points : 0} more logged actions to reach ${next.name}` : "Highest tier reached"}</p>
      </Card>

      <Card className="flex items-center justify-between">
        <div className="flex items-center gap-2">{dark ? <Moon size={16} style={{ color: T.sub }} /> : <SunMedium size={16} style={{ color: T.sub }} />}<span className="text-sm font-medium">Dark mode</span></div>
        <button onClick={() => setDark((d) => !d)} className="w-11 h-6 rounded-full relative transition-colors" style={{ background: dark ? T.blue : T.line }}>
          <span className="absolute top-0.5 w-5 h-5 rounded-full bg-white transition-all" style={{ left: dark ? 22 : 2 }} />
        </button>
      </Card>

      <ShareCard />

      <div>
        <div className="text-xs font-semibold mb-2.5" style={{ color: T.red }}>SECURITY & DATA CONTROL</div>
        <Card>
          <div className="font-semibold text-sm mb-1">Erase my data</div>
          <p className="text-xs mb-3" style={{ color: T.sub }}>Nothing you enter here is ever sent to a server — it only exists in this browser. This clears it for good.</p>
          {!confirmErase ? (
            <button onClick={() => setConfirmErase(true)} className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-sm font-semibold" style={{ color: T.red, border: `1px solid ${T.red}` }}>
              <Trash2 size={14} /> Erase my data
            </button>
          ) : (
            <div className="flex gap-2">
              <button onClick={() => setConfirmErase(false)} className="flex-1 px-4 py-2.5 rounded-lg text-sm font-semibold" style={{ border: `1px solid ${T.line}`, color: T.sub }}>Cancel</button>
              <button onClick={onErase} className="flex-1 px-4 py-2.5 rounded-lg text-sm font-semibold text-white" style={{ background: T.red }}>Confirm erase</button>
            </div>
          )}
          <button onClick={onSignOut} className="w-full mt-2.5 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-sm font-semibold" style={{ color: T.sub, border: `1px solid ${T.line}` }}>
            <LogOut size={14} /> Sign out
          </button>
        </Card>
      </div>

      <p className="text-xs text-center" style={{ color: T.sub }}>YSK 2026 project prototype — not a medical device.</p>
    </div>
  );
}

// ---------- root ----------
export default function App() {
  const [screen, setScreen] = useState("gate"); // gate | landing | assess | app
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState(DEFAULT_ANSWERS);
  const [user, setUser] = useState(null);
  const [tab, setTab] = useState("home");
  const [events, setEvents] = useState([]);
  const [dark, setDark] = useState(false);
  const [soundOn, setSoundOn] = useState(true);

  const addEvent = (text, type = "manual", extra = {}) => setEvents((e) => [...e, { id: Date.now() + Math.random(), text, type, time: Date.now(), ...extra }]);

  const streak = useMemo(() => {
    let s = 0;
    for (let i = 0; ; i++) {
      const d = new Date(); d.setDate(d.getDate() - i);
      const has = events.some((e) => new Date(e.time).toDateString() === d.toDateString());
      if (has) s++; else break;
      if (i > 60) break;
    }
    return s;
  }, [events]);

  const { current } = tierFor(events.length);

  const resetAll = () => { setEvents([]); setAnswers(DEFAULT_ANSWERS); setUser(null); setScreen("gate"); setTab("home"); };

  return (
    <Shell dark={dark}>
      {screen === "gate" && <Gate onEnter={(n) => { setUser(n); setScreen("landing"); }} />}
      {screen === "landing" && <Landing onStart={() => setScreen("assess")} user={user} />}
      {screen === "assess" && (
        <Assessment answers={answers} setAnswers={setAnswers} step={step} setStep={setStep} onFinish={() => setScreen("app")} />
      )}
      {screen === "app" && (
        <>
          <Header user={user} tierName={current.name} />
          {tab === "home" && <HomeTab answers={answers} events={events} streak={streak} onLogScreenTime={(mins) => addEvent(`Tracked ${mins} min of screen time`, "screentime", { minutes: mins })} />}
          {tab === "nudges" && <NudgesTab answers={answers} soundOn={soundOn} setSoundOn={setSoundOn} onLogBreak={() => addEvent("20-20-20 break completed", "2020")} onLogStudy={() => addEvent("Completed a 25-min focus session", "study")} />}
          {tab === "history" && <HistoryTab events={events} addEvent={addEvent} />}
          {tab === "profile" && (
            <ProfileTab user={user} points={events.length} dark={dark} setDark={setDark} onErase={resetAll}
              onSignOut={() => { setScreen("gate"); setTab("home"); }} onRetake={() => { setStep(0); setScreen("assess"); }} />
          )}
          <BottomNav tab={tab} setTab={setTab} />
        </>
      )}
    </Shell>
  );
}
