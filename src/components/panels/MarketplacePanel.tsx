import { Check, Gavel, Inbox, Timer, TrendingUp, Trophy, User, X } from 'lucide-react';
import { useState } from 'react';
import { CATEGORIES } from '../../config/balance';
import { playerBidAmount, projectedCashFlow, propertyValue } from '../../engine/economy';
import type { BuyOffer, MarketListing, PlayerState } from '../../types/game';
import { formatDuration, formatMoney, formatPercent } from '../../utils/format';
import { CategoryIcon } from '../ui/CategoryIcon';
import { EmptyState } from '../ui/Stat';

interface MarketplacePanelProps {
  listings: MarketListing[];
  offers: BuyOffer[];
  player: PlayerState;
  now: number;
  onBid: (listingId: string) => void;
  onAcceptOffer: (offerId: string) => void;
  onRejectOffer: (offerId: string) => void;
}

type MarketTab = 'auctions' | 'mine' | 'offers';

export function MarketplacePanel({ listings, offers, player, now, onBid, onAcceptOffer, onRejectOffer }: MarketplacePanelProps) {
  const [tab, setTab] = useState<MarketTab>('auctions');
  const auctions = listings.filter((listing) => !listing.isPlayerListing).sort((a, b) => a.endsAt - b.endsAt);
  const mine = listings.filter((listing) => listing.isPlayerListing);
  const tabs: { id: MarketTab; label: string; count: number }[] = [
    { id: 'auctions', label: 'Đang đấu giá', count: auctions.length },
    { id: 'mine', label: 'Phiên của tôi', count: mine.length },
    { id: 'offers', label: 'Đề nghị mua', count: offers.length },
  ];

  return (
    <div className="mx-auto max-w-3xl space-y-4 p-4">
      <div className="grid grid-cols-3 gap-1 rounded-2xl bg-ink-850 p-1">
        {tabs.map((item) => (
          <button
            key={item.id}
            onClick={() => setTab(item.id)}
            className={`rounded-xl py-2 text-xs font-semibold transition sm:text-sm ${
              tab === item.id ? 'bg-emerald-500 text-ink-950' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            {item.label} <span className="opacity-70">({item.count})</span>
          </button>
        ))}
      </div>

      {tab === 'auctions' &&
        (auctions.length === 0 ? (
          <EmptyState icon={<Gavel size={28} />} title="Sàn đang chuẩn bị" description="Các nhà đầu tư AI sẽ sớm mở phiên đấu giá quanh khu vực Radar của bạn." />
        ) : (
          <ul className="space-y-2">
            {auctions.map((listing) => (
              <ListingCard key={listing.id} listing={listing} player={player} now={now} onBid={() => onBid(listing.id)} />
            ))}
          </ul>
        ))}

      {tab === 'mine' &&
        (mine.length === 0 ? (
          <EmptyState icon={<Gavel size={28} />} title="Chưa có phiên nào" description="Vào Danh mục → chọn bất động sản → Đưa lên Sàn đấu giá để bán giá cao hơn Ngân hàng." />
        ) : (
          <ul className="space-y-2">
            {mine.map((listing) => (
              <ListingCard key={listing.id} listing={listing} player={player} now={now} />
            ))}
          </ul>
        ))}

      {tab === 'offers' &&
        (offers.length === 0 ? (
          <EmptyState icon={<Inbox size={28} />} title="Chưa có đề nghị" description="Nhà đầu tư AI thỉnh thoảng sẽ gửi lời đề nghị mua lại cổ phần với giá 110% - 150%." />
        ) : (
          <ul className="space-y-2">
            {offers.map((offer) => (
              <OfferCard key={offer.id} offer={offer} now={now} onAccept={() => onAcceptOffer(offer.id)} onReject={() => onRejectOffer(offer.id)} />
            ))}
          </ul>
        ))}
    </div>
  );
}

function ListingCard({ listing, player, now, onBid }: { listing: MarketListing; player: PlayerState; now: number; onBid?: () => void }) {
  const remaining = (listing.endsAt - now) / 1000;
  const value = (propertyValue(listing.poi, listing.upgrades) * listing.sharePercent) / 100;
  const ratio = listing.currentBid / value;
  const flow = projectedCashFlow(listing.poi, listing.sharePercent, listing.upgrades, player.skills);
  const nextBid = playerBidAmount(listing);
  const leading = listing.leader === 'player';
  const urgent = remaining < 20;

  return (
    <li className={`card p-3 ${leading ? 'border-emerald-500/40' : ''}`}>
      <div className="flex items-start gap-3">
        <CategoryIcon category={listing.poi.category} />
        <div className="min-w-0 flex-1">
          <div className="truncate font-semibold">{listing.poi.name}</div>
          <div className="text-[11px] text-slate-400">
            {CATEGORIES[listing.poi.category].label} · {formatPercent(listing.sharePercent)} cổ phần · bởi {listing.sellerName}
          </div>
        </div>
        <span className={`chip num ${urgent ? 'animate-pulse bg-rose-500/20 text-rose-300' : 'bg-white/5 text-slate-300'}`}>
          <Timer size={11} /> {formatDuration(remaining)}
        </span>
      </div>

      <div className="mt-3 grid grid-cols-3 gap-2 text-center">
        <div className="rounded-lg bg-white/[0.03] p-2">
          <div className="label">Giá hiện tại</div>
          <div className="num font-bold">{formatMoney(listing.currentBid, true)}</div>
          <div className={`text-[10px] ${ratio <= 1 ? 'text-emerald-400' : 'text-amber-300'}`}>{Math.round(ratio * 100)}% định giá</div>
        </div>
        <div className="rounded-lg bg-white/[0.03] p-2">
          <div className="label">Định giá</div>
          <div className="num font-bold">{formatMoney(value, true)}</div>
          <div className="text-[10px] text-slate-500">{listing.bidCount} lượt trả</div>
        </div>
        <div className="rounded-lg bg-white/[0.03] p-2">
          <div className="label">Lãi / giờ</div>
          <div className="num font-bold text-emerald-400">{formatMoney(flow.net, true)}</div>
          <div className="text-[10px] text-slate-500">ước tính</div>
        </div>
      </div>

      <div className="mt-3 flex items-center gap-2">
        <div className="flex min-w-0 flex-1 items-center gap-1.5 text-xs">
          {leading ? <Trophy size={14} className="text-emerald-400" /> : <User size={14} className="text-slate-400" />}
          <span className={`truncate ${leading ? 'font-semibold text-emerald-300' : 'text-slate-400'}`}>
            {listing.leader === 'none'
              ? listing.isPlayerListing
                ? `Giá sàn ${formatMoney(listing.reservePrice, true)} – chờ người mua`
                : 'Chưa có ai trả giá'
              : leading
                ? 'Bạn đang dẫn đầu (đã ký quỹ)'
                : `Dẫn đầu: ${listing.leaderName}`}
          </span>
        </div>
        {onBid ? (
          <button className="btn-primary shrink-0 py-1.5 text-xs" disabled={leading || nextBid > player.cash} onClick={onBid}>
            <TrendingUp size={14} /> {listing.leader === 'none' ? 'Trả giá' : 'Trả giá +5%'} · {formatMoney(nextBid, true)}
          </button>
        ) : (
          <span className={`chip ${listing.currentBid >= listing.reservePrice && listing.leader === 'ai' ? 'bg-emerald-500/15 text-emerald-300' : 'bg-white/5 text-slate-400'}`}>
            {listing.currentBid >= listing.reservePrice && listing.leader === 'ai' ? 'Đã đạt giá sàn' : 'Chưa đạt giá sàn'}
          </span>
        )}
      </div>
    </li>
  );
}

function OfferCard({ offer, now, onAccept, onReject }: { offer: BuyOffer; now: number; onAccept: () => void; onReject: () => void }) {
  const premium = offer.price / offer.marketValue - 1;
  return (
    <li className="card border-amber-400/20 p-3">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="text-xs text-amber-300">📩 {offer.buyerName} muốn mua</div>
          <div className="truncate font-semibold">
            {formatPercent(offer.sharePercent)} {offer.poiName}
          </div>
        </div>
        <span className="chip num bg-white/5 text-slate-300">
          <Timer size={11} /> {formatDuration((offer.expiresAt - now) / 1000)}
        </span>
      </div>
      <div className="mt-2 flex items-end justify-between">
        <div>
          <div className="num text-xl font-extrabold text-emerald-400">{formatMoney(offer.price)}</div>
          <div className="text-[11px] text-slate-400">
            Định giá {formatMoney(offer.marketValue, true)} · <span className="text-amber-300">+{Math.round(premium * 100)}%</span>
          </div>
        </div>
        <div className="flex gap-2">
          <button className="btn-ghost py-1.5 text-xs" onClick={onReject}>
            <X size={14} /> Từ chối
          </button>
          <button className="btn-primary py-1.5 text-xs" onClick={onAccept}>
            <Check size={14} /> Chấp nhận
          </button>
        </div>
      </div>
    </li>
  );
}
