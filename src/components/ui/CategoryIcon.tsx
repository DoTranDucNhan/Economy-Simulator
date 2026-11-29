import {
  Coffee,
  Dumbbell,
  GraduationCap,
  Hospital,
  Hotel,
  Landmark,
  Scissors,
  ShoppingBag,
  ShoppingBasket,
  Soup,
  Store,
  Trees,
  UtensilsCrossed,
  type LucideIcon,
} from 'lucide-react';
import { CATEGORIES, TIER_STYLES } from '../../config/balance';
import type { PoiCategory } from '../../types/game';

export const CATEGORY_ICONS: Record<PoiCategory, LucideIcon> = {
  cafe: Coffee,
  eatery: Soup,
  grocery: ShoppingBasket,
  service: Scissors,
  restaurant: UtensilsCrossed,
  minimart: Store,
  gym: Dumbbell,
  hotel: Hotel,
  school: GraduationCap,
  hospital: Hospital,
  mall: ShoppingBag,
  park: Trees,
  landmark: Landmark,
};

interface CategoryIconProps {
  category: PoiCategory;
  size?: 'sm' | 'md' | 'lg';
}

const SIZES = {
  sm: { box: 'h-8 w-8 rounded-lg', icon: 16 },
  md: { box: 'h-10 w-10 rounded-xl', icon: 20 },
  lg: { box: 'h-14 w-14 rounded-2xl', icon: 28 },
};

export function CategoryIcon({ category, size = 'md' }: CategoryIconProps) {
  const Icon = CATEGORY_ICONS[category];
  const { color } = TIER_STYLES[CATEGORIES[category].tier];
  const { box, icon } = SIZES[size];
  return (
    <div className={`grid shrink-0 place-items-center ${box}`} style={{ backgroundColor: `${color}26`, color }}>
      <Icon size={icon} strokeWidth={2.2} />
    </div>
  );
}
