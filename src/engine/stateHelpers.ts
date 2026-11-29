import { MARKET } from '../config/balance';
import { SOCIAL } from '../config/expansionData';
import { PROFILE } from '../config/profile';
import type { SocialPost } from '../types/expansion';
import type { ActionResult, GameEvent, GameState, TransactionKind } from '../types/game';
import { uid } from '../utils/random';
import { clampCredit, createMilestone } from './profile';

/* Các hàm dùng chung giữa actions.ts, expansionActions.ts và expansionEngine.ts. */

export const done = (state: GameState, events: GameEvent[] = []): ActionResult => ({ state, events });

export const fail = (state: GameState, message: string): ActionResult => ({
  state,
  events: [
    { type: 'toast', message, tone: 'error' },
    { type: 'sound', sound: 'error' },
  ],
});

export const roundPercent = (value: number) => Math.round(value * 10) / 10;
export const millions = (vnd: number) => vnd / 1_000_000;
export const gameNow = (state: GameState) => state.clock.gameTime;

export function logTx(state: GameState, kind: TransactionKind, label: string, cash: number, usd = 0): GameState {
  const entry = { id: uid('tx'), time: gameNow(state), kind, label, cash, usd };
  return { ...state, transactions: [entry, ...state.transactions].slice(0, MARKET.maxTransactions) };
}

export function adjustPlayer(state: GameState, cash: number, usd = 0): GameState {
  return { ...state, player: { ...state.player, cash: state.player.cash + cash, usd: state.player.usd + usd } };
}

export function adjustCredit(state: GameState, delta: number): GameState {
  return { ...state, profile: { ...state.profile, creditScore: clampCredit(state.profile.creditScore + delta) } };
}

/** Cộng thu nhập chịu thuế của tháng hiện tại (chỉ phần dương). */
export function recordTaxable(state: GameState, amount: number): GameState {
  if (amount <= 0) return state;
  const tax = state.expansion.tax;
  return { ...state, expansion: { ...state.expansion, tax: { ...tax, periodIncome: tax.periodIncome + amount } } };
}

export function addPost(state: GameState, post: Omit<SocialPost, 'id' | 'time' | 'likes'> & { likes?: number }): GameState {
  const social = state.expansion.social;
  const entry: SocialPost = { id: uid('post'), time: gameNow(state), likes: post.likes ?? Math.round(Math.random() * 400 + 20), ...post };
  return {
    ...state,
    expansion: { ...state.expansion, social: { ...social, posts: [entry, ...social.posts].slice(0, SOCIAL.maxPosts) } },
  };
}

export function adjustInfluence(state: GameState, delta: number): GameState {
  const social = state.expansion.social;
  const influence = Math.min(100, Math.max(0, social.influence + delta));
  return { ...state, expansion: { ...state.expansion, social: { ...social, influence } } };
}

/**
 * Ghi một cột mốc cuộc đời; `key` đảm bảo cột mốc một-lần không bị ghi trùng.
 * Mỗi cột mốc cũng được đăng lên Mạng xã hội như một "Tin về người chơi".
 */
export function addMilestone(state: GameState, text: string, key?: string): GameState {
  if (key && state.profile.milestones.some((item) => item.key === key)) return state;
  const milestone = createMilestone(state.profile, gameNow(state), text, key);
  const milestones = [milestone, ...state.profile.milestones].slice(0, PROFILE.maxMilestones);
  const next = { ...state, profile: { ...state.profile, milestones } };
  return addPost(next, { kind: 'player', author: state.profile.fullName, text });
}
