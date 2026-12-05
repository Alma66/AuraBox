import type { IconName } from '../components/entrepreneur/layout/Icon';

export interface AdminSection {
  id: string;
  label: string;
  icon: IconName;
  to: string;
}

export const ADMIN_SECTIONS: AdminSection[] = [
  { id: 'dashboard', label: 'Resumen', icon: 'dashboard', to: '/admin/dashboard' },
  { id: 'clubs', label: 'Clubes', icon: 'club', to: '/admin/clubs' },
  { id: 'licenses', label: 'Matrículas', icon: 'inventory', to: '/admin/licenses' },
  { id: 'users', label: 'Usuarios', icon: 'users', to: '/admin/users' },
  { id: 'payments', label: 'Pagos', icon: 'finance', to: '/admin/payments' },
  { id: 'reviews', label: 'Reseñas', icon: 'community', to: '/admin/reviews' },
  { id: 'inbox', label: 'Bandeja', icon: 'marketing', to: '/admin/inbox' },
  { id: 'content', label: 'Contenido', icon: 'plans', to: '/admin/content' },
  { id: 'catalogs', label: 'Catálogos', icon: 'inventory', to: '/admin/catalogs' },
  { id: 'rules', label: 'Reglas', icon: 'settings', to: '/admin/rules' },
  { id: 'admins', label: 'Admins', icon: 'user', to: '/admin/admins' },
  { id: 'audit', label: 'Auditoría', icon: 'analytics', to: '/admin/audit' },
];

export const resolveAdminSection = (pathname: string) =>
  ADMIN_SECTIONS.find((section) => pathname === section.to || pathname.startsWith(`${section.to}/`)) ?? null;