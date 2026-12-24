import { useEffect, useRef, useState } from 'react';
import type { Hud } from '../game/engine.ts';
import { Bi, HINTS, PHASES } from './copy.tsx';
import { DropIcon, EyeIcon, PauseIcon, SoundIcon } from './icons.tsx';

interface Props {
  connect(apply: ((h: Hud) => void) | null): void;
  onHeight(px: number): void;
  goal: number;
  best: number;
  muted: boolean;
  onPause(): void;
  onMute(): void;
}

/** The bar above the room. Numbers and meters are written straight to the page every frame. */
export function HudBar({ connect, onHeight, goal, best, muted, onPause, onMute }: Props) {
  const root = useRef<HTMLDivElement>(null);
  const wake = useRef<HTMLDivElement>(null);
  const belly = useRef<HTMLDivElement>(null);
  const score = useRef<HTMLSpanElement>(null);
  const clock = useRef<HTMLSpanElement>(null);
  const mult = useRef<HTMLSpanElement>(null);
  const [phase, setPhase] = useState<Hud['phase']>('asleep');
  const [hint, setHint] = useState<Hud['hint']>('move');

  useEffect(() => {
    const set = (el: HTMLElement | null, v: string) => {
      if (el && el.textContent !== v) el.textContent = v;
    };
    const meter = (el: HTMLElement | null, v: number) => {
      if (!el) return;
      el.style.setProperty('--v', String(v / 100));
      const n = String(Math.round(v));
      if (el.getAttribute('aria-valuenow') !== n) el.setAttribute('aria-valuenow', n);
    };
    connect((h) => {
      meter(wake.current, h.wake);
      meter(belly.current, h.belly);
      set(score.current, h.score.toLocaleString('en-US'));
      set(clock.current, h.clock);
      set(mult.current, `×${h.mult}`);
      mult.current?.style.setProperty('--v', String(h.cool));
      setPhase(h.phase);
      setHint(h.hint);
    });
    return () => connect(null);
  }, [connect]);

  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const ro = new ResizeObserver(() => onHeight(el.offsetHeight));
    ro.observe(el);
    onHeight(el.offsetHeight);
    return () => ro.disconnect();
  }, [onHeight]);

  return (
    <div className="hud" ref={root}>
      <button type="button" className="icon-btn hud-pause" onClick={onPause} aria-label="Pause 暂停">
        <PauseIcon />
      </button>
      <div className={`gauge gauge-wake is-${phase}`}>
        <EyeIcon phase={phase} />
        <div className="gauge-body">
          <p className="gauge-label" aria-live="polite">
            <Bi {...PHASES[phase]} />
          </p>
          <div className="track" ref={wake} role="meter" aria-label="Wake meter 惊醒" aria-valuemin={0} aria-valuemax={100} aria-valuenow={0}>
            <i />
          </div>
        </div>
      </div>
      <div className="gauge gauge-belly">
        <DropIcon />
        <div className="gauge-body">
          <p className="gauge-label">
            <Bi zh="肚子" en="Belly" />
          </p>
          <div className="track" ref={belly} role="meter" aria-label={`Belly 肚子, leave from ${goal}`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={0}>
            <i />
            <b style={{ insetInlineStart: `${goal}%` }} />
          </div>
        </div>
      </div>
      <div className="hud-score">
        <p>
          <span ref={score} className="num num-big">0</span> <span ref={mult} className="num mult" title="Blood sweetness">×1</span>
        </p>
        <p className="hud-best">
          <Bi zh="最高" en="Best" /> <span className="num">{best.toLocaleString('en-US')}</span>
        </p>
      </div>
      <p className="hud-clock">
        <span ref={clock} className="num num-big">3:00</span>
        <span className="hud-best">
          <Bi zh="天亮" en="Dawn" /> <span className="num">6:00</span>
        </span>
      </p>
      <p className="hint" role="status">
        <Bi {...HINTS[hint]} />
      </p>
      <button type="button" className="icon-btn hud-mute" onClick={onMute} aria-pressed={muted} aria-label="Mute 静音">
        <SoundIcon muted={muted} />
      </button>
    </div>
  );
}
