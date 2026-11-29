import { useState, type ReactNode } from 'react';
import { SubTabs, type SubTab } from '../ui/SubTabs';

interface TabbedHubProps<T extends string> {
  tabs: (SubTab<T> & { content: ReactNode })[];
}

/** Khung mục lớn trên Dock gồm nhiều tab con (dùng cho Tài sản & Tài chính). */
export function TabbedHub<T extends string>({ tabs }: TabbedHubProps<T>) {
  const [active, setActive] = useState<T>(tabs[0].id);
  const current = tabs.find((tab) => tab.id === active) ?? tabs[0];
  return (
    <>
      <SubTabs tabs={tabs} active={current.id} onChange={setActive} />
      {current.content}
    </>
  );
}
