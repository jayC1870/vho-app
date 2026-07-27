import React, { useState, useEffect, useMemo, useRef } from "react";
import {
  Sun, Monitor, Eye, Clock, Timer as TimerIcon, CheckCircle2, AlertTriangle,
  ArrowRight, ArrowLeft, Printer, RotateCcw, Info, Sparkles, Play, Pause,
  QrCode, Lock, User, MessageCircle, Send, ShieldCheck, LogOut
} from "lucide-react";

// ---------- design tokens ----------
const C = {
  ink: "#141B2E",
  sub: "#5B6478",
  paper: "#F7F8FA",
  card: "#FFFFFF",
  line: "#E4E7EE",
  amber: "#E8963C",     // sunlight / outdoor / protective
  amberSoft: "#FBEEDD",
  blue: "#2F6FED",      // screens / risk
  blueSoft: "#E8EFFD",
  violet: "#7C5CBF",
  violetSoft: "#EFE9FA",
  red: "#C4593D",
  redSoft: "#FBEAE4",
  sage: "#4C8B6B",
  sageSoft: "#E7F1EC",
};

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
const STUDY = { avgScreen: 5.8, avgOutdoor: 0.7, neverHeardRule: 24, ruleNonAdherence: 55 };

// EDIT THESE TWO before printing your QR code / exhibition materials:
const APP_URL = "https://vho-app.vercel.app"; // replace with your real deployed URL
const ACCESS_CODE = "YSK2026"; // shown on your poster/handout so visitors can sign in

// ---------- recommendation logic (mirrors Appendix B) ----------
const RULES = [
  {
    id: "screen7",
    priority: "HIGH",
    test: (a, d) => a.screenHours > 7,
    title: "Cut unbroken screen stretches",
    action: "After 45 minutes on any device, take a full 10-minute screen break. Switch your phone to grayscale after 8pm, and ask a teacher about reducing digital homework load where possible.",
    evidence: "Huang et al., 2015",
  },
  {
    id: "outdoor30",
    priority: "HIGH",
    test: (a, d) => d.avgOutdoor < 0.5,
    title: "Get outdoors, even briefly",
    action: "Aim for 2 hours outdoors a day, starting by swapping one indoor break for an outdoor one. Natural light before 10am and after 3pm gives the biggest benefit.",
    evidence: "Wu et al., 2013",
  },
  {
    id: "combined",
    priority: "HIGH",
    test: (a, d) => d.avgOutdoor < 1 && a.screenHours > 5,
    title: "Outdoor time is your highest-leverage fix",
    action: "With low outdoor time and high screen time together, extra time outside reduces your risk more than cutting the same amount of screen time would.",
    evidence: "Rose et al., 2008",
  },
  {
    id: "rule2020",
    priority: "MED",
    test: (a, d) => a.adherence === "never" || a.adherence === "rarely",
    title: "Start the 20-20-20 rule",
    action: "Every 20 minutes, look at something 20 feet (about 6m) away for 20 seconds. A sticky note on your desk or a phone alarm labelled '20-20-20' makes it automatic — try the timer below.",
    evidence: "AAO Consensus, 2021",
  },
  {
    id: "distance",
    priority: "MED",
    test: (a, d) => a.screenDistance === "close",
    title: "Add some distance",
    action: "Hold your phone at arm's length (roughly 35cm) rather than close to your face, and prop devices up instead of holding them. Avoid using your phone lying flat on a pillow.",
    evidence: "Saw et al., 2002",
  },
  {
    id: "lighting",
    priority: "MED",
    test: (a, d) => a.lighting === "dim" || a.lighting === "dark",
    title: "Fix your lighting",
    action: "Use devices in a well-lit room and match your screen brightness to the room, not the other way around. Avoid using your phone in a fully dark room at night.",
    evidence: "Morgan et al., 2012",
  },
  {
    id: "maintain",
    priority: "LOW",
    test: (a, d) => true, // always eligible as closing note
    title: "Keep building on good habits",
    action: "Maintain your current routine and try adding 30 more minutes of outdoor time a day. Keep the 20-20-20 rule consistent — small, steady habits compound over months.",
    evidence: "Holden et al., 2016",
  },
];

