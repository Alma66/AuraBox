import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../../api/config';
import AuthHero from '../../components/native/AuthHero';
import { getErrorMessage } from '../../utils/format';
import { tapFeedback } from '../../utils/native';

const NativeForgotPasswordPage: React.FC = () => {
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
    tapFeedback();
    setError('');
    setLoading(true);
    try {
      await api.post('/auth/forgot-password', { email: cleanEmail });
      setSent(true);
    } catch (err: any) {
      if (err?.response?.status === 429) {
        setError('Demasiados pedidos. Esperá un minuto e intentá de nuevo.');
      } else {
        setError(getErrorMessage(err, 'No pudimos procesar el pedido. Intentá de nuevo.'));
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="bg-aurora-cream">
      <AuthHero title="Recuperá tu contraseña" subtitle="Te enviamos un enlace a tu email." />

      <div className="relative -mt-8 rounded-t-[2rem] bg-aurora-cream px-4 pb-10 pt-6">
        {sent ? (
          <div role="status" className="space-y-4">
            <p className="rounded-2xl bg-green-50 px-4 py-3 text-sm text-green-800 ring-1 ring-green-200">
              Si <strong>{email.trim()}</strong> está registrado, te enviamos un enlace para restablecer tu contraseña. Vence en 1 hora.
            </p>
            <p className="text-sm text-aurora-navy/70">
              Abrí el email y tocá el botón: la nueva contraseña se elige en el navegador. Cuando termines, volvé a la app e iniciá sesión.
            </p>
            <p className="text-sm text-aurora-navy/60">Si no lo ves, revisá spam o correo no deseado.</p>
            <Link to="/login" onClick={() => tapFeedback()} className="btn-primary min-h-[52px] w-full !text-base">
              Volver a iniciar sesión
            </Link>
            <button
              type="button"
              onClick={() => {
                setSent(false);
                setEmail('');
              }}
              className="block min-h-[44px] w-full text-center text-sm font-semibold text-aurora-terracotta"
            >
              Usar otro email
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            <div>
              <label htmlFor="forgot-email" className="mb-1 block text-sm font-bold text-aurora-navy">
                Email de tu cuenta
              </label>
              <input
                id="forgot-email"
                type="email"
                inputMode="email"
                autoComplete="email"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                enterKeyHint="send"
                placeholder="tu@email.com"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                className="input-aurora !py-3.5 !text-base"
              />
            </div>

            {error && (
              <p role="alert" className="rounded-2xl bg-red-50 px-4 py-3 text-sm text-red-700 ring-1 ring-red-200">
                {error}
              </p>
            )}

            <button type="submit" disabled={loading} className="btn-primary min-h-[52px] w-full !text-base disabled:opacity-60">
              {loading ? 'Enviando…' : 'Enviar enlace'}
            </button>

            <Link to="/login" className="block min-h-[44px] pt-3 text-center text-sm font-semibold text-aurora-navy/60">
              Volver a iniciar sesión
            </Link>
          </form>
        )}
      </div>
    </div>
  );
};

export default NativeForgotPasswordPage;