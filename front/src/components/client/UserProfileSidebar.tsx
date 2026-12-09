import React from 'react';
import { Link } from 'react-router-dom';

interface UserProfileSidebarProps {
  activeSection: string;
  setActiveSection: (section: string) => void;
}

const menuItems = [
  { id: 'profile', label: 'Mi Perfil', icon: 'M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z' },
  { id: 'location', label: 'Ubicación', icon: 'M12 11c1.104 0 2-.896 2-2s-.896-2-2-2-2 .896-2 2 .896 2 2 2z M12 2C8.134 2 5 5.134 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.866-3.134-7-7-7z' },
  { id: 'security', label: 'Seguridad y Privacidad', icon: 'M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z' },
  { id: 'settings', label: 'Configuración', icon: 'M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.827 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.827 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.827-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.827-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z' },
];

const shortcuts = [
  { to: '/customer/subscriptions', label: 'Mis suscripciones' },
  { to: '/customer/orders', label: 'Mis pedidos' },
  { to: '/customer/wishlist', label: 'Mis favoritos' },
  { to: '/customer/reviews', label: 'Mis reseñas' },
  { to: '/customer/notifications', label: 'Notificaciones' },
];

const UserProfileSidebar: React.FC<UserProfileSidebarProps> = ({ activeSection, setActiveSection }) => {
  return (
    <div className="space-y-4 lg:sticky lg:top-24">
      <nav aria-label="Secciones de la cuenta" className="rounded-3xl bg-white p-4 shadow-aurora ring-1 ring-aurora-navy/5">
        <p className="mb-3 px-3 font-display text-xl font-medium text-aurora-navy">Mi cuenta</p>
        <ul className="space-y-1.5">
          {menuItems.map((item) => (
            <li key={item.id}>
              <button
                type="button"
                onClick={() => setActiveSection(item.id)}
                aria-current={activeSection === item.id ? 'page' : undefined}
                className={`flex min-h-[44px] w-full items-center gap-3 rounded-2xl p-3 text-left text-sm font-semibold transition-all duration-200 ${
                  activeSection === item.id
                    ? 'bg-aurora-terracotta text-white shadow-aurora-sm'
                    : 'text-aurora-navy/70 hover:bg-aurora-cream hover:text-aurora-terracotta'
                }`}
              >
                <svg className="h-5 w-5 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d={item.icon} />
                </svg>
                {item.label}
              </button>
            </li>
          ))}
        </ul>
      </nav>

      <nav aria-label="Accesos rápidos" className="rounded-3xl bg-white p-4 shadow-aurora-sm ring-1 ring-aurora-navy/5">
        <p className="mb-2 px-3 text-xs font-bold uppercase tracking-wide text-aurora-navy/45">Accesos rápidos</p>
        <ul>
          {shortcuts.map((item) => (
            <li key={item.to}>
              <Link
                to={item.to}
                className="flex min-h-[44px] items-center justify-between rounded-2xl px-3 text-sm font-semibold text-aurora-navy/70 transition-colors hover:bg-aurora-cream hover:text-aurora-terracotta"
              >
                {item.label}
                <svg className="h-4 w-4 text-aurora-navy/30" fill="none" stroke="currentColor" strokeWidth={2.4} viewBox="0 0 24 24" aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M8.25 4.5l7.5 7.5-7.5 7.5" />
                </svg>
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
};

export default UserProfileSidebar;