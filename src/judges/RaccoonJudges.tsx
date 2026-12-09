import React from 'react';
import {AbsoluteFill, Freeze, OffthreadVideo, spring, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import TLJ from './timeline.json';

// "The raccoons have reviewed your Christmas lights": one AI clip (labelled), a TV-style
// judging overlay drawn in code (AI video can't draw text), scores synced to each raccoon's move.

const J = {ink: '#1d1b2e', paper: '#fbf6ec', gold: '#ffc94a', red: '#e0453a', green: '#3fae5a', live: '#e0453a'};
const F = '"Inter Variable", Inter, system-ui, sans-serif';
const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const smooth = (x: number) => {
  const k = clamp01(x);
  return k * k * (3 - 2 * k);
};
const stroke = (w: number): React.CSSProperties => ({WebkitTextStroke: `${w}px ${J.ink}`, paintOrder: 'stroke fill'});

export const RaccoonJudges: React.FC = () => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const t = frame / fps;
  const pop = (t0: number) => spring({frame: frame - Math.round(t0 * fps), fps, config: {damping: 11, stiffness: 160, mass: 0.7}});
  const clipLast = Math.round(TLJ.clipEnd * fps) - 1;
  const video = <OffthreadVideo src={staticFile('judges/clip-v1.mp4')} muted style={{width: '100%', height: '100%', objectFit: 'cover'}} />;
  const hookK = 1 - smooth((t - TLJ.hookEnd) / 0.3);
  const bugK = smooth((t - TLJ.hookEnd - 0.1) / 0.3);
  const finK = pop(TLJ.final);
  return (
    <AbsoluteFill style={{backgroundColor: J.ink, fontFamily: F}}>
      {frame <= clipLast ? video : <Freeze frame={clipLast}>{video}</Freeze>}
      <AbsoluteFill style={{background: 'linear-gradient(180deg, rgba(10,8,20,0.55) 0%, rgba(10,8,20,0) 28%)'}} />
      <div style={{position: 'absolute', right: 44, top: 70, padding: '10px 18px', borderRadius: 10, background: 'rgba(29,27,46,0.78)', color: '#fff', font: `800 28px ${F}`, letterSpacing: '0.06em'}}>AI-GENERATED</div>
      <div style={{position: 'absolute', left: 40, right: 40, top: 200, textAlign: 'center', opacity: hookK, transform: `scale(${0.85 + 0.15 * pop(0)})`, font: `900 84px/1.04 ${F}`, color: '#fff', letterSpacing: '-0.01em', textShadow: '0 8px 0 rgba(29,27,46,0.5)', ...stroke(18)}}>
        THE RACCOONS<br />HAVE REVIEWED YOUR<br /><span style={{color: J.gold}}>CHRISTMAS LIGHTS</span>
      </div>
      <div style={{position: 'absolute', left: 44, top: 70, opacity: bugK * (1 - finK * 0), display: 'flex', alignItems: 'center', gap: 14, padding: '12px 22px', borderRadius: 12, background: J.paper, border: `5px solid ${J.ink}`, boxShadow: `6px 6px 0 ${J.ink}`, font: `900 34px ${F}`, color: J.ink}}>
        <span style={{width: 20, height: 20, borderRadius: 10, background: J.live, opacity: 0.55 + 0.45 * Math.round((Math.sin(t * 6) + 1) / 2)}} />
        HOLIDAY LIGHTS JUDGING
      </div>
      {TLJ.scores.map((s, i) => {
        const k = pop(s.t);
        const col = s.value === '4.0' ? J.red : s.value === '9.0' ? J.green : J.ink;
        return (
          <div key={i} style={{position: 'absolute', left: s.x - 115, top: 1290, width: 230, opacity: clamp01(k * 3), transform: `translateY(${(1 - k) * 60}px) scale(${0.6 + 0.4 * k}) rotate(${[-4, 2, 5][i]}deg)`, textAlign: 'center', background: J.paper, border: `7px solid ${J.ink}`, borderRadius: 16, boxShadow: `8px 8px 0 ${J.ink}`, padding: '14px 0 12px'}}>
            <div style={{font: `900 112px/1 ${F}`, color: col, letterSpacing: '-0.03em'}}>{s.value}</div>
            <div style={{font: `800 28px/1 ${F}`, color: '#6a5a48', marginTop: 8, letterSpacing: '0.08em'}}>{s.judge}</div>
          </div>
        );
      })}
      <div style={{position: 'absolute', left: 0, right: 0, top: 230, display: 'flex', justifyContent: 'center', opacity: clamp01(finK * 3)}}>
        <div style={{transform: `scale(${0.6 + 0.4 * finK})`, textAlign: 'center', background: J.ink, borderRadius: 22, padding: '22px 46px', border: `6px solid ${J.gold}`}}>
          <div style={{font: `900 40px/1 ${F}`, color: J.gold, letterSpacing: '0.12em'}}>FINAL SCORE</div>
          <div style={{font: `900 150px/1 ${F}`, color: '#fff', marginTop: 6}}>{TLJ.average}</div>
        </div>
      </div>
    </AbsoluteFill>
  );
};
