import React from 'react';
import {AbsoluteFill, Easing, Img, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import TLH from './timeline.json';

// "1985. Your house had at least 5 of these." One AI illustration (labelled), a camera that
// visits five objects, labels and a counter drawn in code (AI images can't be trusted with text).

const P = {ink: '#1d1b2e', paper: '#fbf3df', gold: '#ffc94a', green: '#7dff8a'};
const F = '"Inter Variable", Inter, system-ui, sans-serif';
const W = 1080, H = 1920;
const S = W / TLH.image.w; // image scale to fill the width
const ZOOM = 2.35;
const FOCUS = {x: 540, y: 1080}; // where the visited object sits on screen
const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const ease = Easing.inOut(Easing.cubic);
const stroke = (w: number): React.CSSProperties => ({WebkitTextStroke: `${w}px ${P.ink}`, paintOrder: 'stroke fill'});

type Cam = {z: number; cx: number; cy: number};
const FULL: Cam = {z: 1, cx: W / 2, cy: (TLH.image.h * S) / 2};

/** camera: full view, then each item in turn (0.55 s move, hold), back to full for the count */
const camAt = (t: number): Cam => {
  const keys: [number, Cam][] = [[0, FULL], [TLH.hookEnd, FULL]];
  for (const it of TLH.items) {
    const c = {z: ZOOM, cx: it.x * S, cy: it.y * S};
    keys.push([it.t + 0.55, c], [it.t + 2.5 - 0.0, c]);
  }
  keys.push([TLH.count, FULL], [TLH.duration, FULL]);
  for (let i = 0; i < keys.length - 1; i++) {
    const [ta, a] = keys[i], [tb, b] = keys[i + 1];
    if (t <= tb) {
      const k = ease(clamp01((t - ta) / (tb - ta)));
      // move in log-zoom space so the zoom feels even
      const z = Math.exp(Math.log(a.z) + (Math.log(b.z) - Math.log(a.z)) * k);
      return {z, cx: a.cx + (b.cx - a.cx) * k, cy: a.cy + (b.cy - a.cy) * k};
    }
  }
  return FULL;
};

export const House1985: React.FC = () => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const t = frame / fps;
  const pop = (t0: number) => spring({frame: frame - Math.round(t0 * fps), fps, config: {damping: 12, stiffness: 170, mass: 0.7}});
  const c = camAt(t);
  // full view: centre the image; zoomed: put the item at FOCUS
  const zk = clamp01((c.z - 1) / (ZOOM - 1));
  const fx = W / 2 + (FOCUS.x - W / 2) * zk, fy = H / 2 + (FOCUS.y - H / 2) * zk;
  const drift = 1 + 0.015 * Math.sin(t * 0.4);
  const z = c.z * drift;
  // keep the picture covering the frame (no empty edges when the object is near a side)
  const iw = TLH.image.w * S * z, ih = TLH.image.h * S * z;
  const tx = Math.min(0, Math.max(W - iw, fx - c.cx * z)), ty = Math.min(0, Math.max(H - ih, fy - c.cy * z));
  const toScreen = (x: number, y: number) => ({x: tx + x * S * z, y: ty + y * S * z});
  const cur = TLH.items.findIndex((it, i) => t >= it.t + 0.4 && t < (TLH.items[i + 1]?.t ?? TLH.count) + 0.1);
  const hookK = 1 - clamp01((t - TLH.hookEnd + 0.15) / 0.25);
  const askK = pop(TLH.ask);
  const counted = TLH.items.filter((_, i) => t >= TLH.count + 0.35 + i * 0.42).length;
  const vcr = toScreen(TLH.vcrClock.x, TLH.vcrClock.y);
  const blinkOn = Math.floor(t * 2) % 2 === 0;
  return (
    <AbsoluteFill style={{backgroundColor: '#2a2230', fontFamily: F, overflow: 'hidden'}}>
      <Img src={staticFile('house1985/house-v1.png')} style={{position: 'absolute', left: 0, top: 0, width: TLH.image.w * S, height: TLH.image.h * S, transformOrigin: '0 0', transform: `translate(${tx}px, ${ty}px) scale(${z})`}} />
      {/* the VCR clock nobody set */}
      <div style={{position: 'absolute', left: vcr.x, top: vcr.y, transform: `translate(-50%, -50%) scale(${z / 2.35})`, font: `800 15px ${F}`, color: P.green, opacity: blinkOn ? 1 : 0.15, textShadow: `0 0 8px ${P.green}`, letterSpacing: '0.04em'}}>12:00</div>
      <AbsoluteFill style={{background: 'linear-gradient(180deg, rgba(20,14,30,0.55) 0%, rgba(20,14,30,0) 26%)'}} />
      <div style={{position: 'absolute', right: 40, top: 70, padding: '10px 18px', borderRadius: 10, background: 'rgba(29,27,46,0.78)', color: '#fff', font: `800 28px ${F}`, letterSpacing: '0.06em'}}>AI ILLUSTRATION</div>
      <div style={{position: 'absolute', left: 40, right: 40, top: 190, textAlign: 'center', opacity: hookK, font: `900 86px/1.04 ${F}`, color: '#fff', textShadow: '0 8px 0 rgba(29,27,46,0.5)', ...stroke(18)}}>
        <span style={{color: P.gold}}>1985.</span><br />YOUR HOUSE HAD<br />AT LEAST 5 OF THESE.
      </div>
      {TLH.items.map((it, i) => {
        if (i !== cur) return null;
        const k = pop(it.t + 0.45);
        const out = 1 - clamp01((t - ((TLH.items[i + 1]?.t ?? TLH.count) - 0.05)) / 0.15);
        const ring = toScreen(it.x, it.y);
        return (
          <React.Fragment key={it.id}>
            <div style={{position: 'absolute', left: ring.x - 120, top: ring.y - 120, width: 240, height: 240, borderRadius: 120, border: `10px solid ${P.gold}`, boxShadow: `0 0 0 6px ${P.ink}`, opacity: out * clamp01(k * 2), transform: `scale(${0.6 + 0.4 * k})`}} />
            <div style={{position: 'absolute', left: 0, right: 0, top: 300, display: 'flex', justifyContent: 'center', opacity: out}}>
              <div style={{transform: `scale(${0.7 + 0.3 * k}) rotate(-2deg)`, background: P.paper, border: `8px solid ${P.ink}`, borderRadius: 18, boxShadow: `10px 10px 0 ${P.ink}`, padding: '22px 36px', textAlign: 'center', font: `900 70px/1.05 ${F}`, color: P.ink}}>
                <div style={{font: `900 36px/1 ${F}`, color: '#b2391f', marginBottom: 10, letterSpacing: '0.1em'}}>#{i + 1}</div>
                <span dangerouslySetInnerHTML={{__html: it.label}} />
              </div>
            </div>
          </React.Fragment>
        );
      })}
      {t >= TLH.count &&
        TLH.items.map((it, i) => {
          const k = pop(TLH.count + 0.35 + i * 0.42);
          const p = toScreen(it.x, it.y);
          return (
            <div key={it.id} style={{position: 'absolute', left: p.x - 46, top: p.y - 46, width: 92, height: 92, borderRadius: 46, background: P.gold, border: `7px solid ${P.ink}`, opacity: clamp01(k * 2), transform: `scale(${k})`, display: 'flex', alignItems: 'center', justifyContent: 'center', font: `900 52px/1 ${F}`, color: P.ink}}>{i + 1}</div>
          );
        })}
      {t >= TLH.count && (
        <div style={{position: 'absolute', left: 0, right: 0, top: 200, textAlign: 'center', font: `900 92px/1.05 ${F}`, color: '#fff', ...stroke(18)}}>
          {t < TLH.ask ? <span><span style={{color: P.gold}}>{counted}</span> / 5</span> : <span style={{display: 'inline-block', transform: `scale(${0.7 + 0.3 * askK})`}}>HOW MANY<br />DID <span style={{color: P.gold}}>YOU</span> HAVE?</span>}
        </div>
      )}
    </AbsoluteFill>
  );
};
