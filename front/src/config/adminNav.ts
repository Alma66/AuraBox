import {
  BadgeCheck,
  CreditCard,
  History,
  Image,
  Inbox,
  LayoutDashboard,
  ScrollText,
  ShieldCheck,
  Star,
  Store,
  Tags,
  Users,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';

export interface AdminSection {
  id: string;
  label: string;
  icon: LucideIcon;
  to: string;
}

export const ADMIN_SECTIONS: AdminSection[] = [
  { id: 'dashboard', label: 'Resumen', icon: LayoutDashboard, to: '/admin/dashboard' },
  { id: 'clubs', label: 'Clubes', icon: Store, to: '/admin/clubs' },
  { id: 'licenses', label: 'Matrículas', icon: BadgeCheck, to: '/admin/licenses' },
  { id: 'users', label: 'Usuarios', icon: Users, to: '/admin/users' },
  { id: 'payments', label: 'Pagos', icon: CreditCard, to: '/admin/payments' },
  { id: 'reviews', label: 'Reseñas', icon: Star, to: '/admin/reviews' },
  { id: 'inbox', label: 'Bandeja', icon: Inbox, to: '/admin/inbox' },
  { id: 'content', label: 'Contenido', icon: Image, to: '/admin/content' },
  { id: 'catalogs', label: 'Catálogos', icon: Tags, to: '/admin/catalogs' },
  { id: 'rules', label: 'Reglas', icon: ScrollText, to: '/admin/rules' },
  { id: 'admins', label: 'Admins', icon: ShieldCheck, to: '/admin/admins' },
  { id: 'audit', label: 'Auditoría', icon: History, to: '/admin/audit' },
];

export const resolveAdminSection = (pathname: string) =>
  ADMIN_SECTIONS.find((section) => pathname === section.to || pathname.startsWith(`${section.to}/`)) ?? null;