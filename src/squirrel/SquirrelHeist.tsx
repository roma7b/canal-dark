import React from 'react';
import {AbsoluteFill, Freeze, OffthreadVideo, spring, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import TLS from './timeline.json';

// "Day 47. He brought gear." One AI clip (labelled) of an impossible squirrel, a mission
// checklist and the sign-off drawn in code.

const P = {ink: '#1d1b2e', paper: '#fbf6ec', gold: '#ffc94a', red: '#d64545', green: '#3fae5a'};
const F = '"Inter Variable", Inter, system-ui, sans-serif';
const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const smooth = (x: number) => {
  const k = clamp01(x);
  return k * k * (3 - 2 * k);
};
const stroke = (w: number): React.CSSProperties => ({WebkitTextStroke: `${w}px ${P.ink}`, paintOrder: 'stroke fill'});

export const SquirrelHeist: React.FC = () => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const t = frame / fps;
  const pop = (t0: number) => spring({frame: frame - Math.round(t0 * fps), fps, config: {damping: 11, stiffness: 160, mass: 0.7}});
  const clipLast = Math.round(TLS.clipEnd * fps) - 1;
  const video = <OffthreadVideo src={staticFile('squirrel/clip-v1.mp4')} muted style={{width: '100%', height: '100%', objectFit: 'cover'}} />;
  const hookK = 1 - smooth((t - TLS.hookEnd) / 0.3);
  const cardK = pop(TLS.hookEnd + 0.1);
  const finK = pop(TLS.final);
  return (
    <AbsoluteFill style={{backgroundColor: P.ink, fontFamily: F}}>
      {frame <= clipLast ? video : <Freeze frame={clipLast}>{video}</Freeze>}
      <AbsoluteFill style={{background: 'linear-gradient(180deg, rgba(10,8,20,0.45) 0%, rgba(10,8,20,0) 24%)'}} />
      <div style={{position: 'absolute', right: 44, top: 70, padding: '10px 18px', borderRadius: 10, background: 'rgba(29,27,46,0.78)', color: '#fff', font: `800 28px ${F}`, letterSpacing: '0.06em'}}>AI-GENERATED</div>
      <div style={{position: 'absolute', left: 40, right: 40, top: 220, textAlign: 'center', opacity: hookK, transform: `scale(${0.85 + 0.15 * pop(0)})`, color: '#fff', textShadow: '0 8px 0 rgba(29,27,46,0.5)', ...stroke(20)}}>
        <div style={{font: `900 150px/1 ${F}`, color: P.gold}}>DAY 47.</div>
        <div style={{font: `900 100px/1.05 ${F}`, marginTop: 10}}>HE BROUGHT GEAR.</div>
      </div>
      <div style={{position: 'absolute', left: 44, top: 150, opacity: clamp01(cardK * 2) * (1 - finK * 0.0), transform: `scale(${0.7 + 0.3 * cardK}) rotate(-2deg)`, transformOrigin: '0 0', background: P.paper, border: `7px solid ${P.ink}`, borderRadius: 16, boxShadow: `8px 8px 0 ${P.ink}`, padding: '18px 26px'}}>
        <div style={{font: `900 34px/1 ${F}`, color: P.red, letterSpacing: '0.1em', marginBottom: 14}}>DAY 47 · CHECKLIST</div>
        {TLS.checks.map((c) => {
          const k = pop(c.t);
          const on = t >= c.t;
          return (
            <div key={c.label} style={{display: 'flex', alignItems: 'center', gap: 18, marginTop: 10}}>
              <div style={{width: 46, height: 46, border: `6px solid ${P.ink}`, borderRadius: 8, background: on ? P.green : '#fff', position: 'relative'}}>
                {on && <div style={{position: 'absolute', left: 11, top: -2, width: 14, height: 28, borderRight: `7px solid #fff`, borderBottom: `7px solid #fff`, transform: `rotate(40deg) scale(${k})`}} />}
              </div>
              <div style={{font: `900 46px/1 ${F}`, color: P.ink, textDecoration: 'none'}}>{c.label}</div>
            </div>
          );
        })}
      </div>
      <div style={{position: 'absolute', left: 30, right: 30, top: 1240, textAlign: 'center', opacity: clamp01(finK * 3), transform: `scale(${0.6 + 0.4 * finK})`, font: `900 90px/1.05 ${F}`, color: '#fff', textShadow: '0 8px 0 rgba(29,27,46,0.5)', ...stroke(18)}}>
        SEE YOU TOMORROW,<br /><span style={{color: P.gold}}>KEVIN.</span>
      </div>
    </AbsoluteFill>
  );
};
