import { GraduationCap, Heart, Megaphone } from 'lucide-react';
import { useState } from 'react';
import type { CourseId, Lifestyle } from '../../types/expansion';
import type { GameState } from '../../types/game';
import { SubTabs } from '../ui/SubTabs';
import { EducationPanel } from './life/EducationPanel';
import { FamilyPanel } from './life/FamilyPanel';
import { SocialFeedPanel } from './life/SocialFeedPanel';

type LifeTab = 'education' | 'family' | 'social';

interface LifeHubPanelProps {
  state: GameState;
  onEnroll: (id: CourseId) => void;
  onAdvanceRelationship: () => void;
  onHaveChild: () => void;
  onLifestyle: (lifestyle: Lifestyle) => void;
  onSendAbroad: (childId: string) => void;
  onPost: (text: string) => void;
  onCharity: () => void;
}

/** Tab Đời sống: Giáo dục · Gia đình · Mạng xã hội. */
export function LifeHubPanel(props: LifeHubPanelProps) {
  const [tab, setTab] = useState<LifeTab>('education');
  const { state } = props;
  return (
    <>
      <SubTabs
        active={tab}
        onChange={setTab}
        tabs={[
          { id: 'education', label: 'Giáo dục', icon: GraduationCap },
          { id: 'family', label: 'Gia đình', icon: Heart },
          { id: 'social', label: 'Mạng xã hội', icon: Megaphone },
        ]}
      />
      {tab === 'education' && <EducationPanel state={state} onEnroll={props.onEnroll} />}
      {tab === 'family' && (
        <FamilyPanel
          state={state}
          onAdvance={props.onAdvanceRelationship}
          onHaveChild={props.onHaveChild}
          onLifestyle={props.onLifestyle}
          onSendAbroad={props.onSendAbroad}
        />
      )}
      {tab === 'social' && <SocialFeedPanel state={state} onPost={props.onPost} onCharity={props.onCharity} />}
    </>
  );
}
