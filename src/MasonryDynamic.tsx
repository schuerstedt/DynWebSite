import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Masonry from "masonry-layout";
import {
  Card,
  MAX_H,
  MAX_W,
  buildInitialCards,
  clamp,
  evaluateEquation,
  prettySize,
} from "./core";
import { runCommand } from "./core/commands";
import { BoardClient } from "./api/boardClient";

/**
 * Masonry Dynamic Card System -- v5 (HTML & Markdown-aware equations)
 */

function CardView({ card }: { card: Card }) {
  const w = clamp(card.w, 1, MAX_W);
  const h = clamp(card.h, 1, MAX_H);
  const widthCls = `w${w}`;
  return (
    <div className={`grid-item ${widthCls}`} data-id={card.id} style={{ ["--rows" as any]: h }}>
      <div className="card">
        <div className="card-head">
          <span className="badge">Card</span>
          <h3 title={card.title}>{card.title}</h3>
          <span className="meta">ID {card.id} - {prettySize(w,h)}</span>
        </div>
        <div className="card-body content-shell">
          {card.mode === "sketch" && (<div className="sketch" aria-label="Sketch placeholder" />)}
          {card.mode === "html" && (<div className="html-host" aria-label="HTML content" dangerouslySetInnerHTML={{ __html: card.html || "<em>(empty)</em>" }} />)}
          {card.mode === "iframe" && (
            <iframe title={`card-${card.id}-iframe`} className="html-iframe" sandbox="allow-scripts" srcDoc={card.html || ""} src={card.src || undefined} />
          )}
          {card.mode === "equation" && (
            <iframe title={`card-${card.id}-eq`} className="html-iframe" sandbox="allow-scripts"
              srcDoc={`<!doctype html><meta charset='utf-8'><style>body{font:14px system-ui;line-height:1.35;padding:10px}img{max-width:100%;border-radius:6px}strong{display:block;margin-bottom:4px}</style><body>${card.html || ""}`} />
          )}
        </div>
      </div>
    </div>
  );
}