const PRIORITY_STYLE = {
  HIGH: { bg: C.redSoft, fg: C.red, label: "High priority" },
  MED: { bg: C.amberSoft, fg: "#9A6423", label: "Worth addressing" },
  LOW: { bg: C.sageSoft, fg: C.sage, label: "Keep it up" },
};

const DEFAULT_ANSWERS = {
  age: 15, level: "Senior Secondary",
  diagnosed: "not_sure", wearsGlasses: "no", whiteboard: "never",
  screenHours: 5, screenDistance: "arm", lighting: "bright",
  schoolOutdoor: 1, weekendOutdoor: 2,
  heardRule: "yes", adherence: "sometimes",
  comfort: 6, symptoms: [],
};

// This rule-based score is the fallback / MVP scorer. Once you've exported your
// trained Random Forest to ONNX (see BUILD_GUIDE.md, Day 2-3), replace calls to
// computeRisk() with an async predictRisk(answers) from src/model.js, keeping
// this function as an automatic fallback if the model file fails to load.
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
function Shell({ children }) {
  useGoogleFonts();
  return (
    <div style={{ background: C.paper, minHeight: "100vh", fontFamily: BODY, color: C.ink }} className="w-full">
      {children}
    </div>
  );
}

function Pill({ children, bg, fg }) {
  return (
    <span
      className="inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold"
      style={{ background: bg, color: fg }}
    >
      {children}
    </span>
  );
}

function ProgressBar({ step, total }) {
  return (
    <div className="w-full h-1.5 rounded-full overflow-hidden" style={{ background: C.line }}>
      <div
        className="h-full rounded-full transition-all duration-500"
        style={{ width: `${(step / total) * 100}%`, background: `linear-gradient(90deg, ${C.amber}, ${C.blue})` }}
      />
    </div>
  );
}

function NavButtons({ onBack, onNext, nextLabel = "Continue", backDisabled }) {
  return (
    <div className="flex items-center justify-between mt-10">
      <button
        onClick={onBack}
        disabled={backDisabled}
        className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg text-sm font-semibold disabled:opacity-0"
        style={{ color: C.sub }}
      >
        <ArrowLeft size={16} /> Back
      </button>
      <button
        onClick={onNext}
        className="inline-flex items-center gap-2 px-6 py-3 rounded-lg text-sm font-semibold text-white shadow-sm"
        style={{ background: C.ink }}
      >
        {nextLabel} <ArrowRight size={16} />
      </button>
    </div>
  );
}

function Choice({ options, value, onChange, columns = 1 }) {
  return (
    <div className={`grid gap-2.5 ${columns === 2 ? "grid-cols-2" : "grid-cols-1"}`}>
      {options.map((o) => {
        const active = value === o.value;
        return (
          <button
            key={o.value}
            onClick={() => onChange(o.value)}
            className="text-left rounded-xl border px-4 py-3.5 transition-colors"
            style={{
              borderColor: active ? C.blue : C.line,
              background: active ? C.blueSoft : C.card,
            }}
          >
            <div className="font-semibold text-sm" style={{ color: C.ink }}>{o.label}</div>
            {o.hint && <div className="text-xs mt-0.5" style={{ color: C.sub }}>{o.hint}</div>}
          </button>
        );
      })}
    </div>
  );
}

function Slider({ value, onChange, min, max, step = 1, unit }) {
  return (
    <div>
      <div className="flex items-baseline gap-1.5 mb-3">
        <span className="text-3xl font-bold" style={{ fontFamily: DISPLAY, color: C.ink }}>{value}</span>
        <span className="text-sm" style={{ color: C.sub }}>{unit}</span>
      </div>
      <input
        type="range" min={min} max={max} step={step} value={value}
        onChange={(e) => onChange(parseFloat(e.target.value))}
        className="w-full"
        style={{ accentColor: C.blue }}
      />
      <div className="flex justify-between text-xs mt-1" style={{ color: C.sub }}>
        <span>{min}{unit}</span><span>{max}{unit}</span>
      </div>
    </div>
  );
}

function Card({ children, className = "" }) {
  return (
    <div className={`rounded-2xl border p-6 ${className}`} style={{ background: C.card, borderColor: C.line }}>
      {children}
    </div>
  );
}

