import { useCallback, useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { Engine } from '../game/engine.ts';
import type { Hud } from '../game/engine.ts';
import { loadIndex, loadLevel } from '../game/levels.ts';
import type { Level, LevelEntry, Line, Result } from '../game/types.ts';
import { Bi, ENDINGS } from './copy.tsx';
import { HudBar } from './HudBar.tsx';
import { LevelIcon, SoundIcon } from './icons.tsx';
import { load, save } from './store.ts';
import type { Saved } from './store.ts';

type Screen = 'title' | 'play' | 'paused' | 'over';
interface Ending {
  result: Result;
  side: 'left' | 'right';
  record: boolean;
}

const LIST_FAILED: Line = { zh: '关卡列表没有加载出来，请检查网络后重试。', en: 'Unable to load the level list. Check your connection and try again.' };
const NONE_LEFT: Line = { zh: '没有可以玩的关卡，请重试。', en: 'No level could be opened. Try again.' };

export function App() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const engine = useRef<Engine | null>(null);
  const hud = useRef<((h: Hud) => void) | null>(null);
  const scene = useRef<HTMLDivElement>(null);
  const busy = useRef(false);

  const [screen, setScreen] = useState<Screen>('title');
  const [levels, setLevels] = useState<LevelEntry[] | null>(null);
  const [skipped, setSkipped] = useState<string[]>([]);
  const [problem, setProblem] = useState<Line | null>(null);
  const [notice, setNotice] = useState<Line | null>(null);
  const [level, setLevel] = useState<Level | null>(null);
  const [round, setRound] = useState(0);
  const [ending, setEnding] = useState<Ending | null>(null);
  const [saved, setSaved] = useState<Saved>(load);

  const now = useRef({ screen, level, saved, levels });
  now.current = { screen, level, saved, levels };

  const keep = useCallback((next: Saved) => {
    now.current.saved = next;
    setSaved(next);
    save(next);
  }, []);

  // ---- engine ----
  useEffect(() => {
    if (!canvas.current) return;
    const e = new Engine(canvas.current, {
      hud: (h) => hud.current?.(h),
      end: (result, side) => {
        const { level: l, saved: s } = now.current;
        if (!l) return;
        const record = result.won && result.score > (s.best[l.id] ?? 0);
        if (result.won)
          keep({
            ...s,
            best: record ? { ...s.best, [l.id]: result.score } : s.best,
            won: s.won.includes(l.id) ? s.won : [...s.won, l.id],
          });
        setEnding({ result, side, record });
        setScreen('over');
      },
    });
    e.sound.setMuted(now.current.saved.muted);
    engine.current = e;
    return () => {
      e.destroy();
      engine.current = null;
    };
  }, [keep]);

  // the title scene aims at the free part of the first screen
  useEffect(() => {
    const el = scene.current;
    if (!el || screen !== 'title') return;
    const aim = () => {
      const r = el.getBoundingClientRect();
      engine.current?.setStage({ x: r.left, y: r.top, w: Math.max(40, r.width), h: Math.max(40, r.height) });
    };
    aim();
    const ro = new ResizeObserver(aim);
    ro.observe(el);
    ro.observe(document.body);
    return () => ro.disconnect();
  }, [screen, levels, problem]);

  const readList = useCallback(async () => {
    setProblem(null);
    try {
      const list = await loadIndex();
      setLevels(list);
      // a level that failed before may load now; opening it runs the checks again
      setSkipped([]);
      if (list.length === 0) setProblem(NONE_LEFT);
    } catch {
      setProblem(LIST_FAILED);
    }
  }, []);
  useEffect(() => void readList(), [readList]);

  // ---- actions ----
  const run = useCallback((l: Level) => {
    engine.current?.sound.resume();
    engine.current?.start(l);
    setLevel(l);
    setEnding(null);
    setRound((n) => n + 1);
    setScreen('play');
    canvas.current?.focus({ preventScroll: true });
  }, []);

  /** Opens the level at position i, or the next one that passes the checks. */
  const open = useCallback(
    async (i: number) => {
      const list = now.current.levels;
      const e = engine.current;
      if (!list?.length || !e || busy.current) return;
      e.sound.unlock();
      e.sound.click();
      busy.current = true;
      const bad: string[] = [];
      for (let k = 0; k < list.length; k++) {
        const entry = list[(i + k) % list.length];
        const l = await loadLevel(entry.id);
        if (l) {
          busy.current = false;
          setSkipped((s) => [...new Set([...s, ...bad])]);
          setNotice(bad.length ? { zh: '有一关打不开，已跳过。', en: 'That level has a problem, so it was skipped.' } : null);
          run(l);
          return;
        }
        bad.push(entry.id);
      }
      busy.current = false;
      setSkipped(bad);
      setProblem(NONE_LEFT);
      engine.current?.title();
      setScreen('title');
    },
    [run],
  );

  const again = useCallback(() => {
    const l = now.current.level;
    if (!l) return;
    engine.current?.sound.unlock();
    engine.current?.sound.click();
    run(l);
  }, [run]);

  const home = useCallback(() => {
    engine.current?.sound.resume();
    engine.current?.sound.click();
    engine.current?.sound.hum(false, 0, 0, 0, 0.5);
    engine.current?.title();
    setScreen('title');
    setNotice(null);
  }, []);

  const pause = useCallback((on: boolean) => {
    const s = now.current.screen;
    if (on ? s !== 'play' : s !== 'paused') return;
    engine.current?.pause(on);
    setScreen(on ? 'paused' : 'play');
    if (!on) canvas.current?.focus({ preventScroll: true });
  }, []);

  const mute = useCallback(() => {
    const s = now.current.saved;
    engine.current?.sound.setMuted(!s.muted);
    keep({ ...s, muted: !s.muted });
  }, [keep]);

  useEffect(() => {
    const away = () => pause(true);
    const hide = () => document.hidden && pause(true);
    const key = (e: KeyboardEvent) => {
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      const s = now.current.screen;
      if (e.code === 'KeyM') mute();
      else if (e.code === 'KeyR' && s !== 'title') again();
      else if (e.code === 'KeyP' && s !== 'title') pause(s === 'play');
      else if (e.code === 'Escape' && s === 'play') {
        e.preventDefault();
        pause(true);
      }
    };
    window.addEventListener('blur', away);
    document.addEventListener('visibilitychange', hide);
    window.addEventListener('keydown', key);
    return () => {
      window.removeEventListener('blur', away);
      document.removeEventListener('visibilitychange', hide);
      window.removeEventListener('keydown', key);
    };
  }, [again, mute, pause]);

  // the banner with the sleeper's name leaves by itself
  const [intro, setIntro] = useState(false);
  useEffect(() => {
    if (round === 0) return;
    setIntro(true);
    const t = setTimeout(() => setIntro(false), 3800);
    return () => clearTimeout(t);
  }, [round]);

  const connect = useCallback((f: ((h: Hud) => void) | null) => {
    hud.current = f;
  }, []);
  const setTop = useCallback((px: number) => engine.current?.setTop(px), []);

  // Start opens the first sleeper you have not robbed yet
  const usable = levels?.filter((l) => !skipped.includes(l.id)) ?? [];
  const next = usable.find((l) => !saved.won.includes(l.id)) ?? usable[0];
  const at = levels && level ? levels.findIndex((l) => l.id === level.id) : -1;
  const isLast = levels ? at === levels.length - 1 : true;

  return (
    <>
      <canvas ref={canvas} className={screen === 'title' ? 'room' : 'room is-live'} tabIndex={-1} role="img" aria-label="A dark hotel room with a sleeper in bed. 黑暗的酒店房间，床上有人在睡觉。" />

      {screen === 'title' && (
        <main className="title">
          <header className="title-name">
            <h1>
              I Am That Mosquito <span lang="zh-Hans">我就是那只蚊子</span>
            </h1>
          </header>
          <button type="button" className="icon-btn title-mute" onClick={mute} aria-pressed={saved.muted} aria-label="Mute 静音">
            <SoundIcon muted={saved.muted} />
          </button>
          <div className="title-scene" ref={scene} />
          <div className="title-start">
            <p className="how">
              <span>Land on bare skin, hold to drink, then escape by the window before you get swatted.</span>
              <span lang="zh-Hans">停在皮肤上按住吸血，被拍扁之前从窗口溜走。</span>
            </p>
            <button type="button" className="btn btn-main btn-start" disabled={!next} onClick={() => next && levels && void open(levels.indexOf(next))}>
              <Bi zh="开始" en="Start" />
            </button>
          </div>
          <section className="title-levels" aria-labelledby="pick">
            <h2 id="pick">
              <Bi zh="选一位房客" en="Pick a sleeper" />
            </h2>
            {problem ? (
              <div className="problem" role="alert">
                <p>
                  <Bi {...problem} stack />
                </p>
                <button type="button" className="btn" onClick={() => void readList()}>
                  <Bi zh="重试" en="Try again" />
                </button>
              </div>
            ) : (
              <ol className="cards">
                {(levels ?? []).map((l, i) => (
                  <li key={l.id}>
                    <button type="button" className="card" disabled={skipped.includes(l.id)} onClick={() => void open(i)}>
                      <LevelIcon name={l.icon} />
                      <span className="card-text">
                        <span lang="zh-Hans" className="card-zh">{l.name.zh}</span>
                        <span className="card-en">{l.name.en}</span>
                        {skipped.includes(l.id) ? (
                          <span className="card-best">
                            <Bi zh="文件有误" en="Broken file" />
                          </span>
                        ) : (
                          saved.best[l.id] > 0 && (
                            <span className="card-best">
                              <Bi zh="最高" en="Best" /> <span className="num">{saved.best[l.id].toLocaleString('en-US')}</span>
                            </span>
                          )
                        )}
                      </span>
                    </button>
                  </li>
                ))}
              </ol>
            )}
          </section>
        </main>
      )}

      {screen !== 'title' && level && (
        <main className="play">
          <h1 className="sr">
            <Bi {...level.name} />
          </h1>
          <HudBar key={round} connect={connect} onHeight={setTop} goal={level.goal} best={saved.best[level.id] ?? 0} muted={saved.muted} onPause={() => pause(true)} onMute={mute} />
          {screen === 'play' && (
            <div className={intro ? 'intro' : 'intro is-gone'}>
              <p className="intro-name">
                <Bi {...level.name} />
              </p>
              <p>
                <Bi {...level.note} stack />
              </p>
              {notice && (
                <p>
                  <Bi {...notice} stack />
                </p>
              )}
            </div>
          )}
        </main>
      )}

      {screen === 'paused' && level && (
        <Sheet label="Paused 暂停" onEscape={() => pause(false)}>
          <h2>
            <Bi zh="暂停" en="Paused" />
          </h2>
          <dl className="keys">
            <Row zh="飞" en="Fly" v={{ zh: '鼠标、手指、方向键或 WASD', en: 'Mouse, finger, arrows, WASD' }} />
            <Row zh="吸血" en="Drink" v={{ zh: '在皮肤上按住，或按住空格键', en: 'Hold on skin, or Space' }} />
            <Row zh="轻轻飞" en="Fly softly" v={{ zh: '缓慢移动，或按住 Shift', en: 'Move slowly, or Shift' }} />
            <Row zh="重来" en="Restart" v="R" />
            <Row zh="静音" en="Mute" v="M" />
          </dl>
          <div className="actions">
            <button type="button" className="btn btn-main" onClick={() => pause(false)} autoFocus>
              <Bi zh="继续" en="Resume" />
            </button>
            <button type="button" className="btn" onClick={again}>
              <Bi zh="重来" en="Restart" />
            </button>
            <button type="button" className="btn" onClick={home}>
              <Bi zh="换房客" en="Change sleeper" />
            </button>
          </div>
        </Sheet>
      )}

      {screen === 'over' && level && ending && (
        <Sheet key={round} label="Round over 本局结束" side={ending.side} onEscape={home}>
          {ending.result.won ? (
            <>
              <h2>
                <Bi zh="吃饱溜走" en="Clean getaway" />
              </h2>
              <p className="quote">
                <Bi {...level.talk.win} stack />
              </p>
              <dl className="sums">
                <Row zh="这顿饭" en={`Meal, belly ${ending.result.belly}%`} v={ending.result.meal} />
                <Row zh="躲闪" en="Dodges" v={ending.result.style} />
                <Row zh="早退" en="Early exit" v={ending.result.time} />
                <Row zh="没吵醒人" en="Nobody woke" v={ending.result.quiet} />
              </dl>
              <p className="total">
                <span className="num">{ending.result.score.toLocaleString('en-US')}</span>
                {ending.record ? <Bi zh="新纪录" en="New best" /> : <Bi zh={`最高 ${(saved.best[level.id] ?? 0).toLocaleString('en-US')}`} en="Best" />}
              </p>
              <div className="actions">
                {isLast ? (
                  <button type="button" className="btn btn-main" onClick={home} autoFocus>
                    <Bi zh="全店喝完，换房客" en="Change sleeper" />
                  </button>
                ) : (
                  <button type="button" className="btn btn-main" onClick={() => void open(at + 1)} autoFocus>
                    <Bi zh="下一位" en="Next sleeper" />
                  </button>
                )}
                <button type="button" className="btn" onClick={again}>
                  <Bi zh="再来一次" en="Play again" />
                </button>
                {!isLast && (
                  <button type="button" className="btn" onClick={home}>
                    <Bi zh="换房客" en="Change sleeper" />
                  </button>
                )}
              </div>
            </>
          ) : (
            <>
              <h2>
                <Bi {...ENDINGS[ending.result.cause ?? 'slap']} />
              </h2>
              <p className="quote">
                <Bi {...level.talk.lose} stack />
              </p>
              <dl className="sums">
                <Row zh="这顿白喝了" en="Meal lost" v={ending.result.meal} />
                <Row zh="最高" en="Best" v={saved.best[level.id] ?? 0} />
              </dl>
              <div className="actions">
                <button type="button" className="btn btn-main" onClick={again} autoFocus>
                  <Bi zh="再来一次" en="Try again" />
                </button>
                <button type="button" className="btn" onClick={home}>
                  <Bi zh="换房客" en="Change sleeper" />
                </button>
              </div>
            </>
          )}
        </Sheet>
      )}
    </>
  );
}

const Row = ({ zh, en, v }: Line & { v: string | number | Line }) => (
  <div>
    <dt>
      <Bi zh={zh} en={en} stack={typeof v === 'object'} />
    </dt>
    <dd className="num">{typeof v === 'number' ? v.toLocaleString('en-US') : typeof v === 'string' ? v : <Bi {...v} stack />}</dd>
  </div>
);

/** A native modal: the browser traps focus, blocks the page behind it and handles Escape. */
function Sheet({ label, side, onEscape, children }: { label: string; side?: 'left' | 'right'; onEscape(): void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
    return () => d?.close();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label={label}
      className={`sheet ${side ? `sheet-${side}` : ''}`}
      onCancel={(e) => {
        e.preventDefault();
        onEscape();
      }}
    >
      {children}
    </dialog>
  );
}
