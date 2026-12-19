import React from 'react';
import SimpleTabsPage from '../../../components/entrepreneur/layout/SimpleTabsPage';
import FinancialMovementsPage from './finance/FinancialMovementsPage';
import ProfitabilityPage from './finance/ProfitabilityPage';

const FinancePage: React.FC = () => (
  <SimpleTabsPage
    label="Finanzas"
    tabs={[
      { id: 'movements', label: 'Caja y movimientos', element: <FinancialMovementsPage />, hint: 'Acá ves la plata que entra (ingresos) y la que sale (egresos) de tu club. “Balance neto” es lo que te queda: ingresos menos egresos. Los cobros de suscripciones se cargan solos; los gastos propios los agregás vos como movimiento manual.' },
      { id: 'profitability', label: 'Costos y rentabilidad', element: <ProfitabilityPage />, hint: 'Te muestra cuánto ganás realmente por cada plan, después de descontar la comisión de AuraBox, el costo de la pasarela de pago, los envíos y los insumos. “Margen” es lo que te queda de cada $100 que cobrás.' },
    ]}
  />
);

export default FinancePage;