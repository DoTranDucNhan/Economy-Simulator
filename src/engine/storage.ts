import { INITIAL_SKILLS, SAVE_KEY, SAVE_VERSION } from '../config/balance';
import { DEFAULT_PROFILE_INPUT } from '../config/profile';
import type { GameState } from '../types/game';
import { isInServiceArea } from '../utils/geo';
import { createInitialState } from './actions';
import { mergeExpansion } from './expansionEngine';

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** Hợp nhất dữ liệu save với state mặc định để chống thiếu trường khi nâng phiên bản. */
export function normalizeSave(raw: unknown, now = Date.now()): GameState {
  if (!isObject(raw) || raw.version !== SAVE_VERSION || !isObject(raw.player) || !isObject(raw.profile) || !isObject(raw.clock)) {
    throw new Error('File save không hợp lệ hoặc thuộc phiên bản cũ (đơn vị $).');
  }
  const base = createInitialState(now, DEFAULT_PROFILE_INPUT);
  const data = raw as unknown as GameState;
  const player = data.player;
  const position = player.position && isInServiceArea(player.position) ? player.position : base.player.position;
  const merged: GameState = {
    ...base,
    ...data,
    version: SAVE_VERSION,
    clock: { ...base.clock, ...data.clock, lastRealTick: Math.min(data.clock.lastRealTick ?? now, now) },
    macro: { ...base.macro, ...data.macro },
    profile: { ...base.profile, ...data.profile, milestones: Array.isArray(data.profile.milestones) ? data.profile.milestones : [] },
    player: { ...base.player, ...player, position, skills: { ...INITIAL_SKILLS, ...player.skills } },
    properties: isObject(data.properties) ? data.properties : {},
    aiOwnership: isObject(data.aiOwnership) ? data.aiOwnership : {},
    listings: Array.isArray(data.listings) ? data.listings : [],
    offers: Array.isArray(data.offers) ? data.offers : [],
    transactions: Array.isArray(data.transactions) ? data.transactions : [],
    stats: { ...base.stats, ...data.stats },
    settings: { ...base.settings, ...data.settings },
  };
  return { ...merged, expansion: mergeExpansion(data.expansion, merged.profile, merged.clock.gameTime) };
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
