import { DAY_MS, EXCHANGE, MACRO, TIME } from '../config/balance';
import type { MacroState, Rng } from '../types/game';
import { clamp } from '../utils/format';
import { randomBetween } from '../utils/random';

export const dayIndexOf = (gameTime: number) => Math.floor(gameTime / DAY_MS);

export function createMacroState(): MacroState {
  return {
    cpi: 1,
    inflationRate: MACRO.startInflation,
    cyclePhase: 0,
    usdRate: EXCHANGE.startRate,
    rateHistory: [EXCHANGE.startRate],
    dayIndex: dayIndexOf(TIME.startDate),
  };
}

/**
 * Một ngày kinh tế vĩ mô:
 * - Lạm phát năm dao động 3.0% - 5.5% theo chu kỳ 4 năm (hình sin) + nhiễu nhỏ, tích luỹ vào CPI.
 * - Tỉ giá biến động -0.3% … +0.4%/ngày, bị kéo nhẹ về đường xu hướng = tỉ giá gốc × CPI^0.6.
 */
export function advanceMacroDay(macro: MacroState, rng: Rng): MacroState {
  const cyclePhase = macro.cyclePhase + (2 * Math.PI) / MACRO.cycleDays;
  const mid = (MACRO.minInflation + MACRO.maxInflation) / 2;
  const amplitude = (MACRO.maxInflation - MACRO.minInflation) / 2;
  const noise = randomBetween(rng, -MACRO.inflationNoise, MACRO.inflationNoise);
  const inflationRate = clamp(mid + amplitude * Math.sin(cyclePhase - Math.PI / 6) + noise, MACRO.minInflation, MACRO.maxInflation);
  const cpi = macro.cpi * Math.pow(1 + inflationRate, 1 / 365);

  const trend = EXCHANGE.startRate * Math.pow(cpi, EXCHANGE.inflationElasticity);
  const drift = (EXCHANGE.meanReversion * (trend - macro.usdRate)) / macro.usdRate;
  const change = clamp(randomBetween(rng, -0.0035, 0.0035) + drift, EXCHANGE.dailyMinChange, EXCHANGE.dailyMaxChange);
  const usdRate = Math.round(macro.usdRate * (1 + change));

  return {
    cpi,
    inflationRate,
    cyclePhase,
    usdRate,
    rateHistory: [...macro.rateHistory, usdRate].slice(-(EXCHANGE.historyDays + 1)),
    dayIndex: macro.dayIndex + 1,
  };
}

/** VNĐ bỏ ra -> USD nhận được (đã trừ phí ngân hàng). */
export const quoteBuyUsd = (vnd: number, rate: number) => (vnd / rate) * (1 - EXCHANGE.feeRate);

/** USD bán ra -> VNĐ nhận được (đã trừ phí ngân hàng). */
export const quoteSellUsd = (usd: number, rate: number) => usd * rate * (1 - EXCHANGE.feeRate);

export function rateChange(macro: MacroState): number {
  const history = macro.rateHistory;
  if (history.length < 2) return 0;
  return history[history.length - 1] / history[history.length - 2] - 1;
}
