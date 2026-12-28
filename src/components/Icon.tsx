import {
  ArrowLeft,
  Calendar,
  Camera,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Copy,
  ExternalLink,
  Flame,
  Footprints,
  Globe,
  GripVertical,
  Image,
  Link2,
  LocateFixed,
  LogOut,
  Map,
  Menu,
  MapPin,
  Navigation,
  Pencil,
  Plus,
  Search,
  Settings,
  ShoppingBag,
  Share2,
  Shield,
  Star,
  TrainFront,
  Trash2,
  User,
  Users,
  Utensils,
  X,
  type LucideProps,
} from 'lucide-react'
import { cn } from '../lib/utils'

// 앱에서 쓰는 lucide 아이콘만 모아 이름으로 꺼내 쓴다. 새 아이콘은 여기에 추가.
const icons = {
  'arrow-left': ArrowLeft,
  calendar: Calendar,
  camera: Camera,
  check: Check,
  'chevron-left': ChevronLeft,
  'chevron-right': ChevronRight,
  clock: Clock,
  copy: Copy,
  'external-link': ExternalLink,
  flame: Flame,
  footprints: Footprints,
  globe: Globe,
  grip: GripVertical,
  image: Image,
  link: Link2,
  'locate-fixed': LocateFixed,
  'log-out': LogOut,
  map: Map,
  menu: Menu,
  'map-pin': MapPin,
  navigation: Navigation,
  pencil: Pencil,
  plus: Plus,
  search: Search,
  settings: Settings,
  'shopping-bag': ShoppingBag,
  share: Share2,
  shield: Shield,
  star: Star,
  'train-front': TrainFront,
  trash: Trash2,
  user: User,
  users: Users,
  utensils: Utensils,
  x: X,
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
