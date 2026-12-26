"use client";
// Speech to text for "tell your stylist". Inside a Claude artifact the host's dictation
// takes the words; in a normal browser it is the Web Speech API. Either way, a short
// pause after speaking ends the turn.

import { useCallback, useEffect, useRef, useState } from "react";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Any = any;

const PAUSE_MS = 2200;

export function useVoice(onDone: (text: string) => void) {
  const [listening, setListening] = useState(false);
  const [heard, setHeard] = useState("");
  const [problem, setProblem] = useState("");
  const dictation = useRef<Any>(null);
  const session = useRef<{ stop: (send: boolean) => void } | null>(null);
  const done = useRef(onDone);
  done.current = onDone;

  useEffect(() => {
    (window as Any).claude?.use?.("dictation").then((d: Any) => (dictation.current = d), () => {});
    return () => session.current?.stop(false);
  }, []);

  /** Call straight from a tap: browsers only open the microphone then. */
  const start = useCallback(() => {
    if (session.current) return;
    setHeard("");
    setProblem("");
    const cant = "The mic isn’t available here. Type it instead.";
    let final = "", partial = "", timer = 0, over = false;
    const offs: (() => void)[] = [];
    const text = () => `${final} ${partial}`.replace(/\s+/g, " ").trim();

    const finish = (send: boolean, halt: () => unknown) => {
      if (over) return;
      over = true;
      clearTimeout(timer);
      Promise.resolve(halt()).finally(() => {
        offs.forEach((off) => off());
        session.current = null;
        setListening(false);
        if (send && text()) done.current(text());
      });
    };
    const update = (halt: () => unknown) => {
      setHeard(text());
      clearTimeout(timer);
      if (text()) timer = window.setTimeout(() => finish(true, halt), PAUSE_MS);
    };

    const d = dictation.current;
    if (d) {
      const halt = () => d.stop().catch(() => {});
      offs.push(
        d.onPartial((e: Any) => ((partial = e.text), update(halt))),
        d.onFinal((e: Any) => ((final += e.text), (partial = ""), update(halt))),
      );
      session.current = { stop: (send) => finish(send, halt) };
      setListening(true);
      d.start().catch(() => {
        setProblem(cant);
        finish(false, () => {});
      });
      return;
    }

    const Rec = (window as Any).SpeechRecognition || (window as Any).webkitSpeechRecognition;
    if (!Rec) return setProblem(cant);
    const rec = new Rec();
    rec.lang = "en-IN";
    rec.interimResults = true;
    rec.continuous = true;
    const halt = () => rec.stop();
    rec.onresult = (e: Any) => {
      final = Array.from(e.results as ArrayLike<Any>).map((r: Any) => r[0].transcript).join(" ");
      update(halt);
    };
    rec.onerror = () => (setProblem(cant), finish(false, halt));
    rec.onend = () => finish(true, () => {});
    session.current = { stop: (send) => finish(send, halt) };
    setListening(true);
    rec.start();
  }, []);

  const stop = useCallback((send = true) => session.current?.stop(send), []);
  return { listening, heard, problem, start, stop };
}
