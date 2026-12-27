import { Fragment, useEffect, useRef, useState } from "react";
import { Send, Bot, LoaderCircle, RotateCcw, LifeBuoy } from "lucide-react";
import { useApi } from "../hooks/useApi.js";
import { post } from "../lib/api.js";
import { PageHeader, Section, Skeleton, ErrorNote } from "../components/ui/Section.jsx";
import { InsightCard } from "../components/InsightCard.jsx";
import { Button, buttonClass } from "../components/ui/Button.jsx";
import { Textarea } from "../components/ui/Field.jsx";

const SUGGESTIONS = ["How did my week go?", "Plan my workouts for next week", "Am I eating enough protein?", "How can I sleep better?"];

/** Turns the coach's plain text into paragraphs and lists, with **bold**. No HTML is injected. */
function RichText({ text }) {
  const blocks = [];
  let list = null;
  for (const raw of text.split("\n")) {
    const line = raw.trim();
    const item = line.match(/^(?:[-*•]|\d+[.)])\s+(.*)$/);
    if (item) {
      if (!list) blocks.push((list = { type: "ul", items: [] }));
      list.items.push(item[1]);
    } else {
      list = null;
      if (line) blocks.push({ type: "p", text: line });
    }
  }
  const inline = (s) => s.split(/(\*\*[^*]+\*\*)/g).map((part, i) => (part.startsWith("**") && part.endsWith("**") ? <strong key={i}>{part.slice(2, -2)}</strong> : <Fragment key={i}>{part.replace(/^#+\s*/, "")}</Fragment>));
  return (
    <div className="flex flex-col gap-2">
      {blocks.map((b, i) =>
        b.type === "ul" ? (
          <ul key={i} className="ml-5 list-disc space-y-1">
            {b.items.map((it, j) => (
              <li key={j}>{inline(it)}</li>
            ))}
          </ul>
        ) : (
          <p key={i}>{inline(b.text)}</p>
        ),
      )}
    </div>
  );
}

function CoachChat() {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const endRef = useRef(null);

  // Braces matter: newer browsers return a Promise from scrollIntoView, and an
  // effect must return nothing or a cleanup function.
  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [messages, busy]);

  const ask = async (text) => {
    const message = text.trim();
    if (!message || busy) return;
    setError(null);
    const history = messages.slice(-6);
    setMessages((m) => [...m, { role: "user", content: message }]);
    setInput("");
    setBusy(true);
    try {
      const { reply, crisis, helpline } = await post("/insights/coach", { message, history: history.map(({ role, content }) => ({ role, content })) });
      setMessages((m) => [...m, { role: "assistant", content: reply, crisis: Boolean(crisis), helpline }]);
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="panel flex min-h-[28rem] flex-col">
      <div className="flex-1 space-y-4 overflow-y-auto p-5" aria-live="polite">
        {messages.length === 0 && (
          <div>
            <p className="text-ink-2">Ask about your training, food, sleep or stress. The coach looks at your last two weeks of data before answering.</p>
            <div className="mt-4 flex flex-wrap gap-2">
              {SUGGESTIONS.map((s) => (
                <button key={s} type="button" onClick={() => ask(s)} className="rounded-full border border-line-strong px-3 py-1.5 text-sm font-bold text-ink-2 hover:border-pandan hover:text-pandan-text">
                  {s}
                </button>
              ))}
            </div>
          </div>
        )}
        {messages.map((m, i) =>
          m.crisis ? (
            <div key={i} role="alert" className="flex gap-3 rounded-2xl border border-pea/40 bg-pea-soft p-4 text-[15px] text-ink">
              <LifeBuoy aria-hidden className="mt-0.5 size-5 shrink-0 text-pea-text" />
              <div className="flex flex-col gap-3">
                <RichText text={m.content} />
                <a href={m.helpline || "https://findahelpline.com"} target="_blank" rel="noreferrer" className={buttonClass("primary", "md", "self-start")}>
                  Find a helpline in your country
                </a>
              </div>
            </div>
          ) : (
          <div key={i} className={m.role === "user" ? "flex justify-end" : "flex gap-3"}>
            {m.role === "assistant" && <Bot aria-hidden className="mt-1 size-5 shrink-0 text-pandan-text" />}
            <div className={`max-w-[85%] rounded-2xl px-4 py-3 text-[15px] ${m.role === "user" ? "bg-pandan text-on-pandan" : "bg-sunken text-ink"}`}>
              <span className="sr-only">{m.role === "user" ? "You said:" : "Coach:"}</span>
              {m.role === "assistant" ? <RichText text={m.content} /> : m.content}
            </div>
          </div>
          ),
        )}
        {busy && (
          <p className="flex items-center gap-2 text-sm text-muted">
            <LoaderCircle aria-hidden className="size-4 animate-spin" /> Looking at your data…
          </p>
        )}
        <ErrorNote error={error} />
        <div ref={endRef} />
      </div>
      <form
        className="flex items-end gap-2 border-t border-line p-3"
        onSubmit={(e) => {
          e.preventDefault();
          ask(input);
        }}
      >
        <Textarea
          aria-label="Ask the coach"
          rows={1}
          maxLength={1000}
          placeholder="Ask a question…"
          className="min-h-11 flex-1 resize-none"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              ask(input);
            }
          }}
        />
        {messages.length > 0 && (
          <button type="button" onClick={() => setMessages([])} className="inline-flex size-11 items-center justify-center rounded-[10px] text-muted hover:bg-sunken hover:text-ink" aria-label="Start a new conversation" title="New conversation">
            <RotateCcw className="size-4" />
          </button>
        )}
        <Button type="submit" className="h-11" disabled={!input.trim() || busy} aria-label="Send">
          <Send aria-hidden className="size-4" />
        </Button>
      </form>
    </div>
  );
}

export default function Coach() {
  const insights = useApi("/insights");
  const coachOn = insights.data?.coach?.enabled;

  return (
    <div>
      <PageHeader title="Coach" description="Suggestions based on your last two weeks of workouts, meals, sleep, water and mood." />
      <ErrorNote error={insights.error} onRetry={insights.reload} />
      <div className="grid gap-x-10 gap-y-12 lg:grid-cols-[1fr_1.1fr]">
        <Section title="Recommendations" description="Updated every time you log something.">
          {insights.data ? (
            <div className="flex flex-col gap-3">
              {insights.data.insights.map((i) => (
                <InsightCard key={i.id} insight={i} />
              ))}
            </div>
          ) : (
            <Skeleton className="h-96" />
          )}
        </Section>
        <Section title="Ask the AI coach" description={coachOn ? "Answers use a summary of your data without your name or email. Not medical advice." : undefined}>
          {!insights.data ? (
            <Skeleton className="h-96" />
          ) : coachOn ? (
            <CoachChat />
          ) : (
            <div className="rounded-2xl border border-dashed border-line-strong p-6">
              <Bot aria-hidden className="size-7 text-muted" />
              <p className="mt-3 font-bold text-ink">The AI coach isn't switched on for this server</p>
              <p className="mt-1 text-ink-2">The recommendations on this page work without it. When the site owner adds an AI key, you'll be able to ask questions here about your own data.</p>
            </div>
          )}
        </Section>
      </div>
      <p className="mt-12 max-w-3xl text-sm text-muted">Hale gives general wellness suggestions, not medical advice. Talk to a doctor before big changes to your diet or exercise, especially if you have a health condition, an injury or are pregnant.</p>
    </div>
  );
}
