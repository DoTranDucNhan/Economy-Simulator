import { AlarmClock, Check, Gavel, Inbox, Timer, TrendingUp, Trophy, User, X } from 'lucide-react';
import { useState } from 'react';
import { CATEGORIES } from '../../config/balance';
import { playerBidAmount, projectedCashFlow, propertyValue, realSecondsFor } from '../../engine/economy';
import type { BuyOffer, MarketListing, PlayerState } from '../../types/game';
import type { MarketContext } from '../../types/expansion';
import { formatDuration, formatPercent, formatVnd, formatVndSigned } from '../../utils/format';
import { CategoryIcon } from '../ui/CategoryIcon';
import { EmptyState } from '../ui/Stat';

interface MarketplacePanelProps {
  listings: MarketListing[];
  offers: BuyOffer[];
  player: PlayerState;
  now: number;
  speed: number;
  ctx: MarketContext;
  onBid: (listingId: string) => void;
  onAcceptOffer: (offerId: string) => void;
  onRejectOffer: (offerId: string) => void;
}

type MarketTab = 'auctions' | 'mine' | 'offers';
const ENDING_SOON_SEC = 30;

export function MarketplacePanel({ listings, offers, player, now, speed, ctx, onBid, onAcceptOffer, onRejectOffer }: MarketplacePanelProps) {
  const [tab, setTab] = useState<MarketTab>('auctions');
  const auctions = listings.filter((listing) => !listing.isPlayerListing).sort((a, b) => a.endsAt - b.endsAt);
  const mine = listings.filter((listing) => listing.isPlayerListing);
  const leading = auctions.filter((listing) => listing.leader === 'player').length;
  const tabs: { id: MarketTab; label: string; count: number; alert: number }[] = [
    { id: 'auctions', label: 'Đang đấu giá', count: auctions.length, alert: leading },
    { id: 'mine', label: 'Phiên của tôi', count: mine.length, alert: 0 },
    { id: 'offers', label: 'Đề nghị mua', count: offers.length, alert: offers.length },
  ];
  const cardProps = { player, now, speed, ctx };

  return (
    <div className="mx-auto max-w-5xl space-y-4 p-4">
      <div className="card grid grid-cols-3 gap-1 p-1">
        {tabs.map((item) => (
          <button
            key={item.id}
            onClick={() => setTab(item.id)}
            className={`relative rounded-lg py-2.5 text-xs font-semibold transition sm:text-sm ${
              tab === item.id ? 'bg-accent text-fg' : 'text-muted hover:text-fg'
            }`}
          >
            {item.label} <span className="num opacity-70">({item.count})</span>
            {item.alert > 0 && (
              <span className="num absolute -top-1.5 right-2 grid h-4 min-w-4 place-items-center rounded-md bg-loss px-1 text-[9px] text-fg">
                {item.alert}
              </span>
            )}
          </button>
        ))}
      </div>

      {tab === 'auctions' &&
        (auctions.length === 0 ? (
          <EmptyState icon={<Gavel size={28} />} title="Sàn đang chuẩn bị" description="Các nhà đầu tư AI sẽ sớm mở phiên đấu giá quanh khu vực Radar của bạn." />
        ) : (
          <ul className="grid gap-3 lg:grid-cols-2">
            {auctions.map((listing) => (
              <ListingCard key={listing.id} listing={listing} {...cardProps} onBid={() => onBid(listing.id)} />
            ))}
          </ul>
        ))}

      {tab === 'mine' &&
        (mine.length === 0 ? (
          <EmptyState icon={<Gavel size={28} />} title="Chưa có phiên nào" description="Vào Danh mục → chọn bất động sản → Đưa lên Sàn đấu giá để bán giá cao hơn Ngân hàng." />
        ) : (
          <ul className="grid gap-3 lg:grid-cols-2">
            {mine.map((listing) => (
              <ListingCard key={listing.id} listing={listing} {...cardProps} />
            ))}
          </ul>
        ))}

      {tab === 'offers' &&
        (offers.length === 0 ? (
          <EmptyState icon={<Inbox size={28} />} title="Chưa có đề nghị" description="Nhà đầu tư AI thỉnh thoảng sẽ gửi lời đề nghị mua lại cổ phần với giá 110% - 150%." />
        ) : (
          <ul className="grid gap-3 lg:grid-cols-2">
            {offers.map((offer) => (
              <OfferCard key={offer.id} offer={offer} now={now} speed={speed} onAccept={() => onAcceptOffer(offer.id)} onReject={() => onRejectOffer(offer.id)} />
            ))}
          </ul>
        ))}
    </div>
  );
}

interface ListingCardProps {
  listing: MarketListing;
  player: PlayerState;
  now: number;
  speed: number;
  ctx: MarketContext;
  onBid?: () => void;
}

