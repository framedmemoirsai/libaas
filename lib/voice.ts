"use client";
// Speech to text for "tell your stylist". Inside a Claude artifact the host's dictation
// takes the words; in a normal browser it is the Web Speech API. Either way, a short
// pause after speaking ends the turn.
//
// Browsers stop recognising on their own, sometimes mid-sentence, so until the pause is
// ours (or you tap done) a fresh recogniser picks up where the last one left off.

import { useCallback, useEffect, useRef, useState } from "react";
import { joinHeard } from "./speech";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Any = any;

const PAUSE_MS = 2200;
/** How long to wait for the first word. */
const SILENCE_MS = 8000;
/** How long the recogniser gets to hand over its last words after being told to stop. */
const LAST_WORDS_MS = 1500;

const PROBLEMS: Record<string, string> = {
  "not-allowed": "Allow the microphone for this site, then tap the orb again.",
  "service-not-allowed": "Speech to text is off on this device. Turn on dictation, or type it.",
  "audio-capture": "No microphone found. Type it instead.",
  network: "Speech to text couldn’t connect. Try Chrome or Safari, or type it.",
};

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
        if (!send || !text()) return;
        setHeard("");
        done.current(text());
      });
    };
    const update = (onPause: () => void) => {
      setHeard(text());
      if (!text()) return;
      clearTimeout(timer);
      timer = window.setTimeout(onPause, PAUSE_MS);
    };

    const d = dictation.current;
    if (d) {
      const halt = () => d.stop().catch(() => {});
      const pause = () => finish(true, halt);
      offs.push(
        d.onPartial((e: Any) => ((partial = e.text), update(pause))),
        d.onFinal((e: Any) => ((final += e.text), (partial = ""), update(pause))),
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
    if (!Rec) return setProblem("This browser can’t take speech. Try Chrome or Safari, or type it.");

    let rec: Any;
    let kept = ""; // what earlier recognisers heard in this turn
    let closing = false, failed = false, quickEnds = 0;
    const end = (send: boolean) => finish(send, () => rec.abort()); // the mic never stays open
    /** Stop listening, but wait for the last words before sending. */
    const close = () => {
      if (closing) return;
      closing = true;
      clearTimeout(timer);
      timer = window.setTimeout(() => end(true), LAST_WORDS_MS);
      rec.stop();
    };

    const listen = () => {
      const began = Date.now();
      rec = new Rec();
      rec.lang = "en-IN";
      rec.interimResults = true;
      rec.continuous = true;
      rec.onresult = (e: Any) => {
        if (over) return;
        final = `${kept} ${joinHeard(Array.from(e.results as ArrayLike<Any>, (r: Any) => r[0].transcript))}`;
        if (closing) setHeard(text());
        else update(close);
      };
      rec.onerror = (e: Any) => {
        if (over || e.error === "no-speech" || e.error === "aborted") return;
        failed = true;
        setProblem(PROBLEMS[e.error] ?? cant);
      };
      rec.onend = () => {
        if (over) return;
        // words already heard are worth sending, even after an error
        if (closing || failed) return end(true);
        kept = final;
        quickEnds = Date.now() - began < 1000 ? quickEnds + 1 : 0;
        if (quickEnds >= 3) return end(true); // it won't stay on: don't loop
        listen();
      };
      try {
        rec.start();
      } catch {
        setProblem(cant);
        end(false);
      }
    };

    session.current = { stop: (send) => (send ? close() : end(false)) };
    setListening(true);
    timer = window.setTimeout(() => {
      setProblem("I didn’t catch that. Tap the orb and try again.");
      end(false);
    }, SILENCE_MS);
    listen();
  }, []);

  const stop = useCallback((send = true) => session.current?.stop(send), []);
  return { listening, heard, problem, start, stop };
}