function Console({ onCommand, examples }:{ onCommand: (cmd:string)=>Promise<{ok:boolean,msg:string}>, examples: string[] }) {
  const [value,setValue] = useState("");
  const [history,setHistory] = useState<{text:string;result:{ok:boolean;msg:string};ts:number}[]>([]);
  const [busy,setBusy] = useState(false);
  const run = async (text:string) => { setBusy(true); try { const res = await onCommand(text); setHistory(h=>[{text, result:res, ts:Date.now()}, ...h]); } finally { setBusy(false); } };
  const submit = async (e:React.FormEvent) => { e.preventDefault(); const t = value.trim(); if (!t) return; await run(t); setValue(""); };
  return (
    <div className="console">
      <form onSubmit={submit} className="console-input">
        <input value={value} onChange={e=>setValue(e.target.value)} placeholder="Type a command... e.g. change card 1 to html(https://example.com)" />
        <button type="submit" disabled={busy}>{busy? "Running..." : "Run"}</button>
      </form>
      <div className="console-examples">
        {examples.map((ex,i)=>(<button key={i} onClick={()=>run(ex)}>{ex}</button>))}
      </div>
      <div className="console-log">
        {history.map((h,i)=>(
          <div key={i} className="log-line">
            <span className="user">&gt; {h.text}</span>
            <span className={`resp ${h.result.ok? "ok" : "err"}`}>{h.result.msg}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function MasonryDynamic(){
  const isTest = import.meta.env.MODE === "test";
  const preferServer =
    !isTest &&
    (typeof window !== "undefined" &&
      window.localStorage.getItem("masonry-mode") === "server") ||
    (!isTest && import.meta.env.VITE_USE_SERVER === "true");
  const apiBase =
    (typeof window !== "undefined" && (window as any).__MASONRY_API_BASE) ||
    import.meta.env.VITE_API_BASE ||
    "http://localhost:8787";

  const [cards,setCards] = useState<Card[]>(() =>
    buildInitialCards().map((card) => ({
      ...card,
      html: card.html,
      src: card.src,
    }))
  );
  const [mode, setMode] = useState<"local" | "server">(
    preferServer ? "server" : "local"
  );
  const [serverStatus, setServerStatus] = useState<
    "idle" | "connecting" | "online" | "error"
  >("idle");
  const gridRef = useRef<HTMLDivElement|null>(null);
  const msnryRef = useRef<any>(null);
  const clientRef = useRef<BoardClient | null>(null);

  useEffect(()=>{
    if(!gridRef.current) return;
    const msnry = new Masonry(gridRef.current, { itemSelector: ".grid-item", columnWidth: ".grid-sizer", gutter: ".gutter-sizer", percentPosition: true, transitionDuration: "0.2s" });
    msnryRef.current = msnry;
    const t = setTimeout(()=>msnry.layout(), 0);
    return ()=>{ clearTimeout(t); msnry.destroy(); msnryRef.current=null; };
  }, []);

  useEffect(()=>{
    if(!msnryRef.current) return;
    msnryRef.current.reloadItems();
    const t = setTimeout(()=> msnryRef.current && msnryRef.current.layout(), 0);
    return ()=> clearTimeout(t);
  }, [cards]);

  const connectServer = useCallback(async () => {
    setServerStatus("connecting");
    try {
      const client = new BoardClient(apiBase);
      await client.connect();
      clientRef.current = client;
      const remoteCards = await client.fetchBoard();
      setCards(remoteCards);
      setServerStatus("online");
    } catch (error) {
      console.error("Server connection failed", error);
      setServerStatus("error");
      setMode("local");
      clientRef.current?.dispose();
      clientRef.current = null;
    }
  }, [apiBase]);

  useEffect(() => {
    if (mode === "server") {
      let unsub: (() => void) | null = null;
      connectServer()
        .then(() => {
          if (clientRef.current) {
            unsub = clientRef.current.subscribe((remoteCards) => {
              setCards(remoteCards);
            });
          }
        })
        .catch(() => {
          // handled in connectServer
        });
      if (typeof window !== "undefined") {
        window.localStorage.setItem("masonry-mode", "server");
      }
      return () => {
        unsub?.();
        clientRef.current?.dispose();
        clientRef.current = null;
        setServerStatus("idle");
      };
    }
    clientRef.current?.dispose();
    clientRef.current = null;
    setServerStatus("idle");
    if (typeof window !== "undefined") {
      window.localStorage.setItem("masonry-mode", "local");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode]);

  const onCommand = async (raw:string) => {
    if (mode === "server") {
      const client = clientRef.current;
      if (!client) {
        return { ok: false, msg: "Server not connected" };
      }
      try {
        const result = await client.runCommand(raw);
        if (result.cards) setCards(result.cards);
        return { ok: result.ok, msg: result.msg };
      } catch (error) {
        return { ok: false, msg: (error as Error).message || "Server error" };
      }
    }

    const result = await runCommand({
      command: raw,
      cards,
      evaluator: evaluateEquation,
    });
    if (result.cards) setCards(result.cards);
    return { ok: result.ok, msg: result.msg };
  };

  const examples = useMemo(()=>[
    "help",
    "make card 1 1x5",
    "change card 1 to \"123\"",
    "change card 3 to card 2 + \" -- pair\"",
    "change card 4 to html(https://text.pollinations.ai/give%20me%2010%20negotiation%20tips%20in%20html%20return%20only%20the%20pure%20html)",
    "change card 5 to md(https://text.pollinations.ai/quick%20negotiation%20tips)",
    "change card 6 to card 2 + https://text.pollinations.ai/BATNA + <img src=\"https://image.pollinations.ai/prompt/hand-drawn%20scale\" />",
    "move card 1 to 3",
    "swap card 2 and 7",
    "shuffle",
  ], []);

  return (
    <div className="page">
      <h1 className="title">Masonry Dynamic Card System</h1>
      <p className="subtitle">Compose content with equations (cards + text + images). Layout remains fixed; overflow scrolls.</p>
      <div className="mode-bar">
        <span>Mode:</span>
        <button
          className={`mode-toggle ${mode}`}
          onClick={()=>setMode((prev)=> (prev === "local" ? "server" : "local"))}
        >
          {mode === "server" ? "Server" : "Local"}
        </button>
        {mode === "server" && (
          <span className={`mode-status ${serverStatus}`}>
            {serverStatus === "connecting" && "Connecting..."}
            {serverStatus === "online" && "Connected"}
            {serverStatus === "error" && "Server unavailable"}
          </span>
        )}
      </div>
      <Console onCommand={onCommand} examples={examples} />
      <div className="grid" ref={gridRef as any}>
        <div className="grid-sizer" />
        <div className="gutter-sizer" />
        {cards.map(c=>(<CardView key={c.id} card={c} />))}
      </div>
      <style>{`
        .page { width: 100%; max-width: none; margin: 0; padding: 24px; box-sizing: border-box; }
        .title { font-size: 22px; font-weight: 700; }
        .subtitle { margin-top: 4px; color: #475569; }
        .mode-bar { display: flex; align-items: center; gap: 12px; margin: 12px 0; }
        .mode-bar span { font-size: 13px; color: #475569; }
        .mode-toggle { padding: 6px 12px; border-radius: 8px; border: 1px solid rgba(15,23,42,.2); background: #f8fafc; font-size: 12px; cursor: pointer; }
        .mode-toggle.server { background: #e0f2fe; border-color: rgba(14,165,233,.4); }
        .mode-status { font-size: 12px; }
        .mode-status.connecting { color: #c2410c; }
        .mode-status.online { color: #047857; }
        .mode-status.error { color: #b91c1c; }
        .console { margin: 16px 0 24px; border: 1px solid rgba(0,0,0,.08); background: #fff; border-radius: 12px; box-shadow: 0 2px 10px rgba(0,0,0,.04); }
        .console-input { display: flex; gap: 8px; padding: 12px; border-bottom: 1px dashed rgba(0,0,0,.08); }
        .console-input input { flex: 1; padding: 10px 12px; border: 1px solid rgba(0,0,0,.15); border-radius: 8px; font-size: 14px; }
        .console-input button { padding: 10px 14px; border-radius: 8px; border: 1px solid rgba(0,0,0,.15); background: #fff; font-weight: 600; }
        .console-examples { display: flex; flex-wrap: wrap; gap: 8px; padding: 10px 12px; }
        .console-examples button { padding: 6px 10px; border-radius: 8px; border: 1px solid rgba(0,0,0,.15); background: #fff; font-size: 12px; }
        .console-log { max-height: 180px; overflow: auto; padding: 8px 12px; border-top: 1px dashed rgba(0,0,0,.08); }
        .log-line { display: flex; gap: 12px; padding: 6px 0; font-size: 13px; }
        .log-line .user { color: #0f172a; font-weight: 600; }
        .log-line .resp.ok { color: #047857; }
        .log-line .resp.err { color: #b91c1c; }
        .grid { margin: 0; width: 100%; }
        .grid-sizer, .grid-item { width: 25%; }
        .gutter-sizer { width: 16px; }
        .grid-item { margin-bottom: 16px; }
        @media (max-width: 900px) { .grid-sizer, .grid-item { width: calc((100% - 2 * 16px) / 3); } }
        @media (max-width: 640px) { .grid-sizer, .grid-item { width: calc((100% - 1 * 16px) / 2); } }
        .grid-item.w1 { width: 25%; }
        .grid-item.w2 { width: calc(2 * 25% + 16px); }
        .grid-item.w3 { width: calc(3 * 25% + 2 * 16px); }
        .grid-item.w4 { width: calc(4 * 25% + 3 * 16px); }
        @media (max-width: 900px) {
          .grid-item.w1 { width: calc((100% - 2 * 16px) / 3); }
          .grid-item.w2 { width: calc(2 * ((100% - 2 * 16px) / 3) + 16px); }
          .grid-item.w3 { width: calc(100% - 0px); }
          .grid-item.w4 { width: calc(100% - 0px); }
        }
        @media (max-width: 640px) {
          .grid-item.w1 { width: calc((100% - 1 * 16px) / 2); }
          .grid-item.w2, .grid-item.w3, .grid-item.w4 { width: 100%; }
        }
        .card { position: relative; background: #fef3c7; border: 1px solid rgba(0,0,0,.4); border-radius: 14px; padding: 12px; box-shadow: 2px 3px 0 rgba(0,0,0,.25); transform: rotate(-0.25deg); height: 100%; display: flex; flex-direction: column; }
        .card-head { display: flex; align-items: baseline; gap: 8px; }
        .card-head h3 { margin: 0; font-size: 15px; font-weight: 800; flex: 1; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
        .badge { font-size: 10px; text-transform: uppercase; background: #111; color: #fff; padding: 2px 6px; border-radius: 4px; }
        .meta { font-size: 11px; color: #334155; }
        .card-body { margin-top: 8px; color: #1f2937; font-size: 13px; }
        .content-shell { height: calc(64px + (var(--rows, 1) - 1) * 96px); overflow: auto; background: rgba(255,255,255,.7); border: 2px dashed rgba(0,0,0,.4); border-radius: 8px; padding: 8px; }
        .sketch { height: 100%; border-radius: 6px; background: repeating-linear-gradient(135deg, rgba(0,0,0,.08), rgba(0,0,0,.08) 6px, transparent 6px, transparent 12px); }
        .html-host { min-height: 100%; }
        .html-iframe { width: 100%; height: 100%; border: 0; background: #fff; border-radius: 6px; }
      `}</style>
    </div>
  );
}
