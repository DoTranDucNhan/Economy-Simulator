import { ChartCandlestick, Gavel, Landmark } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { SubTabs } from '../ui/SubTabs';

export type MarketHubTab = 'auction' | 'stocks' | 'bank';

interface MarketHubPanelProps {
  auctionBadge: number;
  auction: ReactNode;
  stocks: ReactNode;
  bank: ReactNode;
}

/** Tab Thị trường: Sàn đấu giá · Chứng khoán · Ngân hàng & Ngoại hối. */
export function MarketHubPanel({ auctionBadge, auction, stocks, bank }: MarketHubPanelProps) {
  const [tab, setTab] = useState<MarketHubTab>('auction');
  return (
    <>
      <SubTabs
        active={tab}
        onChange={setTab}
        tabs={[
          { id: 'auction', label: 'Sàn Đấu giá', icon: Gavel, badge: auctionBadge },
          { id: 'stocks', label: 'Chứng khoán', icon: ChartCandlestick },
          { id: 'bank', label: 'Ngân hàng / Ngoại hối', icon: Landmark },
        ]}
      />
      {tab === 'auction' && auction}
      {tab === 'stocks' && stocks}
      {tab === 'bank' && bank}
    </>
  );
}
