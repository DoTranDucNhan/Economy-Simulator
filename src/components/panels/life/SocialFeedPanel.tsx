import { Flame, HandHeart, Megaphone, Newspaper, Send, ThumbsUp, TrendingUp, UserRound, type LucideIcon } from 'lucide-react';
import { useState } from 'react';
import { DAY_MS } from '../../../config/balance';
import { SOCIAL } from '../../../config/expansionData';
import { influenceRentBonus } from '../../../engine/expansionEngine';
import type { PostKind } from '../../../types/expansion';
import type { GameState } from '../../../types/game';
import { formatGameDateTime, formatPercent, formatVnd } from '../../../utils/format';
import { Avatar } from '../../ui/Avatar';
import { KpiCard, type KpiTone } from '../../ui/KpiCard';
import { ProgressBar } from '../../ui/Stat';

interface SocialFeedPanelProps {
  state: GameState;
  onPost: (text: string) => void;
  onCharity: () => void;
}

const POST_UI: Record<PostKind, { label: string; icon: LucideIcon; tone: KpiTone; className: string }> = {
  macro: { label: 'Tin vĩ mô', icon: Newspaper, tone: 'blue', className: 'bg-blue-500/15 text-blue-300' },
  stock: { label: 'Chứng khoán', icon: TrendingUp, tone: 'emerald', className: 'bg-emerald-500/15 text-emerald-300' },
  boom: { label: 'Sốt đất', icon: Flame, tone: 'orange', className: 'bg-orange-500/15 text-orange-300' },
  player: { label: 'Tin người chơi', icon: UserRound, tone: 'violet', className: 'bg-violet-500/15 text-violet-300' },
  gossip: { label: 'Đời sống', icon: Megaphone, tone: 'slate', className: 'bg-slate-700/60 text-slate-300' },
};

type FeedFilter = 'all' | 'macro' | 'player';

export function SocialFeedPanel({ state, onPost, onCharity }: SocialFeedPanelProps) {
  const [text, setText] = useState('');
  const [filter, setFilter] = useState<FeedFilter>('all');
  const { posts, influence, lastPostAt } = state.expansion.social;
  const now = state.clock.gameTime;
  const canPost = now - lastPostAt >= SOCIAL.postCooldownDays * DAY_MS;
  const charityCost = SOCIAL.charityCost * state.macro.cpi;
  const visible = posts.filter((post) => (filter === 'all' ? true : filter === 'player' ? post.kind === 'player' : post.kind !== 'player'));

  return (
    <div className="mx-auto grid max-w-5xl gap-4 px-4 pb-4 lg:grid-cols-[minmax(0,1fr)_20rem]">
      <div className="space-y-3 lg:order-2">
        <KpiCard tone="purple" icon={Megaphone} label="Sức ảnh hưởng" value={`${influence.toFixed(1)}/100`} hint={`+${formatPercent(influenceRentBonus(influence) * 100, 1)} khách & tiền thuê`}>
          <ProgressBar value={influence} max={100} className="mt-2 h-1.5" barClassName="bg-gradient-to-r from-purple-400 to-fuchsia-400" />
        </KpiCard>
        <section className="card space-y-2 p-4">
          <div className="flex items-center gap-2">
            <Avatar src={state.profile.avatar} size={32} />
            <span className="text-sm font-semibold">{state.profile.fullName}</span>
          </div>
          <textarea
            className="input min-h-20 resize-none"
            maxLength={280}
            placeholder="Chia sẻ điều gì đó với cộng đồng nhà đầu tư..."
            value={text}
            onChange={(event) => setText(event.target.value)}
          />
          <button className="btn-primary w-full py-2 text-xs" disabled={!canPost} onClick={() => { onPost(text); setText(''); }}>
            <Send size={14} /> {canPost ? `Đăng bài • +${SOCIAL.postInfluence} ảnh hưởng` : 'Mỗi ngày 1 bài'}
          </button>
          <button className="btn w-full bg-gradient-to-r from-rose-500 to-pink-500 py-2 text-xs text-white" disabled={charityCost > state.player.cash} onClick={onCharity}>
            <HandHeart size={14} /> Làm từ thiện {formatVnd(charityCost, true)} • +{SOCIAL.charityInfluence}
          </button>
          <p className="text-[10px] text-slate-500">Sức ảnh hưởng giảm {SOCIAL.dailyDecay}/ngày. Mức sống Thượng lưu cũng tăng ảnh hưởng.</p>
        </section>
      </div>

      <section className="space-y-3 lg:order-1">
        <div className="flex gap-1 rounded-xl bg-slate-950/60 p-1">
          {(['all', 'macro', 'player'] as FeedFilter[]).map((item) => (
            <button
              key={item}
              onClick={() => setFilter(item)}
              className={`flex-1 rounded-lg py-1.5 text-xs font-semibold ${filter === item ? 'bg-slate-100 text-slate-950' : 'text-slate-400'}`}
            >
              {item === 'all' ? 'Tất cả' : item === 'macro' ? 'Tin vĩ mô' : 'Tin về bạn'}
            </button>
          ))}
        </div>
        {visible.length === 0 && <p className="py-10 text-center text-sm text-slate-500">Bảng tin đang chờ tin tức đầu tiên...</p>}
        <ul className="space-y-2">
          {visible.map((post) => {
            const ui = POST_UI[post.kind];
            const Icon = ui.icon;
            const isPlayer = post.kind === 'player' && post.author === state.profile.fullName;
            return (
              <li key={post.id} className="card p-4">
                <div className="flex items-center gap-3">
                  {isPlayer ? (
                    <Avatar src={state.profile.avatar} size={36} />
                  ) : (
                    <span className={`grid h-9 w-9 place-items-center rounded-full ${ui.className}`}>
                      <Icon size={17} />
                    </span>
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-semibold">{post.author}</div>
                    <div className="text-[10px] text-slate-500">{formatGameDateTime(post.time)}</div>
                  </div>
                  <span className={`chip ${ui.className}`}>
                    {post.stockId ?? ui.label}
                  </span>
                </div>
                <p className="mt-2 text-sm text-slate-200">{post.text}</p>
                <div className="mt-2 flex items-center gap-1 text-[11px] text-slate-500">
                  <ThumbsUp size={12} /> <span className="num">{post.likes.toLocaleString('vi-VN')}</span> lượt thích
                </div>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}