// ---------- access gate ----------
function Gate({ onEnter }) {
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [touched, setTouched] = useState(false);
  const ok = code.trim().toUpperCase() === ACCESS_CODE;

  return (
    <div className="max-w-sm mx-auto px-6 pt-24 pb-16">
      <div className="flex flex-col items-center text-center mb-8">
        <div className="w-14 h-14 rounded-full flex items-center justify-center mb-4" style={{ background: `conic-gradient(${C.amber}, ${C.blue})` }}>
          <div className="w-11 h-11 rounded-full flex items-center justify-center" style={{ background: C.paper }}>
            <Lock size={18} style={{ color: C.ink }} />
          </div>
        </div>
        <h1 className="text-xl font-bold" style={{ fontFamily: DISPLAY, color: C.ink }}>Sign in to VHO</h1>
        <p className="text-sm mt-1.5" style={{ color: C.sub }}>Exhibition access — enter the code from the project board.</p>
      </div>

      <Card>
        <label className="text-xs font-semibold" style={{ color: C.sub }}>Your name</label>
        <input
          value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Amina"
          className="w-full mt-1.5 mb-4 px-3.5 py-2.5 rounded-lg border text-sm outline-none"
          style={{ borderColor: C.line }}
        />
        <label className="text-xs font-semibold" style={{ color: C.sub }}>Access code</label>
        <input
          value={code} onChange={(e) => setCode(e.target.value)} placeholder="Ask at the booth"
          className="w-full mt-1.5 px-3.5 py-2.5 rounded-lg border text-sm outline-none tracking-widest uppercase"
          style={{ borderColor: touched && !ok ? C.red : C.line }}
        />
        {touched && !ok && <div className="text-xs mt-1.5" style={{ color: C.red }}>That code isn't right — check the poster.</div>}

        <button
          onClick={() => { setTouched(true); if (ok) onEnter(name || "Guest"); }}
          className="w-full mt-5 inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg text-sm font-semibold text-white"
          style={{ background: C.ink }}
        >
          <ShieldCheck size={16} /> Continue
        </button>
      </Card>
      <p className="text-center text-xs mt-6" style={{ color: C.sub }}>
        Prototype access control for demo credibility — not a real account system.
      </p>
    </div>
  );
}

// ---------- share / QR ----------
function ShareCard() {
  const qrSrc = `https://api.qrserver.com/v1/create-qr-code/?size=220x220&margin=8&data=${encodeURIComponent(APP_URL)}`;
  return (
    <Card className="!p-5">
      <div className="flex items-center gap-2 mb-3">
        <QrCode size={16} style={{ color: C.blue }} />
        <div className="font-semibold text-sm">Try it on your own phone</div>
      </div>
      <div className="flex items-center gap-4">
        <img src={qrSrc} alt="QR code to open VHO" width={96} height={96} className="rounded-lg border" style={{ borderColor: C.line }} />
        <div>
          <p className="text-xs" style={{ color: C.sub }}>Scan, or visit:</p>
          <p className="text-xs font-semibold break-all mt-0.5" style={{ color: C.blue }}>{APP_URL}</p>
        </div>
      </div>
    </Card>
  );
}

// ---------- AI counselor (rule-grounded; wire to a real model per BUILD_GUIDE.md) ----------
function counselorReply(question, ruleContext) {
  const q = question.toLowerCase();
  const find = (kw) => ruleContext.find((r) => r.id.includes(kw) || r.title.toLowerCase().includes(kw));
  if (/sleep|tired|fatigue/.test(q)) return "Tired eyes by evening usually trace back to unbroken screen stretches and dim lighting late at night. Try the 20-20-20 rule during evening study, and keep the room lit rather than working by screen-glow alone.";
  if (/outdoor|sun|outside/.test(q)) return "Outdoor time is the single strongest protective factor in our study data — even 40 extra minutes a day, split across breaks, measurably lowers risk. Morning or late-afternoon light works best.";
  if (/screen|phone|laptop/.test(q)) return "It's less about total hours and more about unbroken stretches. Aim to break up any 45+ minute session with a real 10-minute look-away break, ideally outdoors.";
  if (/20.?20.?20|break/.test(q)) return "Every 20 minutes, look at something roughly 20 feet (6m) away for 20 seconds. Use the timer on this page — it does the counting for you.";
  if (/motivat|hard|can'?t|difficult/.test(q)) return "Start with just one habit — most students find the 20-20-20 rule easiest to stick to because it takes seconds, not minutes. Build from there rather than changing everything at once.";
  const fallback = ruleContext[0];
  return fallback
    ? `Based on your results, the highest-impact thing you can work on is: ${fallback.title.toLowerCase()}. ${fallback.action}`
    : "Good habits here are simple: more outdoor time, regular screen breaks, and the 20-20-20 rule. Ask me about any of those.";
}

function Counselor({ recommendations }) {
  const [messages, setMessages] = useState([
    { from: "bot", text: "Hi, I'm the VHO habit counselor. Ask me anything about your results — e.g. \"why is outdoor time so important?\"" },
  ]);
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
      <div className="flex items-center gap-2 mb-3">
        <MessageCircle size={16} style={{ color: C.violet }} />
        <div className="font-semibold text-sm">Ask the AI habit counselor</div>
      </div>
      <div className="space-y-2.5 mb-3 max-h-56 overflow-y-auto pr-1">
        {messages.map((m, i) => (
          <div key={i} className={`text-sm rounded-xl px-3.5 py-2.5 max-w-[85%] ${m.from === "user" ? "ml-auto text-white" : ""}`}
            style={{ background: m.from === "user" ? C.blue : C.blueSoft, color: m.from === "user" ? "#fff" : C.ink }}>
            {m.text}
          </div>
        ))}
      </div>
      <div className="flex gap-2">
        <input
          value={input} onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && send()}
          placeholder="Type a question…"
          className="flex-1 px-3.5 py-2.5 rounded-lg border text-sm outline-none" style={{ borderColor: C.line }}
        />
        <button onClick={send} className="w-10 h-10 rounded-lg flex items-center justify-center text-white shrink-0" style={{ background: C.ink }}>
          <Send size={15} />
        </button>
      </div>
      <p className="text-[11px] mt-2.5" style={{ color: C.sub }}>Grounded in this project's rule logic. Not a substitute for professional eye care advice.</p>
    </Card>
  );
}

