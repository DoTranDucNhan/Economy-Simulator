import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { SKILL_EFFECTS, TIME } from '../config/balance';
import { DEFAULT_PROFILE_INPUT } from '../config/profile';
import { REGION_NAME } from '../config/region';
import * as actions from '../engine/actions';
import * as expansion from '../engine/expansionActions';
import { marketContext } from '../engine/expansionEngine';
import { playSound, setSoundEnabled } from '../engine/audio';
import { distanceMeters, moveCost, netWorth, portfolioCashFlow, vaultCapacity } from '../engine/economy';
import { reputationTitle } from '../engine/profile';
import { clearSave, downloadSave, loadGame, parseSave, saveGame } from '../engine/storage';
import { fetchNearbyPois, getBrowserPosition, isGoogleReady, mapConfig } from '../services/mapService';
import type {
  ActionResult,
  GameEvent,
  GameSpeed,
  GameState,
  LatLng,
  NewProfileInput,
  OfflineReport,
  PoiProvider,
  PoiSource,
  ProfilePatch,
  PropertyPOI,
  Rng,
  SkillId,
  ToastTone,
  UpgradeId,
} from '../types/game';
import type { CorpEmblem, CountryId, CourseId, Currency, ExecutiveRole, Lifestyle, StockId, VisaType } from '../types/expansion';
import { isInServiceArea } from '../utils/geo';

export interface Toast {
  id: number;
  message: string;
  tone: ToastTone;
}

export interface PoiStatus {
  loading: boolean;
  source: PoiSource | 'mixed' | null;
  note: string;
}

const TOAST_LIFETIME_MS = 3800;
const MAX_TOASTS = 4;

