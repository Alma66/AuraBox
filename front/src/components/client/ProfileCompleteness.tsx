import React from 'react';
import { User } from '../../types/user';

export type CompletenessSection = string;

interface ProfileCompletenessProps {
  user: User;
  onNavigate: (section: CompletenessSection) => void;
  compact?: boolean;
  variant?: 'customer' | 'entrepreneur';
}

interface Item {
  label: string;
  done: boolean;
  section: CompletenessSection;
}

const hasText = (value: unknown): boolean => typeof value === 'string' && value.trim().length > 0;

const ProfileCompleteness: React.FC<ProfileCompletenessProps> = ({ user, onNavigate, compact = false, variant = 'customer' }) => {
  const isEntrepreneur = variant === 'entrepreneur';
  const businessItems: Item[] = isEntrepreneur
    ? [
        { label: 'CUIT / CUIL', done: hasText(user.cuitCuil), section: 'business-info' },
        { label: 'Descripción del negocio', done: hasText(user.bio), section: 'business-info' },
      ]
    : [];
  const items: Item[] = [
    { label: 'Nombre y apellido', done: hasText(user.firstName) && hasText(user.lastName), section: 'profile' },
    { label: 'Fecha de nacimiento', done: hasText(user.birthDate), section: 'profile' },
    { label: 'Género', done: hasText(user.gender), section: 'profile' },
    { label: 'Teléfono', done: hasText(user.phoneNumber), section: 'profile' },
    { label: 'Documento', done: Boolean(user.documentNumber), section: 'profile' },
    {
      label: isEntrepreneur ? 'Dirección' : 'Dirección de entrega',
      done: hasText(user.streetAddress || user.street) && hasText(user.city) && hasText(user.postalCode),
      section: 'location',
    },
    ...businessItems,
  ];
  const completed = items.filter((item) => item.done).length;
  const percent = Math.round((completed / items.length) * 100);
  const missing = items.filter((item) => !item.done);

  if (missing.length === 0) {
    return (
      <div
        className={`flex items-center gap-3 rounded-3xl bg-white shadow-aurora-sm ring-1 ring-aurora-navy/5 ${
          compact ? 'p-4' : 'p-5'
        }`}
      >
        <span
          aria-hidden="true"
          className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full bg-green-100 text-lg font-bold text-green-700"
        >
          ✓
        </span>
        <div>
          <p className="text-sm font-semibold text-aurora-navy">Tu perfil está completo</p>
          <p className="text-xs text-aurora-navy/60">
            {isEntrepreneur ? 'Tus datos y los de tu negocio están al día.' : 'Así podemos entregarte tus cajas sin demoras.'}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className={`rounded-3xl bg-white shadow-aurora-sm ring-1 ring-aurora-navy/5 ${compact ? 'p-4' : 'p-5'}`}>
      <div className="flex items-baseline justify-between gap-3">
        <p className="text-sm font-semibold text-aurora-navy">Completá tu perfil</p>
        <p className="text-sm font-bold text-aurora-terracotta">{percent}%</p>
      </div>
      <div
        role="progressbar"
        aria-valuenow={percent}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label="Avance del perfil"
        className="mt-2 h-2 overflow-hidden rounded-full bg-aurora-navy/10"
      >
        <div className="h-full rounded-full bg-aurora-terracotta transition-all duration-500" style={{ width: `${percent}%` }} />
      </div>
      <p className="mt-3 text-xs text-aurora-navy/60">Te falta:</p>
      <div className="mt-2 flex flex-wrap gap-2">
        {missing.map((item) => (
          <button
            key={item.label}
            type="button"
            onClick={() => onNavigate(item.section)}
            className="min-h-[36px] rounded-full border border-aurora-terracotta/40 bg-aurora-terracotta/5 px-3 text-xs font-semibold text-aurora-terracottaDark transition-colors hover:bg-aurora-terracotta/15 focus:outline-none focus-visible:ring-2 focus-visible:ring-aurora-terracotta"
          >
            + {item.label}
          </button>
        ))}
      </div>
    </div>
  );
};

export default ProfileCompleteness;