// ---------- screens ----------
function Landing({ onStart, user, onSignOut }) {
  return (
    <div className="max-w-3xl mx-auto px-6 pt-20 pb-16 text-center">
      {user && (
        <div className="flex items-center justify-end gap-2 mb-4 text-xs" style={{ color: C.sub }}>
          <User size={13} /> Signed in as {user}
          <button onClick={onSignOut} className="inline-flex items-center gap-1 ml-2 font-semibold" style={{ color: C.ink }}>
            <LogOut size={12} /> Sign out
          </button>
        </div>
      )}
      <div className="inline-flex items-center gap-2 mb-8">
        <div className="relative w-11 h-11 rounded-full flex items-center justify-center" style={{ background: `conic-gradient(${C.amber}, ${C.blue})` }}>
          <div className="w-8 h-8 rounded-full flex items-center justify-center" style={{ background: C.paper }}>
            <Eye size={17} style={{ color: C.ink }} />
          </div>
        </div>
        <span className="text-sm font-semibold tracking-wide" style={{ color: C.sub }}>VISUAL HABIT OPTIMIZER</span>
      </div>
      <h1 className="text-4xl sm:text-5xl font-bold leading-tight" style={{ fontFamily: DISPLAY, color: C.ink }}>
        Your eyes split their day between <span style={{ color: C.amber }}>sunlight</span> and <span style={{ color: C.blue }}>screens.</span>
      </h1>
      <p className="mt-5 text-base sm:text-lg" style={{ color: C.sub }}>
        Answer a two-minute survey and get a personalised, evidence-based plan to lower your myopia risk —
        built on the YSK 2026 Kisumu study of 120 students.
      </p>
      <button
        onClick={onStart}
        className="mt-9 inline-flex items-center gap-2 px-7 py-3.5 rounded-full text-white font-semibold shadow-sm"
        style={{ background: C.ink }}
      >
        <Sparkles size={18} /> Take the assessment
      </button>

      <div className="mt-14 grid grid-cols-3 gap-4 text-left">
        <Card className="!p-4">
          <Monitor size={18} style={{ color: C.blue }} />
          <div className="mt-2 text-sm font-semibold">Screen habits</div>
          <div className="text-xs mt-1" style={{ color: C.sub }}>Hours, distance, lighting</div>
        </Card>
        <Card className="!p-4">
          <Sun size={18} style={{ color: C.amber }} />
          <div className="mt-2 text-sm font-semibold">Outdoor time</div>
          <div className="text-xs mt-1" style={{ color: C.sub }}>The strongest protective factor</div>
        </Card>
        <Card className="!p-4">
          <CheckCircle2 size={18} style={{ color: C.sage }} />
          <div className="mt-2 text-sm font-semibold">Your plan</div>
          <div className="text-xs mt-1" style={{ color: C.sub }}>Prioritised, not generic</div>
        </Card>
      </div>
      <p className="mt-10 text-xs" style={{ color: C.sub }}>
        Educational prototype for a school research project — not a medical device or diagnosis.
      </p>
    </div>
  );
}

