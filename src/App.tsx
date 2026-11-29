import { Building, Briefcase, PieChart, Receipt, Sparkles, MapPinned, Moon } from 'lucide-react';
import { useState } from 'react';
import { SplashScreen } from './components/SplashScreen';
import { BottomNav } from './components/hud/BottomNav';
import { TopHud } from './components/hud/TopHud';
import { SeaRegionModal, type SeaTab } from './components/map/SeaRegionModal';
import { WorldMap } from './components/map/WorldMap';
import type { TierFilter } from './components/map/pins';
import { BuyPropertyDrawer } from './components/panels/BuyPropertyDrawer';
import { CorporationPanel } from './components/panels/CorporationPanel';
import { LifeHubPanel } from './components/panels/LifeHubPanel';
import { MarketHubPanel } from './components/panels/MarketHubPanel';
import { BankPanel } from './components/panels/market/BankPanel';
import { StocksPanel } from './components/panels/market/StocksPanel';
import { TabbedHub } from './components/panels/TabbedHub';
import { TaxPanel } from './components/panels/TaxPanel';
import { ExchangeModal } from './components/panels/ExchangeModal';
import { FinancePanel } from './components/panels/FinancePanel';
import { MarketplacePanel } from './components/panels/MarketplacePanel';
import { NearbyList } from './components/panels/NearbyList';
import { PortfolioPanel } from './components/panels/PortfolioPanel';
import { ProfileModal } from './components/panels/ProfileModal';
import { SkillsPanel } from './components/panels/SkillsPanel';
import { Dialog } from './components/ui/Dialog';
import { Toasts } from './components/ui/Toasts';
import { REGION_NAME } from './config/region';
import { distanceMeters, moveCost } from './engine/economy';
import { useGameEngine } from './hooks/useGameEngine';
import type { LatLng, PropertyPOI, TabId } from './types/game';
import { formatDistance, formatDuration, formatGameDuration, formatVnd } from './utils/format';
import { isInServiceArea } from './utils/geo';

interface MoveRequest {
  position: LatLng;
  label?: string;
}

type ModalId = 'profile' | 'exchange' | SeaTab | null;

