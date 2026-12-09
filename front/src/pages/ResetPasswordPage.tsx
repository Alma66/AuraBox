import React, { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import api from '../api/config';
import AuthLayout from '../components/common/AuthLayout';
import { getErrorMessage } from '../utils/format';

const TOKEN_PATTERN = /^[a-f0-9]{64}$/;

const RULES: { label: string; test: (value: string) => boolean }[] = [
  { label: 'Al menos 8 caracteres', test: (value) => value.length >= 8 },
  { label: 'Una mayúscula', test: (value) => /[A-Z]/.test(value) },
  { label: 'Una minúscula', test: (value) => /[a-z]/.test(value) },
  { label: 'Un número', test: (value) => /\d/.test(value) },
];

const ResetPasswordPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const token = searchParams.get('token') || '';
  const validToken = TOKEN_PATTERN.test(token);
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [linkFailed, setLinkFailed] = useState(false);

  const rulesOk = RULES.every((rule) => rule.test(password));
  const matches = password.length > 0 && password === confirm;

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (loading) return;
    if (!rulesOk) {
      setError('La contraseña no cumple los requisitos.');
      return;
    }
    if (!matches) {
      setError('Las contraseñas no coinciden.');
      return;
    }
    setError('');
    setLoading(true);
    try {
      await api.post('/auth/reset-password', { token, password });
      navigate('/login?reason=reset', { replace: true });
    } catch (err: any) {
      if (err?.response?.status === 429) {
        setError('Demasiados intentos. Esperá un minuto e intentá de nuevo.');
      } else {
        setError(getErrorMessage(err, 'No pudimos cambiar tu contraseña. Intentá de nuevo.'));
        if (err?.response?.status === 400) setLinkFailed(true);
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthLayout
      panelEyebrow="Casi listo"
      panelTitle="Elegí una contraseña nueva"
      panelText="Usá una contraseña que no uses en otros sitios. Después vas a poder iniciar sesión con ella."
      points={['Mínimo 8 caracteres', 'Con mayúscula, minúscula y número', 'El enlace se puede usar una sola vez']}
    >
      <div className="rounded-3xl bg-white p-8 shadow-aurora ring-1 ring-aurora-navy/5 sm:p-10">
        {!validToken ? (
          <div role="alert">
            <img src="/aurabox-mark.svg" alt="AuraBox" className="mb-5 h-12 w-12 rounded-xl lg:hidden" />
            <h1 className="font-display text-4xl font-medium text-aurora-navy">Enlace inválido</h1>
            <p className="mt-3 text-sm text-aurora-navy/70">
              Este enlace no es válido o ya venció. Pedí uno nuevo para restablecer tu contraseña.
            </p>
            <Link to="/forgot-password" className="btn-primary btn-shine mt-8 w-full">
              Pedir un enlace nuevo
            </Link>
          </div>
        ) : (
          <>
            <div className="mb-8">
              <img src="/aurabox-mark.svg" alt="AuraBox" className="mb-5 h-12 w-12 rounded-xl lg:hidden" />
              <h1 className="font-display text-4xl font-medium text-aurora-navy">Nueva contraseña</h1>
              <p className="mt-2 text-sm text-aurora-navy/60">Elegí la contraseña que vas a usar para entrar a AuraBox.</p>
            </div>

            <form className="space-y-5" onSubmit={handleSubmit} noValidate>
              <div>
                <label htmlFor="new-password" className="mb-1 block text-sm font-medium text-aurora-navy/70">
                  Nueva contraseña
                </label>
                <div className="relative">
                  <input
                    id="new-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    maxLength={72}
                    required
                    className="input-aurora pr-24"
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((value) => !value)}
                    aria-pressed={showPassword}
                    className="absolute inset-y-0 right-0 min-w-[80px] px-3 text-sm font-semibold text-aurora-terracotta"
                  >
                    {showPassword ? 'Ocultar' : 'Mostrar'}
                  </button>
                </div>
                <ul className="mt-3 grid grid-cols-2 gap-x-3 gap-y-1" aria-label="Requisitos de la contraseña">
                  {RULES.map((rule) => {
                    const ok = rule.test(password);
                    return (
                      <li key={rule.label} className={`flex items-center gap-2 text-xs ${ok ? 'text-green-700' : 'text-aurora-navy/50'}`}>
                        <span aria-hidden="true">{ok ? '✓' : '○'}</span>
                        {rule.label}
                      </li>
                    );
                  })}
                </ul>
              </div>

              <div>
                <label htmlFor="confirm-password" className="mb-1 block text-sm font-medium text-aurora-navy/70">
                  Repetí la contraseña
                </label>
                <input
                  id="confirm-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  maxLength={72}
                  required
                  className="input-aurora"
                  value={confirm}
                  onChange={(event) => setConfirm(event.target.value)}
                />
                {confirm.length > 0 && !matches && <p className="mt-1 text-xs text-red-600">Las contraseñas no coinciden.</p>}
              </div>

              {error && (
                <p role="alert" className="rounded-lg border border-red-100 bg-red-50 px-3 py-2 text-center text-sm text-red-600">
                  {error}
                </p>
              )}

              {linkFailed && (
                <p className="text-center text-sm text-aurora-navy/60">
                  <Link to="/forgot-password" className="font-semibold text-aurora-terracotta hover:text-aurora-terracottaDark">
                    Pedir un enlace nuevo
                  </Link>
                </p>
              )}

              <button type="submit" disabled={loading} className="btn-primary btn-shine w-full disabled:opacity-60">
                {loading ? 'Guardando...' : 'Guardar contraseña'}
              </button>
            </form>
          </>
        )}
      </div>
    </AuthLayout>
  );
};

export default ResetPasswordPage;