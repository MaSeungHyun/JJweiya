import {
  Camera,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  ExternalLink,
  Footprints,
  GripVertical,
  Image,
  LocateFixed,
  MapPin,
  Pencil,
  Plus,
  Search,
  Settings,
  Share2,
  Star,
  Trash2,
  Utensils,
  X,
  Navigation,
  TrainFront,
  type LucideProps,
} from 'lucide-react'
import { cn } from '../lib/utils'

// 앱에서 쓰는 lucide 아이콘만 모아 이름으로 꺼내 쓴다. 새 아이콘은 여기에 추가.
const icons = {
  camera: Camera,
  check: Check,
  'chevron-left': ChevronLeft,
  'chevron-right': ChevronRight,
  clock: Clock,
  'external-link': ExternalLink,
  footprints: Footprints,
  grip: GripVertical,
  image: Image,
  'locate-fixed': LocateFixed,
  'map-pin': MapPin,
  pencil: Pencil,
  plus: Plus,
  search: Search,
  settings: Settings,
  share: Share2,
  star: Star,
  trash: Trash2,
  utensils: Utensils,
  x: X,
  navigation: Navigation,
  'train-front': TrainFront,
}

export type IconName = keyof typeof icons

type Props = Omit<LucideProps, 'ref'> & { name: IconName }

export function Icon({ name, className, strokeWidth = 1.75, ...props }: Props) {
  const Component = icons[name]
  return (
    <Component
      aria-hidden
      strokeWidth={strokeWidth}
      className={cn('size-5 shrink-0', className)}
      {...props}
    />
  )
}