export default function App() {
  const game = useGameEngine();
  const { state, derived, now, actions } = game;
  const [tab, setTab] = useState<TabId>('buy');
  const [drawerPoi, setDrawerPoi] = useState<PropertyPOI | null>(null);
  const [moveRequest, setMoveRequest] = useState<MoveRequest | null>(null);
  const [modal, setModal] = useState<ModalId>(null);
  const [tierFilter, setTierFilter] = useState<TierFilter>('all');
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  if (!game.started) {
    return (
      <>
        <SplashScreen savedGame={game.savedGame} onContinue={actions.continueGame} onCreate={actions.startNewGame} />
        <Toasts toasts={game.toasts} onDismiss={game.dismissToast} />
      </>
    );
  }

  const { ctx } = derived;
  const speed = state.clock.speed;
  const position = state.player.position;
  const drawerOwned = drawerPoi ? state.properties[drawerPoi.id] : undefined;
  const drawerTarget = drawerPoi ? game.resolvePoi(drawerOwned?.poi ?? drawerPoi) : null;
  const moveDistance = moveRequest ? distanceMeters(position, moveRequest.position) : 0;
  const moveFee = moveCost(moveDistance);
  const auctionBadge = state.offers.length + state.listings.filter((listing) => listing.leader === 'player').length;
  const taxBadge = state.expansion.tax.records.filter((record) => record.status !== 'paid').length;

  const requestMove = (target: LatLng, label?: string) => {
    if (isInServiceArea(target)) setMoveRequest({ position: target, label });
    else game.notify(`Chỉ có thể đặt trạm quản lý trong ${REGION_NAME}.`, 'error');
  };
  const openExchange = () => setModal('exchange');

  return (
    <div className="flex h-full flex-col bg-[#070B14]">
      <TopHud
        profile={state.profile}
        title={derived.title}
        player={state.player}
        clock={state.clock}
        cashFlow={derived.cashFlow}
        netWorth={derived.netWorth}
        vaultCapacity={derived.vaultCapacity}
        ownedCount={derived.ownedCount}
        maxProperties={derived.maxProperties}
        radius={derived.radius}
        onCollect={actions.collectVault}
        onSpeed={actions.setSpeed}
        onOpenProfile={() => setModal('profile')}
        onOpenExchange={openExchange}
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
              hoveredId={hoveredId}
              tierFilter={tierFilter}
              loading={game.poiStatus.loading}
              note={game.poiStatus.note}
              onSelectPoi={setDrawerPoi}
              onRequestMove={requestMove}
              onLocate={actions.locateMe}
              onRefresh={actions.refreshPois}
              onProviderReady={game.onProviderReady}
              onProviderFailed={game.onProviderFailed}
              onOpenSea={setModal}
            />
            <NearbyList
              pois={game.pois}
              center={position}
              properties={state.properties}
              now={now}
              ctx={ctx}
              loading={game.poiStatus.loading}
              selectedId={drawerPoi?.id ?? null}
              filter={tierFilter}
              onFilter={setTierFilter}
              onHover={setHoveredId}
              onSelect={setDrawerPoi}
            />
          </>
        ) : (
          <div className="h-full overflow-y-auto pb-28">
            {tab === 'assets' && (
              <TabbedHub
                tabs={[
                  {
                    id: 'realestate',
                    label: 'Bất động sản',
                    icon: Briefcase,
                    content: (
                      <PortfolioPanel
                        properties={state.properties}
                        player={state.player}
                        cashFlow={derived.cashFlow}
                        maxProperties={derived.maxProperties}
                        now={now}
                        speed={speed}
                        ctx={ctx}
                        onBuyMore={(owned) => setDrawerPoi(owned.poi)}
                        onSpeedUp={actions.speedUpPaperwork}
                        onUpgrade={actions.buyUpgrade}
                        onSellToBank={actions.sellToBank}
                        onListAuction={actions.listForAuction}
                        onGoToMap={() => setTab('buy')}
                      />
                    ),
                  },
                  {
                    id: 'corporation',
                    label: 'Tập đoàn',
                    icon: Building,
                    content: (
                      <CorporationPanel
                        state={state}
                        netWorth={derived.netWorth}
                        onFound={actions.foundCorporation}
                        onToggleExecutive={actions.toggleExecutive}
                      />
                    ),
                  },
                ]}
              />
            )}
            {tab === 'markets' && (
              <MarketHubPanel
                auctionBadge={auctionBadge}
                auction={
                  <MarketplacePanel
                    listings={state.listings}
                    offers={state.offers}
                    player={state.player}
                    now={now}
                    speed={speed}
                    ctx={ctx}
                    onBid={actions.placeBid}
                    onAcceptOffer={actions.acceptOffer}
                    onRejectOffer={actions.rejectOffer}
                  />
                }
                stocks={<StocksPanel state={state} onBuy={actions.buyStock} onSell={actions.sellStock} />}
                bank={
                  <BankPanel
                    state={state}
                    ctx={ctx}
                    onOpenExchange={openExchange}
                    onDeposit={actions.openDeposit}
                    onWithdraw={actions.withdrawDeposit}
                    onBorrow={actions.takeLoan}
                    onRepay={actions.repayLoan}
                  />
                }
              />
            )}
            {tab === 'life' && (
              <LifeHubPanel
                state={state}
                onEnroll={actions.enrollCourse}
                onAdvanceRelationship={actions.advanceRelationship}
                onHaveChild={actions.haveChild}
                onLifestyle={actions.setLifestyle}
                onSendAbroad={actions.sendChildAbroad}
                onPost={actions.publishPost}
                onCharity={actions.donateCharity}
              />
            )}
            {tab === 'finance' && (
              <TabbedHub
                tabs={[
                  {
                    id: 'report',
                    label: 'Báo cáo & Lạm phát',
                    icon: PieChart,
                    content: (
                      <FinancePanel
                        state={state}
                        cashFlow={derived.cashFlow}
                        netWorth={derived.netWorth}
                        ctx={ctx}
                        poiProvider={game.poiProvider}
                        poiNote={game.poiStatus.note}
                        onOpenExchange={openExchange}
                        onToggleSound={actions.setSound}
                        onExport={actions.exportSave}
                        onImport={actions.importSave}
                        onReset={actions.resetGame}
                      />
                    ),
                  },
                  { id: 'tax', label: 'Quyết toán Thuế', icon: Receipt, badge: taxBadge, content: <TaxPanel state={state} onPay={actions.payTax} /> },
                  {
                    id: 'skills',
                    label: 'Kỹ năng',
                    icon: Sparkles,
                    content: <SkillsPanel player={state.player} usdRate={state.macro.usdRate} onUpgrade={actions.upgradeSkill} onOpenExchange={openExchange} />,
                  },
                ]}
              />
            )}
          </div>
        )}
      </main>

      <BottomNav active={tab} onChange={setTab} badges={{ markets: auctionBadge, finance: taxBadge }} />

      {drawerTarget && (
        <BuyPropertyDrawer
          key={drawerTarget.id}
          poi={drawerTarget}
          owned={drawerOwned}
          player={state.player}
          distance={distanceMeters(position, drawerTarget)}
          slotsFull={derived.ownedCount >= derived.maxProperties}
          now={now}
          speed={speed}
          ctx={ctx}
          onBuy={(percent) => {
            actions.buyShares(drawerTarget, percent);
            setDrawerPoi(null);
          }}
          onSpeedUp={actions.speedUpPaperwork}
          onClose={() => setDrawerPoi(null)}
        />
      )}

      {modal === 'profile' && (
        <ProfileModal
          profile={state.profile}
          passport={state.expansion.passport}
          player={state.player}
          stats={state.stats}
          netWorth={derived.netWorth}
          title={derived.title}
          ownedCount={derived.ownedCount}
          gameTime={now}
          onUpdate={actions.updateProfile}
          onClose={() => setModal(null)}
        />
      )}
      {(modal === 'map' || modal === 'embassy') && (
        <SeaRegionModal state={state} netWorth={derived.netWorth} initialTab={modal} onApply={actions.applyVisa} onClose={() => setModal(null)} />
      )}
      {modal === 'exchange' && (
        <ExchangeModal
          macro={state.macro}
          player={state.player}
          onBuyUsd={actions.buyUsd}
          onSellUsd={actions.sellUsd}
          onClose={() => setModal(null)}
        />
      )}

      <Dialog
        open={moveRequest !== null}
        icon={<MapPinned className="text-emerald-400" />}
        title="Di chuyển trạm quản lý?"
        confirmLabel={moveFee > 0 ? `Di chuyển • ${formatVnd(moveFee, true)}` : 'Di chuyển miễn phí'}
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
          {moveFee > 0 ? ` Phí di chuyển xa: ${formatVnd(moveFee, true)}.` : ' Trong bán kính 2 km – miễn phí.'}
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
            <p>
              Bạn đã vắng mặt {formatDuration(game.offlineReport.realSeconds)}. Lịch game đã chạy thêm {formatGameDuration(game.offlineReport.gameMs)} (tối
              đa 12 giờ game).
            </p>
            <div className="num space-y-1 rounded-xl bg-white/5 p-3 text-left text-sm">
              <div className="flex justify-between">
                <span>Tiền thuê</span>
                <span className="text-emerald-400">+{formatVnd(game.offlineReport.rent, true)}</span>
              </div>
              <div className="flex justify-between">
                <span>Bảo trì & thuế</span>
                <span className="text-rose-400">-{formatVnd(game.offlineReport.maintenance, true)}</span>
              </div>
              <div className="flex justify-between border-t border-white/10 pt-1">
                <span>Lợi nhuận ròng</span>
                <span className="text-emerald-300">+{formatVnd(game.offlineReport.net, true)}</span>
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
