import { BadgeCheck, BookOpen, Briefcase, ChartCandlestick, Earth, GraduationCap, Languages, type LucideIcon } from 'lucide-react';
import { DAY_MS } from '../../../config/balance';
import { COURSES } from '../../../config/expansionData';
import type { CourseId } from '../../../types/expansion';
import type { GameState } from '../../../types/game';
import { formatGameDate, formatVnd } from '../../../utils/format';
import { ProgressBar } from '../../ui/Stat';

const COURSE_ICONS: Record<CourseId, LucideIcon> = {
  language: Languages,
  finance: ChartCandlestick,
  mba: Briefcase,
  international: Earth,
};

interface EducationPanelProps {
  state: GameState;
  onEnroll: (id: CourseId) => void;
}

export function EducationPanel({ state, onEnroll }: EducationPanelProps) {
  const { active, completed } = state.expansion.education;
  const now = state.clock.gameTime;

  return (
    <div className="mx-auto max-w-5xl space-y-4 px-4 pb-4">
      {active ? (
        <section className="rounded-lg border border-line bg-surface p-4">
          <div className="flex items-center gap-3">
            <GraduationCap size={26} className="text-fg" />
            <div className="min-w-0 flex-1">
              <div className="label">Đang theo học</div>
              <div className="font-bold">{COURSES.find((course) => course.id === active.courseId)?.name}</div>
            </div>
            <span className="num text-sm text-fg">còn {Math.max(0, Math.ceil((active.endsAt - now) / DAY_MS))} ngày</span>
          </div>
          <ProgressBar value={now - active.startedAt} max={active.endsAt - active.startedAt} className="mt-3 h-2" barClassName="bg-accent" />
          <div className="mt-1 text-[11px] text-muted">Tốt nghiệp ngày {formatGameDate(active.endsAt)}</div>
        </section>
      ) : (
        <div className="rounded-lg border border-line bg-inset p-3 text-xs text-muted">
          <BookOpen size={14} className="mr-1 inline text-fg" /> Mỗi lần học 1 khoá. Học phí tăng theo CPI; thời gian tính theo ngày game.
        </div>
      )}

      <div className="grid gap-3 md:grid-cols-2">
        {COURSES.map((course) => {
          const Icon = COURSE_ICONS[course.id];
          const done = completed.includes(course.id);
          const learning = active?.courseId === course.id;
          const cost = course.cost * state.macro.cpi;
          return (
            <div key={course.id} className={`card space-y-3 p-4`}>
              <div className="flex items-start gap-3">
                <span className="grid h-11 w-11 place-items-center rounded-lg bg-inset text-fg">
                  <Icon size={22} />
                </span>
                <div className="min-w-0 flex-1">
                  <h3 className="font-bold">{course.name}</h3>
                  <div className="text-[11px] text-muted">{course.days} ngày game · học phí {formatVnd(cost, true)}</div>
                </div>
              </div>
              <p className="rounded-lg bg-profit/10 px-3 py-2 text-xs text-profit">{course.benefit}</p>
              {done ? (
                <span className="chip bg-profit/10 text-profit">
                  <BadgeCheck size={13} /> Đã có chứng chỉ
                </span>
              ) : (
                <button className="btn-primary w-full py-2 text-xs" disabled={Boolean(active) || cost > state.player.cash} onClick={() => onEnroll(course.id)}>
                  {learning ? 'Đang học...' : `Ghi danh • ${formatVnd(cost, true)}`}
                </button>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
