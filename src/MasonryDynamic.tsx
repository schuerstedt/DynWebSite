import React, { useEffect, useMemo, useRef, useState } from "react";
import Masonry from "masonry-layout";

/**
 * Masonry Dynamic Card System -- v5 (HTML & Markdown-aware equations)
 */

export const clamp = (n: number, min: number, max: number) => Math.max(min, Math.min(max, n));
export const MAX_W = 4;
export const MAX_H = 24;

export function parseSize(str: string) {
  const m = String(str).trim().toLowerCase().match(/^(\d+)x(\d+)$/);
  if (!m) return null;
  return { w: parseInt(m[1], 10), h: parseInt(m[2], 10) };
}
export const prettySize = (w: number, h: number) => `${w}x${h}`;
export const escapeHTML = (s: string) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#039;");

export function isPollinationsText(url: string) {
  try { const u = new URL(url); return u.hostname.endsWith("text.pollinations.ai"); } catch { return false; }
}
function isWrappedFnToken(token: string, name: string) {
  const m = token.match(new RegExp(`^${name}\\((.*)\\)$`, 'i'));
  return m ? m[1].trim() : null;
}
export function markdownToHtml(src: string) {
  const esc = (s: string) => escapeHTML(s);
  const lines = String(src).replace(/\r\n?/g,'\n').split('\n');
  const out: string[] = [];
  let inList = false as boolean, listType: "ul"|"ol"|null = null;
  const flushList = () => { if (inList) { out.push(`</${listType}>`); inList=false; listType=null; } };
  const flushP = (buf: string[]) => { if (buf.length) { out.push(`<p>${buf.join(' ')}</p>`); buf.length = 0; } };
  let pbuf: string[] = [];
  let fenceLang: string | null = null;
  let fenceBuf: string[] = [];

  const flushFence = () => {
    if (fenceLang === null) return;
    const raw = fenceBuf.join('\n');
    const langLower = fenceLang.toLowerCase();
    if (langLower === "html" || langLower === "htm") {
      out.push(raw);
    } else {
      const code = esc(raw);
      const langClass = fenceLang ? ` class="lang-${fenceLang}"` : "";
      out.push(`<pre><code${langClass}>${code}</code></pre>`);
    }
    fenceLang = null;
    fenceBuf = [];
  };

  for (const rawLine of lines) {
    const fenceMatch = rawLine.match(/^```(\w+)?\s*$/);
    if (fenceMatch) {
      if (fenceLang === null) {
        flushP(pbuf);
        flushList();
        fenceLang = fenceMatch[1] ?? "";
        fenceBuf = [];
      } else {
        flushFence();
      }
      continue;
    }
    if (fenceLang !== null) {
      fenceBuf.push(rawLine);
      continue;
    }

    const line = rawLine.trim();
    if (!line) {
      flushP(pbuf);
      flushList();
      continue;
    }

    const hm = line.match(/^(#{1,3})\s+(.*)$/);
    if (hm) {
      flushP(pbuf);
      flushList();
      const level = hm[1].length;
      out.push(`<h${level}>${esc(hm[2])}</h${level}>`);
      continue;
    }
    let lm: RegExpMatchArray | null = line.match(/^[-*]\s+(.*)$/);
    let ordered=false;
    if (!lm) {
      lm = line.match(/^(\d+)\.\s+(.*)$/);
      ordered=!!lm;
    }
    if (lm) {
      flushP(pbuf);
      if (!inList) {
        listType = ordered ? 'ol' : 'ul';
        out.push(`<${listType}>`);
        inList=true;
      }
      const itemContent = esc(ordered ? lm[2] : lm[1]);
      out.push(`<li>${itemContent}</li>`);
      continue;
    }
    let s = esc(line).replace(/\*\*(.+?)\*\*/g,'<strong>$1</strong>').replace(/\*(.+?)\*/g,'<em>$1</em>').replace(/`([^`]+)`/g,'<code>$1</code>');
    pbuf.push(s);
  }
  flushFence();
  flushP(pbuf);
  flushList();
  return out.join('');
}
export const isImageTagLiteral = (s: string) => /^<img\b[\s\S]*?>$/i.test(s.trim());

export function tokenizeEquation(expr: string) {
  const out: string[] = [];
  let buf = "";
  let inQuotes = false;
  let parenDepth = 0;
  let escapeNext = false;
  for (const ch of expr) {
    if (escapeNext) {
      buf += ch;
      escapeNext = false;
      continue;
    }
    if (ch === "\\" && inQuotes) {
      escapeNext = true;
      buf += ch;
      continue;
    }
    if (ch === '"' ) {
      inQuotes = !inQuotes;
      buf += ch;
      continue;
    }
    if (!inQuotes) {
      if (ch === '(') parenDepth += 1;
      else if (ch === ')' && parenDepth > 0) parenDepth -= 1;
      if (ch === '+' && parenDepth === 0) {
        const token = buf.trim();
        if (token) out.push(token);
        buf = "";
        continue;
      }
    }
    buf += ch;
  }
  const last = buf.trim();
  if (last) out.push(last);
  return out;
}

function snapshotCardHTML(card: Card) {
  const title = escapeHTML(card.title);
  if (card.mode === "sketch") return `<div><strong>${title}</strong><div style="margin-top:6px;height:64px;border:2px dashed #999;border-radius:8px"></div></div>`;
  if (card.mode === "html") return card.html || "";
  if (card.mode === "iframe") { const safe = card.src ? escapeHTML(card.src) : ""; return `<div><strong>${title}</strong><div style="margin-top:6px">[iframe: ${safe}]</div></div>`; }
  return `<div><strong>${title}</strong></div>`;
}

function unwrapHtmlFence(content: string) {
  const match = content.match(/```html\s*[\r\n]+([\s\S]*?)```/i);
  if (match) return match[1].trim();
  return content;
}

export async function evaluateEquation(expr: string, cards: Card[]) {
  const trimmed = expr.trim();
  const mQuoted = trimmed.match(/^"([\s\S]*)"$/);
  if (mQuoted) return `<div>${escapeHTML(mQuoted[1])}</div>`;
  const parts = tokenizeEquation(trimmed);
  let html = "";
  for (const part of parts) {
    const htmlUrl = isWrappedFnToken(part, 'html');
    if (htmlUrl) { try { const res = await fetch(htmlUrl); const txt = await res.text(); html += unwrapHtmlFence(txt); } catch { html += `<em>(failed to fetch HTML)</em>`; } continue; }
    const mdUrl = isWrappedFnToken(part, 'md') || isWrappedFnToken(part, 'markdown');
    if (mdUrl) { try { const res = await fetch(mdUrl); const txt = await res.text(); html += markdownToHtml(txt); } catch { html += `<em>(failed to fetch Markdown)</em>`; } continue; }
    const mCard = part.match(/^card\s+(\d+)$/i);
    if (mCard) { const id = parseInt(mCard[1],10); const c = cards.find(x=>x.id===id); html += c ? snapshotCardHTML(c) : `<em>(missing card ${id})</em>`; continue; }
    if (/^https?:\/\//i.test(part) && isPollinationsText(part)) { try { const res = await fetch(part); const txt = await res.text(); const looksHtml = /^[\s\n]*</.test(txt); html += looksHtml ? txt : markdownToHtml(txt); } catch { html += `<em>(failed to fetch text)</em>`; } continue; }
    if (isImageTagLiteral(part)) { html += part; continue; }
    html += `<span>${escapeHTML(part)}</span>`;
  }
  return html || "<em>(empty)</em>";
}

export type CardMode = "sketch" | "html" | "iframe" | "equation";
export interface Card { id: number; title: string; w: number; h: number; mode: CardMode; html?: string; src?: string; }

export const PRESET_CARDS: Card[] = [
  { id: 1, title: "Negotiation Map", w: 2, h: 2, mode: "sketch" },
  { id: 2, title: "BATNA & ZOPA", w: 1, h: 2, mode: "sketch" },
  { id: 3, title: "Anchoring", w: 1, h: 1, mode: "sketch" },
  { id: 4, title: "Framing", w: 1, h: 1, mode: "sketch" },
  { id: 5, title: "Active Listening", w: 1, h: 1, mode: "sketch" },
  { id: 6, title: "Mirroring & Labeling", w: 1, h: 1, mode: "sketch" },
  { id: 7, title: "Questions", w: 1, h: 1, mode: "sketch" },
  { id: 8, title: "Concessions", w: 1, h: 1, mode: "sketch" },
  { id: 9, title: "Packages", w: 1, h: 1, mode: "sketch" },
  { id: 10, title: "Standards", w: 1, h: 1, mode: "sketch" },
  { id: 11, title: "Closing", w: 1, h: 1, mode: "sketch" },
  { id: 12, title: "Ethics", w: 1, h: 1, mode: "sketch" },
];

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
  const [cards,setCards] = useState<Card[]>(PRESET_CARDS);
  const gridRef = useRef<HTMLDivElement|null>(null);
  const msnryRef = useRef<any>(null);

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

  const onCommand = async (raw:string) => {
    const text = String(raw).trim();
    const lower = text.toLowerCase().replace(/\s+/g," ");
    if(!lower) return {ok:false,msg:"Empty command"};
    if(lower==="help") return { ok:true, msg: "make|move|swap|shuffle|content|change. Examples: change card 1 to \"Hello\" - change card 1 to html(https://example.com/in%20html) - change card 1 to md(https://example.com/markdown) - change card 1 to card 2 + <img ...> - change card 1 to https://text.pollinations.ai/..." };
    if(lower==="shuffle"){ setCards(arr=>{ const cp=[...arr]; for(let i=cp.length-1;i>0;i--){ const j=Math.floor(Math.random()*(i+1)); [cp[i],cp[j]]=[cp[j],cp[i]]; } return cp;}); return {ok:true,msg:"Shuffled"}; }
    let m = text.match(/^change\s+card\s+(\d+)\s+to\s+([\s\S]+)$/i);
    if(m){
      const id=parseInt(m[1],10);
      if(!cards.some(c=>c.id===id)) return {ok:false,msg:`Card ${id} not found`};
      const expr=m[2];
      try{
        const html = await evaluateEquation(expr, cards);
        setCards(arr=>arr.map(c=>c.id===id?{...c,mode:"equation",html,src:undefined}:c));
        return {ok:true,msg:`Card ${id} content updated`};
      } catch {
        return {ok:false,msg:"Failed to evaluate equation"};
      }
    }
    m = text.match(/^content\s+card\s+(\d+)\s+html\s+([\s\S]+)$/i);
    if(m){
      const id=parseInt(m[1],10);
      if(!cards.some(c=>c.id===id)) return {ok:false,msg:`Card ${id} not found`};
      const html=m[2];
      setCards(arr=>arr.map(c=>c.id===id?{...c,mode:"html",html,src:undefined}:c));
      return {ok:true,msg:`HTML set on card ${id}`};
    }
    m = text.match(/^content\s+card\s+(\d+)\s+iframe\s+(\S+)$/i);
    if(m){
      const id=parseInt(m[1],10);
      if(!cards.some(c=>c.id===id)) return {ok:false,msg:`Card ${id} not found`};
      const url=m[2];
      setCards(arr=>arr.map(c=>c.id===id?{...c,mode:"iframe",src:url,html:undefined}:c));
      return {ok:true,msg:`iFrame set on card ${id}`};
    }
    m = lower.match(/^content card (\d+) clear$/);
    if(m){
      const id=parseInt(m[1],10);
      if(!cards.some(c=>c.id===id)) return {ok:false,msg:`Card ${id} not found`};
      setCards(arr=>arr.map(c=>c.id===id?{...c,mode:"sketch",html:undefined,src:undefined}:c));
      return {ok:true,msg:`Cleared content on card ${id}`};
    }
    m = lower.match(/^make card (\d+) (\d+x\d+)$/);
    if(m){
      const id=parseInt(m[1],10);
      if(!cards.some(c=>c.id===id)) return {ok:false,msg:`Card ${id} not found`};
      const sz=parseSize(m[2]);
      if(!sz) return {ok:false,msg:"Invalid size syntax"};
      const W=clamp(sz.w,1,MAX_W), H=clamp(sz.h,1,MAX_H);
      setCards(arr=>arr.map(c=>c.id===id?{...c,w:W,h:H}:c));
      return {ok:true,msg:`Card ${id} -> ${W}x${H}`};
    }
    m = lower.match(/^move card (\d+) to (\d+)$/);
    if(m){
      const id=parseInt(m[1],10);
      if(!cards.some(c=>c.id===id)) return {ok:false,msg:`Card ${id} not found`};
      const pos=Math.max(1, Math.min(cards.length, parseInt(m[2],10)))-1;
      setCards(arr=>{
        const idx=arr.findIndex(c=>c.id===id);
        if(idx===-1) return arr;
        const cp=[...arr];
        const [it]=cp.splice(idx,1);
        cp.splice(pos,0,it);
        return cp;
      });
      return {ok:true,msg:`Moved card ${id} to ${pos+1}`};
    }
    m = lower.match(/^swap card (\d+) and (\d+)$/);
    if(m){
      const a=parseInt(m[1],10), b=parseInt(m[2],10);
      if(a===b) return {ok:false,msg:"Provide two different card ids"};
      const hasA = cards.some(c=>c.id===a);
      const hasB = cards.some(c=>c.id===b);
      if(!hasA || !hasB) return {ok:false,msg:`Missing card ${!hasA ? a : b}`};
      setCards(arr=>{
        const ia=arr.findIndex(c=>c.id===a), ib=arr.findIndex(c=>c.id===b);
        if(ia===-1||ib===-1) return arr;
        const cp=[...arr];
        [cp[ia],cp[ib]]=[cp[ib],cp[ia]];
        return cp;
      });
      return {ok:true,msg:`Swapped ${a} <-> ${b}`};
    }
    return {ok:false,msg:"Unknown command. Type 'help' for syntax."};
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
      <Console onCommand={onCommand} examples={examples} />
      <div className="grid" ref={gridRef as any}>
        <div className="grid-sizer" />
        <div className="gutter-sizer" />
        {cards.map(c=>(<CardView key={c.id} card={c} />))}
      </div>
      <style>{`
        .page { max-width: 1100px; margin: 0 auto; padding: 24px; }
        .title { font-size: 22px; font-weight: 700; }
        .subtitle { margin-top: 4px; color: #475569; }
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
        .grid { margin: 0 auto; }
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
