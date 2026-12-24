import type { Hint } from '../game/engine.ts';
import type { Cause, Line } from '../game/types.ts';

/** Every line in the game is shown in both languages, each tagged for screen readers. */
export const Bi = ({ zh, en, stack = false }: Line & { stack?: boolean }) => (
  <span className={stack ? 'bi bi-stack' : 'bi'}>
    <span lang="zh-Hans">{zh}</span> <span lang="en">{en}</span>
  </span>
);

const L = (zh: string, en: string): Line => ({ zh, en });

export const HINTS: Record<Hint, Line> = {
  move: L('移动鼠标、手指或方向键起飞', 'Move the mouse, a finger or the arrow keys to fly'),
  bite: L('停在粉色圈里，按住吸血', 'Land in a pink ring and hold to drink'),
  drinking: L('松手就飞走', 'Let go to fly off'),
  enough: L('可以溜了，也可以再贪一口', 'Leave by the window, or risk another sip'),
  stuffed: L('撑圆了，慢慢飞去窗口', 'Stuffed. Fly slowly to the window'),
  awake: L('躲开影子，或停在暗处别动', 'Dodge the shadows, or sit still on something dark'),
  hidden: L('藏好了，等人睡着', 'Hidden. Wait for the snores'),
  hungry: L('没吃饱，还不能走', 'Not full enough to leave yet'),
  buzz: L('在耳边嗡嗡，血会更甜', 'Buzz by the ear to make the blood sweeter'),
  restless: L('快醒了，飞远点', 'Stirring. Back off for a while'),
  dawn: L('天亮了，快走', 'Morning. Nobody is going back to sleep'),
  peek: L('有人在偷看，别动', 'Someone is peeking. Hold still'),
  smoke: L('头晕，离开烟雾', 'Dizzy. Get out of the smoke'),
  none: L('', ''),
};

export const PHASES = {
  asleep: L('睡着', 'Asleep'),
  restless: L('翻身', 'Stirring'),
  awake: L('醒了', 'Awake'),
};

export const ENDINGS: Record<Cause, Line> = {
  slap: L('啪！拍扁了', 'Squashed flat'),
  slipper: L('拖鞋正中', 'Slippered'),
  racket: L('电成了黑炭', 'Extra crispy'),
  cat: L('进了猫肚子', 'Cat snack'),
  smoke: L('被熏晕了', 'Smoked out'),
};