const STEP_META = [
  { key: "about", title: "A bit about you", icon: Eye },
  { key: "vision", title: "Vision history", icon: Eye },
  { key: "screen", title: "Screen habits", icon: Monitor },
  { key: "outdoor", title: "Outdoor time", icon: Sun },
  { key: "habits", title: "20-20-20 rule", icon: Clock },
  { key: "comfort", title: "Eye comfort", icon: CheckCircle2 },
];

function Assessment({ answers, setAnswers, step, setStep, onFinish }) {
  const total = STEP_META.length;
  const meta = STEP_META[step];
  const set = (k, v) => setAnswers((a) => ({ ...a, [k]: v }));

  const body = () => {
    switch (meta.key) {
      case "about":
        return (
          <>
            <Slider value={answers.age} onChange={(v) => set("age", v)} min={11} max={18} unit=" yrs old" />
            <div className="mt-6">
              <div className="text-sm font-semibold mb-2.5" style={{ color: C.ink }}>School level</div>
              <Choice
                columns={2}
                value={answers.level}
                onChange={(v) => set("level", v)}
                options={[
                  { value: "Junior Secondary", label: "Junior Secondary" },
                  { value: "Senior Secondary", label: "Senior Secondary" },
                ]}
              />
            </div>
          </>
        );
      case "vision":
        return (
          <>
            <div className="text-sm font-semibold mb-2.5">Ever been diagnosed short-sighted?</div>
            <Choice
              columns={2}
              value={answers.diagnosed}
              onChange={(v) => set("diagnosed", v)}
              options={[
                { value: "yes", label: "Yes" }, { value: "no", label: "No" },
                { value: "not_sure", label: "Not sure" }, { value: "never_checked", label: "Never checked" },
              ]}
            />
            <div className="text-sm font-semibold mt-6 mb-2.5">Difficulty reading the whiteboard from the back?</div>
            <Choice
              columns={1}
              value={answers.whiteboard}
              onChange={(v) => set("whiteboard", v)}
              options={[
                { value: "never", label: "Never" },
                { value: "sometimes", label: "Sometimes" },
                { value: "often", label: "Often" },
              ]}
            />
          </>
        );
      case "screen":
        return (
          <>
            <div className="text-sm font-semibold mb-2.5">Daily hours on all devices (phone, tablet, laptop, TV)</div>
            <Slider value={answers.screenHours} onChange={(v) => set("screenHours", v)} min={0} max={14} unit="h" />
            <div className="text-sm font-semibold mt-7 mb-2.5">Typical distance from the screen</div>
            <Choice
              value={answers.screenDistance}
              onChange={(v) => set("screenDistance", v)}
              options={[
                { value: "close", label: "Close", hint: "Less than ~20cm" },
                { value: "arm", label: "Arm's length", hint: "About 20–35cm" },
                { value: "far", label: "Further away", hint: "More than 35cm" },
              ]}
            />
            <div className="text-sm font-semibold mt-7 mb-2.5">Lighting while using devices</div>
            <Choice
              columns={1}
              value={answers.lighting}
              onChange={(v) => set("lighting", v)}
              options={[
                { value: "bright", label: "Bright, well-lit room" },
                { value: "dim", label: "Dim room" },
                { value: "dark", label: "Fully dark room" },
              ]}
            />
          </>
        );
      case "outdoor":
        return (
          <>
            <div className="text-sm font-semibold mb-2.5">Outdoor time on a typical school day</div>
            <Slider value={answers.schoolOutdoor} onChange={(v) => set("schoolOutdoor", v)} min={0} max={5} step={0.5} unit="h" />
            <div className="text-sm font-semibold mt-7 mb-2.5">Outdoor time on a typical weekend day</div>
            <Slider value={answers.weekendOutdoor} onChange={(v) => set("weekendOutdoor", v)} min={0} max={8} step={0.5} unit="h" />
          </>
        );
      case "habits":
        return (
          <>
            <div className="text-sm font-semibold mb-2.5">Heard of the 20-20-20 rule?</div>
            <Choice
              columns={2}
              value={answers.heardRule}
              onChange={(v) => set("heardRule", v)}
              options={[{ value: "yes", label: "Yes" }, { value: "no", label: "No" }]}
            />
            <div className="text-sm font-semibold mt-7 mb-2.5">How often do you practise it?</div>
            <Choice
              value={answers.adherence}
              onChange={(v) => set("adherence", v)}
              options={[
                { value: "never", label: "Never" }, { value: "rarely", label: "Rarely" },
                { value: "sometimes", label: "Sometimes" }, { value: "often", label: "Often" },
                { value: "always", label: "Always" },
              ]}
            />
          </>
        );
      case "comfort":
        return (
          <>
            <div className="text-sm font-semibold mb-2.5">Eye comfort at the end of the school day</div>
            <Slider value={answers.comfort} onChange={(v) => set("comfort", v)} min={0} max={10} unit="/10" />
            <div className="text-sm font-semibold mt-7 mb-2.5">Any symptoms after extended device use?</div>
            <div className="grid grid-cols-2 gap-2.5">
              {["tired eyes", "headaches", "blurred vision", "dry eyes", "light sensitivity", "none"].map((s) => {
                const active = answers.symptoms.includes(s);
                return (
                  <button
                    key={s}
                    onClick={() => {
                      let next;
                      if (s === "none") next = active ? [] : ["none"];
                      else next = active ? answers.symptoms.filter((x) => x !== s) : [...answers.symptoms.filter((x) => x !== "none"), s];
                      set("symptoms", next);
                    }}
                    className="text-left rounded-xl border px-4 py-3 text-sm font-medium capitalize"
                    style={{ borderColor: active ? C.blue : C.line, background: active ? C.blueSoft : C.card }}
                  >
                    {s}
                  </button>
                );
              })}
            </div>
          </>
        );
      default: return null;
    }
  };

  return (
    <div className="max-w-xl mx-auto px-6 pt-14 pb-20">
      <div className="flex items-center justify-between mb-3">
        <span className="text-xs font-semibold tracking-wide" style={{ color: C.sub }}>STEP {step + 1} OF {total}</span>
        <span className="text-xs font-semibold" style={{ color: C.sub }}>{meta.title}</span>
      </div>
      <ProgressBar step={step + 1} total={total} />
      <h2 className="text-2xl font-bold mt-8 mb-7" style={{ fontFamily: DISPLAY, color: C.ink }}>{meta.title}</h2>
      {body()}
      <NavButtons
        backDisabled={step === 0}
        onBack={() => setStep((s) => Math.max(0, s - 1))}
        onNext={() => (step === total - 1 ? onFinish() : setStep((s) => s + 1))}
        nextLabel={step === total - 1 ? "See my results" : "Continue"}
      />
    </div>
  );
}

