import {
  createElement,
  type IconNode,
  Plus,
  CirclePlus,
  Minus,
  Image,
  LayoutGrid,
  Type,
  Layers,
  GripVertical,
  Palette,
  Undo2,
  Redo2,
  Eye,
  Download,
  Magnet,
  Maximize,
  Scan,
  Hand,
  MousePointer2,
  Trash2,
  Copy,
  SlidersHorizontal,
  X,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Images,
  LockKeyhole,
  Pencil,
  BringToFront,
  SendToBack,
  AlignLeft,
  AlignCenter,
  AlignRight,
  FilePlus2,
  Share2,
  Sticker,
  Replace,
  Music,
  Volume2,
  VolumeX,
  Play,
  EyeOff,
  Lock,
  Unlock,
  FlipHorizontal2,
  FlipVertical2,
} from 'lucide';
const icons = {
  Plus,
  CirclePlus,
  Minus,
  Image,
  LayoutGrid,
  Type,
  Layers,
  GripVertical,
  Palette,
  Undo2,
  Redo2,
  Eye,
  Download,
  Magnet,
  Maximize,
  Scan,
  Hand,
  MousePointer2,
  Trash2,
  Copy,
  SlidersHorizontal,
  X,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Images,
  LockKeyhole,
  Pencil,
  BringToFront,
  SendToBack,
  AlignLeft,
  AlignCenter,
  AlignRight,
  FilePlus2,
  Share2,
  Sticker,
  Replace,
  Music,
  Volume2,
  VolumeX,
  Play,
  EyeOff,
  Lock,
  Unlock,
  FlipHorizontal2,
  FlipVertical2,
} satisfies Record<string, IconNode>;
export type Icon = keyof typeof icons;
export const iconNode = (name: Icon, strokeWidth = 1.8) =>
  createElement(icons[name], { 'aria-hidden': 'true', 'stroke-width': strokeWidth });
export const get = <T extends HTMLElement = HTMLElement>(id: string) =>
  document.getElementById(id) as T;
export function decorate(root: ParentNode = document) {
  root.querySelectorAll<HTMLElement>('[data-icon]').forEach((el) => {
    const icon = createElement(icons[el.dataset.icon as Icon], {
      'aria-hidden': 'true',
      'stroke-width': 1.8,
    });
    el.replaceWith(icon);
  });
}
export function button(label: string, icon: Icon | undefined, click: () => void, iconOnly = false) {
  const b = document.createElement('button');
  b.title = label;
  b.setAttribute('aria-label', label);
  if (icon) b.append(createElement(icons[icon], { 'aria-hidden': 'true', 'stroke-width': 1.8 }));
  if (!iconOnly) b.append(label);
  b.onclick = click;
  return b;
}
let timeout: number;
export function toast(message: string) {
  const el = get('toast');
  el.textContent = message;
  el.hidden = false;
  clearTimeout(timeout);
  timeout = window.setTimeout(() => (el.hidden = true), 3600);
}
