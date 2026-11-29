import { MapPinned, Moon } from 'lucide-react';
import { useState } from 'react';
import { BottomNav } from './components/hud/BottomNav';
import { TopHud } from './components/hud/TopHud';
import { WorldMap } from './components/map/WorldMap';
import { BuyPropertyDrawer } from './components/panels/BuyPropertyDrawer';
import { FinancePanel } from './components/panels/FinancePanel';
import { MarketplacePanel } from './components/panels/MarketplacePanel';
import { NearbyList } from './components/panels/NearbyList';
import { PortfolioPanel } from './components/panels/PortfolioPanel';
import { SkillsPanel } from './components/panels/SkillsPanel';
import { Dialog } from './components/ui/Dialog';
import { Toasts } from './components/ui/Toasts';
import { distanceMeters, moveCost } from './engine/economy';
import { REGION_NAME } from './config/region';
import { useGameEngine } from './hooks/useGameEngine';
import type { LatLng, PropertyPOI, TabId } from './types/game';
import { formatDistance, formatDuration, formatMoney } from './utils/format';
import { isInServiceArea } from './utils/geo';

interface MoveRequest {
  position: LatLng;
  label?: string;
}

export default function App() {
  const game = useGameEngine();
  const { state, derived, now, actions } = game;
  const [tab, setTab] = useState<TabId>('buy');
  const [drawerPoi, setDrawerPoi] = useState<PropertyPOI | null>(null);
  const [moveRequest, setMoveRequest] = useState<MoveRequest | null>(null);

  const position = state.player.position;
  const drawerOwned = drawerPoi ? state.properties[drawerPoi.id] : undefined;
  const drawerTarget = drawerPoi ? game.resolvePoi(drawerOwned?.poi ?? drawerPoi) : null;
  const moveDistance = moveRequest ? distanceMeters(position, moveRequest.position) : 0;
  const moveFee = moveCost(moveDistance);
  const requestMove = (target: LatLng, label?: string) => {
    if (isInServiceArea(target)) setMoveRequest({ position: target, label });
    else game.notify(`Chỉ có thể đặt trạm quản lý trong ${REGION_NAME}.`, 'error');
  };
  const marketBadge = state.offers.length + state.listings.filter((listing) => listing.leader === 'player').length;

  return (
    <div className="flex h-full flex-col">
      <TopHud
        player={state.player}
        cashFlow={derived.cashFlow}
        netWorth={derived.netWorth}
        vaultCapacity={derived.vaultCapacity}
        onCollect={actions.collectVault}
      />

      <main className="relative min-h-0 flex-1">
        {tab === 'buy' ? (
          <>
            <WorldMap
              useGooglePlaces={game.poiProvider === 'google'}
              mapStyle={state.settings.mapStyle}
              onToggleMapStyle={actions.toggleMapStyle}
              center={position}
              radius={derived.radius}
              pois={game.pois}
              properties={state.properties}
              now={now}
              selectedId={drawerPoi?.id ?? null}
              loading={game.poiStatus.loading}
              note={game.poiStatus.note}
              onSelectPoi={setDrawerPoi}
              onRequestMove={requestMove}
              onLocate={actions.locateMe}
              onRefresh={actions.refreshPois}
              onProviderReady={game.onProviderReady}
              onProviderFailed={game.onProviderFailed}
            />
            <NearbyList
              pois={game.pois}
              center={position}
              properties={state.properties}
              now={now}
              loading={game.poiStatus.loading}
              selectedId={drawerPoi?.id ?? null}
              onSelect={setDrawerPoi}
            />
          </>
        ) : (
          <div className="h-full overflow-y-auto pb-6">
            {tab === 'portfolio' && (
              <PortfolioPanel
                properties={state.properties}
                player={state.player}
                cashFlow={derived.cashFlow}
                maxProperties={derived.maxProperties}
                now={now}
                onBuyMore={(owned) => setDrawerPoi(owned.poi)}
                onSpeedUp={actions.speedUpPaperwork}
                onUpgrade={actions.buyUpgrade}
                onSellToBank={actions.sellToBank}
                onListAuction={actions.listForAuction}
                onGoToMap={() => setTab('buy')}
              />
            )}
            {tab === 'market' && (
              <MarketplacePanel
                listings={state.listings}
                offers={state.offers}
                player={state.player}
                now={now}
                onBid={actions.placeBid}
                onAcceptOffer={actions.acceptOffer}
                onRejectOffer={actions.rejectOffer}
              />
            )}
            {tab === 'skills' && <SkillsPanel player={state.player} onUpgrade={actions.upgradeSkill} />}
            {tab === 'finance' && (
              <FinancePanel
                state={state}
                cashFlow={derived.cashFlow}
                netWorth={derived.netWorth}
                now={now}
                poiProvider={game.poiProvider}
                poiNote={game.poiStatus.note}
                onToggleSound={actions.setSound}
                onExport={actions.exportSave}
                onImport={actions.importSave}
                onReset={actions.resetGame}
              />
            )}
          </div>
        )}
      </main>

      <BottomNav active={tab} onChange={setTab} badges={{ market: marketBadge }} />

      {drawerTarget && (
        <BuyPropertyDrawer
          key={drawerTarget.id}
          poi={drawerTarget}
          owned={drawerOwned}
          player={state.player}
          distance={distanceMeters(position, drawerTarget)}
          slotsFull={derived.ownedCount >= derived.maxProperties}
          now={now}
          onBuy={(percent) => {
            actions.buyShares(drawerTarget, percent);
            setDrawerPoi(null);
          }}
          onSpeedUp={actions.speedUpPaperwork}
          onClose={() => setDrawerPoi(null)}
        />
      )}

      <Dialog
        open={moveRequest !== null}
        icon={<MapPinned className="text-emerald-400" />}
        title="Di chuyển trạm quản lý?"
        confirmLabel={moveFee > 0 ? `Di chuyển · ${formatMoney(moveFee)}` : 'Di chuyển miễn phí'}
        confirmDisabled={moveFee > state.player.cash}
        onCancel={() => setMoveRequest(null)}
        onConfirm={() => {
          if (moveRequest) actions.moveTo(moveRequest.position);
          setMoveRequest(null);
        }}
      >
        {moveRequest?.label && <p className="mb-2 line-clamp-2 font-semibold text-slate-100">{moveRequest.label}</p>}
        <p>
          Khoảng cách {formatDistance(moveDistance)}. Radar sẽ quét lại địa điểm thật tại vị trí mới.
          {moveFee > 0 ? ` Phí di chuyển xa: ${formatMoney(moveFee)}.` : ' Trong bán kính 2 km – miễn phí.'}
        </p>
        {moveFee > state.player.cash && <p className="mt-2 text-rose-400">Không đủ tiền mặt.</p>}
      </Dialog>

      <Dialog
        open={game.offlineReport !== null}
        icon={<Moon className="text-amber-300" />}
        title="Báo cáo thu nhập khi vắng mặt"
        confirmLabel="Tuyệt vời!"
        tone="gold"
        onConfirm={game.dismissOfflineReport}
      >
        {game.offlineReport && (
          <div className="space-y-2">
            <p>Bạn đã vắng mặt {formatDuration(game.offlineReport.seconds)} (tối đa tính 12 giờ).</p>
            <div className="num space-y-1 rounded-xl bg-white/5 p-3 text-left">
              <div className="flex justify-between">
                <span>Tiền thuê</span>
                <span className="text-emerald-400">+{formatMoney(game.offlineReport.rent)}</span>
              </div>
              <div className="flex justify-between">
                <span>Bảo trì & thuế</span>
                <span className="text-rose-400">-{formatMoney(game.offlineReport.maintenance)}</span>
              </div>
              <div className="flex justify-between border-t border-white/10 pt-1 font-bold">
                <span>Lợi nhuận ròng</span>
                <span className="text-emerald-300">+{formatMoney(game.offlineReport.net)}</span>
              </div>
            </div>
            <p className="text-xs text-slate-400">Đã cộng thẳng vào tiền mặt.</p>
          </div>
        )}
      </Dialog>

      <Toasts toasts={game.toasts} onDismiss={game.dismissToast} />
    </div>
  );
}