function Gauge({ score, tier }) {
  const tierColor = tier === "Low" ? C.sage : tier === "Medium" ? C.amber : C.red;
  return (
    <div>
      <div className="flex items-end justify-between mb-2">
        <div>
          <div className="text-5xl font-bold" style={{ fontFamily: DISPLAY, color: C.ink }}>{score}</div>
          <div className="text-xs" style={{ color: C.sub }}>risk score out of 100</div>
        </div>
        <Pill bg={`${tierColor}22`} fg={tierColor}>{tier} risk</Pill>
      </div>
      <div className="relative h-3 rounded-full overflow-hidden mt-4" style={{ background: C.line }}>
        <div className="absolute inset-y-0 left-0" style={{ width: "35%", background: C.sage }} />
        <div className="absolute inset-y-0" style={{ left: "35%", width: "30%", background: C.amber }} />
        <div className="absolute inset-y-0" style={{ left: "65%", width: "35%", background: C.red }} />
        <div
          className="absolute -top-1.5 w-1.5 h-6 rounded-full bg-white shadow"
          style={{ left: `calc(${score}% - 3px)`, border: `2px solid ${C.ink}` }}
        />
      </div>
      <div className="flex justify-between text-[11px] mt-1.5" style={{ color: C.sub }}>
        <span>Low</span><span>Medium</span><span>High</span>
      </div>
    </div>
  );
}

