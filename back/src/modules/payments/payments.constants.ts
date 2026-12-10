const rateFromEnv = (name: string, fallback: number) => {
  const raw = process.env[name];
  if (!raw) return fallback;
  const value = Number(raw);
  return Number.isFinite(value) && value >= 0 && value < 1 ? value : fallback;
};

export const COMMISSION_RATE = rateFromEnv('COMMISSION_RATE', 0.08);

export const GATEWAY_FEE_RATE = rateFromEnv('GATEWAY_FEE_RATE', 0.0761);

export const MIN_PLAN_PRICE = 200;

export const AUTO_CONFIRM_TRANSFERS = true;

export type PaymentMethodCode = 'mercadopago' | 'tarjeta' | 'transferencia' | 'efectivo';

export const PAYMENT_METHOD_CODES: PaymentMethodCode[] = ['mercadopago', 'tarjeta', 'transferencia', 'efectivo'];

export const PAYMENT_METHOD_KEYWORDS: Record<PaymentMethodCode, string> = {
  mercadopago: 'mercado',
  tarjeta: 'tarjeta',
  transferencia: 'transfer',
  efectivo: 'efectivo',
};

export const PAYMENT_METHOD_DEFAULT_NAMES: Record<PaymentMethodCode, string> = {
  mercadopago: 'Mercado Pago',
  tarjeta: 'Tarjeta de crédito/débito',
  transferencia: 'Transferencia bancaria',
  efectivo: 'Efectivo contra entrega',
};

export const codeFromMethodName = (name: string): PaymentMethodCode | null => {
  const lower = name.toLowerCase();
  const found = PAYMENT_METHOD_CODES.find((code) => lower.includes(PAYMENT_METHOD_KEYWORDS[code]));
  return found ?? null;
};

export const isGatewayMethod = (code: PaymentMethodCode | null | undefined) =>
  code === 'mercadopago' || code === 'tarjeta';

const roundMoney = (value: number) => Math.round(value * 100) / 100;

export const splitPayment = (input: {
  planAmount: number;
  totalAmount: number;
  code: PaymentMethodCode | null | undefined;
}) => {
  const commission = roundMoney(input.planAmount * COMMISSION_RATE);
  const gatewayFee = isGatewayMethod(input.code) ? roundMoney(input.totalAmount * GATEWAY_FEE_RATE) : 0;
  const clubAmount = roundMoney(input.totalAmount - commission - gatewayFee);
  return { commission, gatewayFee, clubAmount };
};