import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../api/config';
import AuthLayout from '../components/common/AuthLayout';
import { getErrorMessage } from '../utils/format';

const ForgotPasswordPage: React.FC = () => {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (loading) return;
    const cleanEmail = email.trim();
    if (!cleanEmail) {
      setError('Ingresá tu email.');
      return;
    }
    setError('');
    setLoading(true);
    try {
      await api.post('/auth/forgot-password', { email: cleanEmail });
      setSent(true);
    } catch (err: any) {
      if (err?.response?.status === 429) {
        setError('Hiciste demasiados pedidos. Esperá un minuto e intentá de nuevo.');
      } else {
        setError(getErrorMessage(err, 'No pudimos procesar el pedido. Intentá de nuevo.'));
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthLayout
      panelEyebrow="Recuperá tu acceso"
      panelTitle="Volvé a entrar en un par de minutos"
      panelText="Te enviamos un enlace seguro a tu email para que elijas una contraseña nueva."
      points={[
        'El enlace vence en 1 hora',
        'Solo se puede usar una vez',
        'Tu contraseña actual sigue igual hasta que la cambies',
      ]}
    >
      <div className="rounded-3xl bg-white p-8 shadow-aurora ring-1 ring-aurora-navy/5 sm:p-10">
        {sent ? (
          <div role="status">
            <img src="/aurabox-mark.svg" alt="AuraBox" className="mb-5 h-12 w-12 rounded-xl lg:hidden" />
            <h1 className="font-display text-4xl font-medium text-aurora-navy">Revisá tu email</h1>
            <p className="mt-3 text-sm text-aurora-navy/70">
              Si <strong>{email.trim()}</strong> está registrado, te enviamos un enlace para restablecer tu contraseña. Vence en 1 hora.
            </p>
            <p className="mt-3 text-sm text-aurora-navy/60">Si no lo ves, mirá en spam o correo no deseado.</p>
            <Link to="/login" className="btn-primary btn-shine mt-8 w-full">
              Volver a iniciar sesión
            </Link>
            <button
              type="button"
              onClick={() => {
                setSent(false);
                setEmail('');
              }}
              className="mt-4 w-full text-center text-sm font-semibold text-aurora-terracotta hover:text-aurora-terracottaDark"
            >
              Usar otro email
            </button>
          </div>
        ) : (
          <>
            <div className="mb-8">
              <img src="/aurabox-mark.svg" alt="AuraBox" className="mb-5 h-12 w-12 rounded-xl lg:hidden" />
              <h1 className="font-display text-4xl font-medium text-aurora-navy">Recuperá tu contraseña</h1>
              <p className="mt-2 text-sm text-aurora-navy/60">
                Ingresá el email de tu cuenta y te enviamos un enlace para elegir una nueva.
              </p>
            </div>

            <form className="space-y-5" onSubmit={handleSubmit} noValidate>
              <div>
                <label htmlFor="forgot-email" className="mb-1 block text-sm font-medium text-aurora-navy/70">
                  Email
                </label>
                <input
                  id="forgot-email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  required
                  className="input-aurora"
                  placeholder="tu@email.com"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                />
              </div>

              {error && (
                <p role="alert" className="rounded-lg border border-red-100 bg-red-50 px-3 py-2 text-center text-sm text-red-600">
                  {error}
                </p>
              )}

              <button type="submit" disabled={loading} className="btn-primary btn-shine w-full disabled:opacity-60">
                {loading ? 'Enviando...' : 'Enviar enlace'}
              </button>

              <p className="text-center text-sm text-aurora-navy/60">
                ¿Te acordaste?{' '}
                <Link to="/login" className="font-semibold text-aurora-terracotta hover:text-aurora-terracottaDark">
                  Iniciá sesión
                </Link>
              </p>
            </form>
          </>
        )}
      </div>
    </AuthLayout>
  );
};

export default ForgotPasswordPage;