function CompareBar({ label, value, studyAvg, unit, color, goodDirection }) {
  const max = Math.max(value, studyAvg) * 1.25 || 1;
  return (
    <div className="mb-5 last:mb-0">
      <div className="flex justify-between text-xs mb-1.5">
        <span className="font-semibold" style={{ color: C.ink }}>{label}</span>
      </div>
      <div className="flex items-center gap-3 mb-1.5">
        <span className="text-xs w-14 shrink-0" style={{ color: C.sub }}>You</span>
        <div className="flex-1 h-3 rounded-full" style={{ background: C.line }}>
          <div className="h-full rounded-full" style={{ width: `${(value / max) * 100}%`, background: color }} />
        </div>
        <span className="text-xs font-semibold w-12 text-right">{value}{unit}</span>
      </div>
      <div className="flex items-center gap-3">
        <span className="text-xs w-14 shrink-0" style={{ color: C.sub }}>Study avg</span>
        <div className="flex-1 h-3 rounded-full" style={{ background: C.line }}>
          <div className="h-full rounded-full opacity-40" style={{ width: `${(studyAvg / max) * 100}%`, background: color }} />
        </div>
        <span className="text-xs w-12 text-right" style={{ color: C.sub }}>{studyAvg}{unit}</span>
      </div>
    </div>
  );
}

function TwentyTwentyTimer() {
  const [phase, setPhase] = useState("idle"); // idle | work | break
  const [secondsLeft, setSecondsLeft] = useState(20 * 60);
  const tickRef = useRef(null);

  useEffect(() => {
    if (phase === "idle") return;
    tickRef.current = setInterval(() => {
      setSecondsLeft((s) => {
        if (s <= 1) {
          setPhase((p) => (p === "work" ? "break" : "work"));
          return phase === "work" ? 20 : 20 * 60;
        }
        return s - 1;
      });
    }, 1000);
    return () => clearInterval(tickRef.current);
  }, [phase]);

  const mm = String(Math.floor(secondsLeft / 60)).padStart(2, "0");
  const ss = String(secondsLeft % 60).padStart(2, "0");

  return (
    <Card>
      <div className="flex items-center gap-2 mb-1">
        <TimerIcon size={17} style={{ color: C.blue }} />
        <div className="font-semibold text-sm">20-20-20 timer</div>
      </div>
      <p className="text-xs mb-4" style={{ color: C.sub }}>Every 20 minutes, look 20 feet away for 20 seconds.</p>
      <div className="flex items-center gap-5">
        <div className="text-4xl font-bold tabular-nums" style={{ fontFamily: DISPLAY, color: phase === "break" ? C.amber : C.ink }}>
          {phase === "idle" ? "20:00" : `${mm}:${ss}`}
        </div>
        <div>
          <div className="text-xs font-semibold" style={{ color: C.sub }}>
            {phase === "idle" && "Ready to start"}
            {phase === "work" && "Working — stay focused"}
            {phase === "break" && "Look 20 feet away now"}
          </div>
        </div>
      </div>
      <div className="flex gap-2 mt-4">
        {phase === "idle" ? (
          <button onClick={() => { setPhase("work"); setSecondsLeft(20 * 60); }} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-semibold text-white" style={{ background: C.ink }}>
            <Play size={14} /> Start
          </button>
        ) : (
          <>
            <button onClick={() => setPhase("idle")} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-semibold" style={{ color: C.sub, border: `1px solid ${C.line}` }}>
              <RotateCcw size={14} /> Reset
            </button>
          </>
        )}
      </div>
    </Card>
  );
}