function ListingCard({ listing, player, now, speed, ctx, onBid }: ListingCardProps) {
  const remaining = realSecondsFor(listing.endsAt - now, speed);
  const value = (propertyValue(listing.poi, listing.upgrades, ctx) * listing.sharePercent) / 100;
  const ratio = listing.currentBid / value;
  const flow = projectedCashFlow(listing.poi, listing.sharePercent, listing.upgrades, player.skills, ctx);
  const nextBid = playerBidAmount(listing);
  const leading = listing.leader === 'player';
  const endingSoon = remaining < ENDING_SOON_SEC;
  const deal = ratio < 0.95 ? { label: 'Hời', className: 'bg-profit/10 text-profit' } : ratio > 1.05 ? { label: 'Đắt', className: 'bg-loss/10 text-loss' } : { label: 'Hợp lý', className: 'bg-line text-fg' };

  return (
    <li className={`card p-4 ${leading ? 'border-accent' : ''}`}>
      <div className="flex items-start gap-3">
        <CategoryIcon category={listing.poi.category} />
        <div className="min-w-0 flex-1">
          <div className="truncate font-semibold">{listing.poi.name}</div>
          <div className="truncate text-[11px] text-muted">
            {CATEGORIES[listing.poi.category].label} · <span className="num">{formatPercent(listing.sharePercent)}</span> cổ phần · bởi {listing.sellerName}
          </div>
        </div>
        <div className="flex flex-col items-end gap-1">
          <span className={`chip num ${endingSoon ? 'bg-loss/10 text-loss' : 'bg-inset text-fg'}`}>
            {endingSoon ? <AlarmClock size={11} /> : <Timer size={11} />} {formatDuration(remaining)}
          </span>
          {endingSoon && <span className="chip border border-loss/40 px-1.5 text-[9px] text-loss">SẮP KẾT THÚC</span>}
        </div>
      </div>

      <div className="mt-3 grid grid-cols-3 gap-2">
        <div className="rounded-lg border border-line bg-inset p-2">
          <div className="label">Giá hiện tại</div>
          <div className="num mt-0.5 truncate text-sm">{formatVnd(listing.currentBid, true)}</div>
          <span className={`chip mt-1 px-1.5 text-[9px] ${deal.className}`}>
            {deal.label} · {Math.round(ratio * 100)}%
          </span>
        </div>
        <div className="rounded-lg border border-line bg-inset p-2">
          <div className="label">Định giá</div>
          <div className="num mt-0.5 truncate text-sm">{formatVnd(value, true)}</div>
          <div className="mt-1 text-[10px] text-muted">
            <span className="num">{listing.bidCount}</span> lượt trả
          </div>
        </div>
        <div className="rounded-lg border border-line bg-inset p-2">
          <div className="label">Lãi ước tính</div>
          <div className="num mt-0.5 truncate text-sm text-profit">{formatVndSigned(flow.net)}</div>
          <div className="mt-1 text-[10px] text-muted">mỗi ngày</div>
        </div>
      </div>

      <div className="mt-3 flex items-center gap-2">
        <div className="flex min-w-0 flex-1 items-center gap-1.5 text-xs">
          {leading ? (
            <span className="chip bg-profit/10 text-profit">
              <Trophy size={12} /> BẠN ĐANG DẪN ĐẦU
            </span>
          ) : (
            <>
              <User size={14} className="shrink-0 text-muted" />
              <span className="truncate text-muted">
                {listing.leader === 'none'
                  ? listing.isPlayerListing
                    ? `Giá sàn ${formatVnd(listing.reservePrice, true)} – chờ người mua`
                    : 'Chưa có ai trả giá'
                  : `Dẫn đầu: ${listing.leaderName}`}
              </span>
            </>
          )}
        </div>
        {onBid ? (
          <button
            className="btn-primary shrink-0 py-1.5 text-xs"
            disabled={leading || nextBid > player.cash}
            onClick={onBid}
          >
            <TrendingUp size={14} /> {listing.leader === 'none' ? 'Trả giá' : 'Trả giá +5%'} • {formatVnd(nextBid, true)}
          </button>
        ) : (
          <span
            className={`chip ${listing.currentBid >= listing.reservePrice && listing.leader === 'ai' ? 'bg-profit/10 text-profit' : 'bg-inset text-muted'}`}
          >
            {listing.currentBid >= listing.reservePrice && listing.leader === 'ai' ? 'Đã đạt giá sàn' : 'Chưa đạt giá sàn'}
          </span>
        )}
      </div>
    </li>
  );
}

interface OfferCardProps {
  offer: BuyOffer;
  now: number;
  speed: number;
  onAccept: () => void;
  onReject: () => void;
}

function OfferCard({ offer, now, speed, onAccept, onReject }: OfferCardProps) {
  const premium = offer.price / offer.marketValue - 1;
  return (
    <li className="card p-4">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 text-xs text-usd">
            <Inbox size={12} /> {offer.buyerName} muốn mua
          </div>
          <div className="truncate font-semibold">
            <span className="num">{formatPercent(offer.sharePercent)}</span> {offer.poiName}
          </div>
        </div>
        <span className="chip num bg-inset text-fg">
          <Timer size={11} /> {formatDuration(realSecondsFor(offer.expiresAt - now, speed))}
        </span>
      </div>
      <div className="mt-3 flex items-end justify-between gap-2">
        <div>
          <div className="num text-xl text-profit">{formatVnd(offer.price, true)}</div>
          <div className="text-[11px] text-muted">
            Định giá {formatVnd(offer.marketValue, true)} · <span className="num text-usd">+{Math.round(premium * 100)}%</span>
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
