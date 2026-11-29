import { INITIAL_SKILLS, SAVE_KEY, SAVE_VERSION } from '../config/balance';
import type { GameState } from '../types/game';
import { isInServiceArea } from '../utils/geo';
import { createInitialState } from './actions';

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** Hợp nhất dữ liệu save với state mặc định để chống thiếu trường khi nâng phiên bản. */
export function normalizeSave(raw: unknown, now = Date.now()): GameState {
  if (!isObject(raw) || !isObject(raw.player) || typeof raw.player.cash !== 'number') {
    throw new Error('File save không hợp lệ.');
  }
  const base = createInitialState(now);
  const data = raw as unknown as Partial<GameState>;
  const player = data.player ?? base.player;
  const position = player.position && isInServiceArea(player.position) ? player.position : base.player.position;
  return {
    ...base,
    ...data,
    version: SAVE_VERSION,
    player: { ...base.player, ...player, position, skills: { ...INITIAL_SKILLS, ...player.skills } },
    properties: isObject(data.properties) ? data.properties : {},
    aiOwnership: isObject(data.aiOwnership) ? data.aiOwnership : {},
    listings: Array.isArray(data.listings) ? data.listings : [],
    offers: Array.isArray(data.offers) ? data.offers : [],
    transactions: Array.isArray(data.transactions) ? data.transactions : [],
    stats: { ...base.stats, ...data.stats },
    settings: { ...base.settings, ...data.settings },
    lastTick: typeof data.lastTick === 'number' ? Math.min(data.lastTick, now) : now,
  };
}

export function loadGame(): GameState | null {
  try {
    const text = localStorage.getItem(SAVE_KEY);
    return text ? normalizeSave(JSON.parse(text)) : null;
  } catch {
    return null;
  }
}

export function saveGame(state: GameState) {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(state));
  } catch {
    // Bộ nhớ trình duyệt bị chặn hoặc đầy: game vẫn chạy bình thường trong phiên hiện tại.
  }
}

export function clearSave() {
  try {
    localStorage.removeItem(SAVE_KEY);
  } catch {
    // Bỏ qua khi không truy cập được localStorage.
  }
}

export function downloadSave(state: GameState) {
  const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `landlord-empire-${new Date().toISOString().slice(0, 10)}.json`;
  link.click();
  URL.revokeObjectURL(url);
}

export const parseSave = (text: string) => normalizeSave(JSON.parse(text));