function Results({ answers, onRestart }) {
  const { score, tier, avgOutdoor } = useMemo(() => computeRisk(answers), [answers]);
  const applicable = useMemo(
    () => RULES.filter((r) => r.test(answers, { avgOutdoor })).filter((r) => r.priority !== "LOW" || true),
    [answers, avgOutdoor]
  );
  const highMed = applicable.filter((r) => r.priority !== "LOW").slice(0, 4);
  const closing = applicable.find((r) => r.priority === "LOW");
  const shown = closing && !highMed.find((r) => r.id === closing.id) ? [...highMed, closing] : highMed;

  return (
    <div className="max-w-3xl mx-auto px-6 pt-14 pb-20 print:pt-4">
      <div className="flex items-center justify-between mb-8 print:hidden">
        <span className="text-xs font-semibold tracking-wide" style={{ color: C.sub }}>YOUR RESULTS</span>
        <div className="flex gap-3">
          <button onClick={() => window.print()} className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-2 rounded-lg" style={{ border: `1px solid ${C.line}`, color: C.sub }}>
            <Printer size={14} /> Save / print report
          </button>
          <button onClick={onRestart} className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-2 rounded-lg" style={{ border: `1px solid ${C.line}`, color: C.sub }}>
            <RotateCcw size={14} /> Retake
          </button>
        </div>
      </div>

      <h2 className="text-3xl font-bold mb-1" style={{ fontFamily: DISPLAY, color: C.ink }}>Your personalised plan</h2>
      <p className="text-sm mb-8" style={{ color: C.sub }}>Based on your answers, compared against the YSK 2026 Kisumu baseline study (n=120).</p>

      <div className="grid grid-cols-2 gap-5 mb-6">
        <Card><Gauge score={score} tier={tier} /></Card>
        <Card>
          <div className="text-sm font-semibold mb-4">You vs. the study sample</div>
          <CompareBar label="Daily screen time" value={answers.screenHours} studyAvg={STUDY.avgScreen} unit="h" color={C.blue} />
          <CompareBar label="Daily outdoor time" value={Number(avgOutdoor.toFixed(1))} studyAvg={STUDY.avgOutdoor} unit="h" color={C.amber} />
        </Card>
      </div>

      <div className="mb-3 flex items-center gap-2">
        <Sparkles size={16} style={{ color: C.violet }} />
        <div className="text-sm font-semibold">Recommended actions, in priority order</div>
      </div>
      <div className="space-y-3 mb-6">
        {shown.map((r) => {
          const st = PRIORITY_STYLE[r.priority];
          return (
            <Card key={r.id} className="!p-5">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2 mb-1.5">
                    <Pill bg={st.bg} fg={st.fg}>{st.label}</Pill>
                  </div>
                  <div className="font-semibold text-sm mb-1">{r.title}</div>
                  <p className="text-sm" style={{ color: C.sub }}>{r.action}</p>
                  <div className="flex items-center gap-1 mt-2 text-[11px]" style={{ color: C.sub }}>
                    <Info size={11} /> Evidence: {r.evidence}
                  </div>
                </div>
              </div>
            </Card>
          );
        })}
      </div>

      <div className="print:hidden space-y-5">
        <Counselor recommendations={shown} />
        <TwentyTwentyTimer />
        <ShareCard />
      </div>

      <p className="mt-8 text-xs print:mt-4" style={{ color: C.sub }}>
        Prototype recommendation engine for the YSK 2026 project "AI-Powered Behavioural Intervention to Reduce Myopia
        Risk Through Optimised Visual Habits". Educational use only — not a diagnosis or medical device.
      </p>
    </div>
  );
}

export default function App() {
  const [screen, setScreen] = useState("gate"); // gate | landing | assess | results
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState(DEFAULT_ANSWERS);
  const [user, setUser] = useState(null);

  return (
    <Shell>
      {screen === "gate" && <Gate onEnter={(n) => { setUser(n); setScreen("landing"); }} />}
      {screen === "landing" && (
        <Landing
          onStart={() => setScreen("assess")}
          user={user}
          onSignOut={() => { setUser(null); setScreen("gate"); }}
        />
      )}
      {screen === "assess" && (
        <Assessment
          answers={answers}
          setAnswers={setAnswers}
          step={step}
          setStep={setStep}
          onFinish={() => setScreen("results")}
        />
      )}
      {screen === "results" && (
        <Results
          answers={answers}
          onRestart={() => { setScreen("landing"); setStep(0); setAnswers(DEFAULT_ANSWERS); }}
        />
      )}
    </Shell>
  );
}
