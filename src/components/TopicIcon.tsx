'use client';

import {
  BookOpen,
  Clock,
  Divide,
  Dot,
  Hash,
  Languages,
  Layers,
  ListOrdered,
  Minus,
  PenLine,
  Pencil,
  Percent,
  PieChart,
  Plus,
  PlusCircle,
  Scale,
  Shapes,
  Shuffle,
  Sparkles,
  TrendingUp,
  Variable,
  X,
} from 'lucide-react';

const ICON_MAP = {
  Shuffle,
  Clock,
  Shapes,
  Languages,
  PenLine,
  Hash,
  Pencil,
  Plus,
  Minus,
  X,
  Divide,
  Scale,
  TrendingUp,
  Layers,
  PieChart,
  Dot,
  PlusCircle,
  ListOrdered,
  Percent,
  Sparkles,
  Variable,
  BookOpen,
};

export function TopicIcon({ name, className = 'w-5 h-5' }: { name: string; className?: string }) {
  const Icon = ICON_MAP[name as keyof typeof ICON_MAP] ?? Sparkles;
  return <Icon className={className} />;
}