export function useGameEngine() {
  const [savedGame, setSavedGame] = useState<GameState | null>(() => loadGame());
  const [state, setState] = useState<GameState>(
    () => savedGame ?? actions.createInitialState(Date.now(), DEFAULT_PROFILE_INPUT),
  );
  const stateRef = useRef(state);
  const [started, setStarted] = useState(false);
  const [pois, setPois] = useState<PropertyPOI[]>([]);
  const poisRef = useRef<PropertyPOI[]>([]);
  const [poiStatus, setPoiStatus] = useState<PoiStatus>({ loading: false, source: null, note: '' });
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [offlineReport, setOfflineReport] = useState<OfflineReport | null>(null);
  const [poiProvider, setPoiProvider] = useState<PoiProvider>(mapConfig.poiProvider);
  const [providerVersion, setProviderVersion] = useState(0);
  const toastId = useRef(0);
  const poiRequest = useRef(0);

  /* ------------------------------ Sự kiện ------------------------------ */

  const pushToast = useCallback((message: string, tone: ToastTone) => {
    toastId.current += 1;
    const id = toastId.current;
    setToasts((current) => [...current.slice(-(MAX_TOASTS - 1)), { id, message, tone }]);
    window.setTimeout(() => setToasts((current) => current.filter((toast) => toast.id !== id)), TOAST_LIFETIME_MS);
  }, []);

  const dismissToast = useCallback((id: number) => setToasts((current) => current.filter((toast) => toast.id !== id)), []);

  const handleEvents = useCallback(
    (events: GameEvent[]) => {
      const playedSounds = new Set<string>();
      for (const event of events) {
        if (event.type === 'toast') pushToast(event.message, event.tone);
        if (event.type === 'offline') setOfflineReport(event.report);
        if (event.type === 'sound' && !playedSounds.has(event.sound)) {
          playedSounds.add(event.sound);
          playSound(event.sound);
        }
      }
    },
    [pushToast],
  );

  /** Mọi hành động nhận state hiện tại và giờ game hiện tại. */
  const commit = useCallback(
    (run: (current: GameState, gameTime: number) => ActionResult) => {
      const result = run(stateRef.current, stateRef.current.clock.gameTime);
      stateRef.current = result.state;
      setState(result.state);
      handleEvents(result.events);
    },
    [handleEvents],
  );

  /* --------------------------- Vòng lặp & lưu game --------------------------- */

  useEffect(() => {
    if (!started) return;
    const step = () => commit((current) => actions.tick(current, Date.now(), poisRef.current, Math.random));
    step();
    const interval = window.setInterval(step, TIME.tickMs);
    return () => window.clearInterval(interval);
  }, [commit, started]);

  useEffect(() => {
    if (!started) return;
    const persist = () => saveGame(stateRef.current);
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') persist();
    };
    const interval = window.setInterval(persist, TIME.autoSaveMs);
    window.addEventListener('beforeunload', persist);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      persist();
      window.clearInterval(interval);
      window.removeEventListener('beforeunload', persist);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [started]);

  useEffect(() => setSoundEnabled(state.settings.sound), [state.settings.sound]);

  /* ------------------------------- Địa điểm ------------------------------- */

  const radius = SKILL_EFFECTS.radarRadius(state.player.skills.explorer);
  const { lat, lng } = state.player.position;
  const waitingForGoogle = poiProvider === 'google' && !isGoogleReady();

  const refreshPois = useCallback(async () => {
    const center = stateRef.current.player.position;
    const scanRadius = SKILL_EFFECTS.radarRadius(stateRef.current.player.skills.explorer);
    poiRequest.current += 1;
    const requestId = poiRequest.current;
    setPoiStatus((current) => ({ ...current, loading: true }));
    const result = await fetchNearbyPois(center, scanRadius);
    if (requestId !== poiRequest.current) return;
    poisRef.current = result.pois;
    setPois(result.pois);
    setPoiStatus({ loading: false, source: result.source, note: result.note });
  }, []);

  useEffect(() => {
    if (!started || waitingForGoogle) return;
    void refreshPois();
  }, [lat, lng, radius, providerVersion, waitingForGoogle, refreshPois, started]);

  const onProviderReady = useCallback(() => setProviderVersion((version) => version + 1), []);

  const providerFailed = useRef(false);
  const onProviderFailed = useCallback(() => {
    if (providerFailed.current) return;
    providerFailed.current = true;
    setPoiProvider('osm');
    pushToast('Google Places lỗi API key – đã chuyển sang dữ liệu địa điểm OpenStreetMap.', 'error');
  }, [pushToast]);

  const updateSettings = useCallback(
    (patch: Partial<GameState['settings']>) =>
      commit((current) => ({ state: { ...current, settings: { ...current.settings, ...patch } }, events: [] })),
    [commit],
  );

  const locateMe = useCallback(
    async (silent = false) => {
      try {
        const position = await getBrowserPosition();
        if (!isInServiceArea(position)) {
          if (!silent) pushToast(`Bạn đang ở ngoài ${REGION_NAME} – trạm quản lý giữ nguyên vị trí.`, 'info');
          return;
        }
        commit((current) => actions.moveStation(current, position, 0));
      } catch (error) {
        if (!silent) pushToast(`Không lấy được GPS: ${(error as Error).message}`, 'error');
      }
    },
    [commit, pushToast],
  );

  useEffect(() => {
    if (!started || stateRef.current.settings.gpsAsked) return;
    updateSettings({ gpsAsked: true });
    void locateMe(true);
  }, [locateMe, updateSettings, started]);

  /* ------------------------------ Hành động ------------------------------ */

  const api = useMemo(
    () => ({
      startNewGame: (input: NewProfileInput) => {
        clearSave();
        const fresh = actions.createInitialState(Date.now(), input);
        commit(() => ({
          state: { ...fresh, settings: { ...fresh.settings, sound: stateRef.current.settings.sound } },
          events: [{ type: 'toast', message: `Chào mừng ${fresh.profile.fullName} đến với TP. Hồ Chí Minh!`, tone: 'gold' }],
        }));
        setStarted(true);
      },
      continueGame: () => {
        commit((current) => ({ state: current, events: [{ type: 'sound', sound: 'click' }] }));
        setStarted(true);
      },
      setSpeed: (speed: GameSpeed) => commit((s) => actions.setSpeed(s, speed)),
      updateProfile: (patch: ProfilePatch) => commit((s) => actions.updateProfile(s, patch)),
      buyUsd: (vnd: number) => commit((s) => actions.buyUsd(s, vnd)),
      sellUsd: (usd: number) => commit((s) => actions.sellUsd(s, usd)),
      buyShares: (poi: PropertyPOI, percent: number) => commit((s, t) => actions.buyShares(s, poi, percent, t)),
      speedUpPaperwork: (id: string) => commit((s, t) => actions.speedUpPaperwork(s, id, t)),
      buyUpgrade: (id: string, upgradeId: UpgradeId) => commit((s) => actions.buyUpgrade(s, id, upgradeId)),
      sellToBank: (id: string, percent: number) => commit((s, t) => actions.sellToBank(s, id, percent, t)),
      listForAuction: (id: string, percent: number, reserve: number) =>
        commit((s, t) => actions.listForAuction(s, id, percent, reserve, t, Math.random)),
      placeBid: (listingId: string) => commit((s, t) => actions.placeBid(s, listingId, t)),
      acceptOffer: (offerId: string) => commit((s, t) => actions.acceptOffer(s, offerId, t)),
      rejectOffer: (offerId: string) => commit((s) => actions.rejectOffer(s, offerId)),
      upgradeSkill: (skillId: SkillId) => commit((s) => actions.upgradeSkill(s, skillId)),
      collectVault: () => commit((s) => actions.collectVault(s)),
      moveTo: (position: LatLng) =>
        commit((s) => actions.moveStation(s, position, moveCost(distanceMeters(s.player.position, position)))),
      locateMe: () => void locateMe(),
      refreshPois: () => void refreshPois(),
      setSound: (sound: boolean) => updateSettings({ sound }),
      toggleMapStyle: () =>
        updateSettings({ mapStyle: stateRef.current.settings.mapStyle === 'roadmap' ? 'satellite' : 'roadmap' }),
      /* ---- Hệ sinh thái mở rộng ---- */
      applyVisa: (country: CountryId, type: VisaType) => commit((s) => expansion.applyVisa(s, country, type, Math.random as Rng)),
      openDeposit: (currency: Currency, amount: number, termDays: number) => commit((s) => expansion.openDeposit(s, currency, amount, termDays)),
      withdrawDeposit: (id: string) => commit((s) => expansion.withdrawDeposit(s, id)),
      takeLoan: (amount: number, months: number) => commit((s) => expansion.takeLoan(s, amount, months)),
      repayLoan: (id: string) => commit((s) => expansion.repayLoan(s, id)),
      buyStock: (id: StockId, lots: number) => commit((s) => expansion.buyStock(s, id, lots)),
      sellStock: (id: StockId, shares: number) => commit((s) => expansion.sellStock(s, id, shares)),
      payTax: (id: string) => commit((s) => expansion.payTax(s, id)),
      foundCorporation: (name: string, emblem: CorpEmblem) => commit((s) => expansion.foundCorporation(s, name, emblem)),
      toggleExecutive: (role: ExecutiveRole) => commit((s) => expansion.toggleExecutive(s, role)),
      enrollCourse: (id: CourseId) => commit((s) => expansion.enrollCourse(s, id)),
      advanceRelationship: () => commit((s) => expansion.advanceRelationship(s, Math.random)),
      haveChild: () => commit((s) => expansion.haveChild(s, Math.random)),
      setLifestyle: (lifestyle: Lifestyle) => commit((s) => expansion.setLifestyle(s, lifestyle)),
      sendChildAbroad: (id: string) => commit((s) => expansion.sendChildAbroad(s, id)),
      publishPost: (text: string) => commit((s) => expansion.publishPost(s, text, Math.random)),
      donateCharity: () => commit((s) => expansion.donateCharity(s)),
      exportSave: () => downloadSave(stateRef.current),
      importSave: (text: string) => {
        try {
          const loaded = parseSave(text);
          commit(() => ({
            state: { ...loaded, clock: { ...loaded.clock, lastRealTick: Date.now() } },
            events: [{ type: 'toast', message: 'Đã nhập file save thành công!', tone: 'success' }],
          }));
        } catch (error) {
          pushToast(`Nhập save thất bại: ${(error as Error).message}`, 'error');
        }
      },
      resetGame: () => {
        clearSave();
        setSavedGame(null);
        setStarted(false);
        const fresh = actions.createInitialState(Date.now(), DEFAULT_PROFILE_INPUT);
        stateRef.current = fresh;
        setState(fresh);
      },
    }),
    [commit, locateMe, pushToast, refreshPois, updateSettings],
  );

  /* ------------------------------- Dẫn xuất ------------------------------- */

  const derived = useMemo(() => {
    const gameTime = state.clock.gameTime;
    const ctx = marketContext(state);
    const cashFlow = portfolioCashFlow(state.properties, state.player.skills, gameTime, ctx);
    const worth = netWorth(state, ctx);
    return {
      ctx,
      cashFlow,
      netWorth: worth,
      radius,
      maxProperties: actions.maxProperties(state),
      ownedCount: actions.ownedCount(state),
      vaultCapacity: vaultCapacity(cashFlow.net, state.player.skills.tycoon),
      title: reputationTitle(worth, state.profile.age, state.profile.gender),
    };
  }, [state, radius]);

  const visiblePois = useMemo(
    () => pois.map((poi) => actions.resolvePoi(state, state.properties[poi.id]?.poi ?? poi)),
    [pois, state],
  );

  return {
    state,
    started,
    savedGame,
    now: state.clock.gameTime,
    pois: visiblePois,
    poiStatus,
    poiProvider,
    derived,
    toasts,
    dismissToast,
    notify: pushToast,
    offlineReport,
    dismissOfflineReport: () => setOfflineReport(null),
    onProviderReady,
    onProviderFailed,
    resolvePoi: (poi: PropertyPOI) => actions.resolvePoi(state, poi),
    actions: api,
  };
}

export type GameEngine = ReturnType<typeof useGameEngine>;
