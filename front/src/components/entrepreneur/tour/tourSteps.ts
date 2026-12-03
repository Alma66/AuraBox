export interface TourStep {
  id: string;
  title: string;
  body: string;
  target?: string;
  advance: 'next' | 'route';
  route?: (clubId: string) => string;
  match?: (pathname: string, clubId: string) => boolean;
}

const base = (clubId: string) => `/entrepreneur/club/${clubId}`;

const underClub = (segment: string) => (pathname: string, clubId: string) => {
  const path = `${base(clubId)}/${segment}`;
  return pathname === path || pathname.startsWith(`${path}/`);
};

const goTo = (segment: string) => (clubId: string) => `${base(clubId)}/${segment}`;

interface SectionTour {
  id: string;
  segment: string;
  navLabel: string;
  goBody: string;
  title: string;
  body: string;
  target?: string;
}

const SECTION_TOURS: SectionTour[] = [
  {
    id: 'my-club',
    segment: 'my-club',
    navLabel: 'Mi club',
    goBody: 'Tocá Mi club. Es tu vitrina: lo primero que ven los clientes antes de suscribirse.',
    title: 'Mi club: tu vitrina',
    body: 'Tiene tres pestañas. Perfil: nombre, eslogan, logo y redes sociales. Historia: contá cómo nació tu club. Multimedia: fotos y videos. Cuanto más completo y cuidado, más confianza genera.',
    target: 'page-tabs',
  },
  {
    id: 'plans',
    segment: 'plans',
    navLabel: 'Planes y cajas',
    goBody: 'Tocá Planes y cajas. Acá creás lo que vendés.',
    title: 'Planes y cajas',
    body: 'Un plan es una caja con nombre, precio y frecuencia de entrega (mensual, trimestral, anual y más). Podés sumar descuentos por pagar con transferencia o en efectivo, y desactivar un plan sin perder a quienes ya están suscriptos.',
  },
  {
    id: 'customers',
    segment: 'customers',
    navLabel: 'Clientes',
    goBody: 'Tocá Clientes. Acá ves quién se suscribió y cómo viene cada suscripción.',
    title: 'Clientes y suscripciones',
    body: 'En Suscripciones ves cada una con su estado: Activa, Pago pendiente, Pausada, Cancelada o Finalizada, y desde ahí podés gestionarla. En Directorio está la lista de todas las personas, con buscador.',
    target: 'page-tabs',
  },
  {
    id: 'shipments',
    segment: 'shipments',
    navLabel: 'Envíos',
    goBody: 'Tocá Envíos. Acá organizás las entregas de cada mes.',
    title: 'Envíos',
    body: 'En Por asignar están las cajas del mes que todavía no tienen quién las entregue: elegís empresa de envío o reparto propio. En Envíos ves el estado de cada una. El botón Riders y empresas sirve para cargar cómo entregás.',
    target: 'page-tabs',
  },
  {
    id: 'inventory',
    segment: 'inventory',
    navLabel: 'Inventario',
    goBody: 'Tocá Inventario. Es tu depósito y tus compras.',
    title: 'Inventario',
    body: 'Cuatro pestañas: Stock e insumos (lo que tenés para armar las cajas), Proveedores (a quién le comprás), Pedidos (tus compras) y Categorías. El orden que mejor funciona es Categorías, Proveedores, Stock e insumos y por último Pedidos.',
    target: 'page-tabs',
  },
  {
    id: 'finance',
    segment: 'finance',
    navLabel: 'Finanzas',
    goBody: 'Tocá Finanzas. Acá llevás lo que entra y lo que sale.',
    title: 'Finanzas',
    body: 'En Caja y movimientos anotás ingresos y gastos, como el alquiler del local. En Costos y rentabilidad ves cuánto ganás de verdad por cada suscripción, después de comisión, envío e insumos.',
    target: 'page-tabs',
  },
  {
    id: 'marketing',
    segment: 'marketing',
    navLabel: 'Marketing',
    goBody: 'Tocá Marketing. Acá hacés crecer tu club.',
    title: 'Marketing',
    body: 'Promociones: descuentos, combos, cupones y envío gratis. Newsletters: emails para quienes aceptaron recibir novedades, con plantillas y métricas.',
    target: 'page-tabs',
  },
  {
    id: 'community',
    segment: 'community',
    navLabel: 'Comunidad',
    goBody: 'Tocá Comunidad. Acá hablás con tus clientes.',
    title: 'Comunidad',
    body: 'Atención post-venta: las consultas de tus clientes, que podés responder, cerrar o automatizar con mensajes automáticos. Reseñas: las opiniones sobre tu club, que podés moderar con palabras filtro.',
    target: 'page-tabs',
  },
  {
    id: 'analytics',
    segment: 'analytics',
    navLabel: 'Analítica',
    goBody: 'Tocá Analítica. Acá ves los números de tu club.',
    title: 'Analítica',
    body: 'Estadísticas resume cómo viene el club. Ventas muestra pagos, métodos de pago y proyecciones. Feedback junta tu rating, las altas y bajas de suscriptores y lo que dicen tus clientes. Sirve para decidir con datos.',
    target: 'page-tabs',
  },
  {
    id: 'settings',
    segment: 'settings',
    navLabel: 'Configuración',
    goBody: 'Tocá Configuración. Acá dejás el club listo para operar.',
    title: 'Configuración',
    body: 'Cobros: qué medios de pago aceptás y tus datos para transferencias. Cumplimiento: la documentación que revisa un administrador para aprobar tu club. También están Ajustes, Legal y Equipo.',
    target: 'page-tabs',
  },
];

const sectionSteps = (section: SectionTour): TourStep[] => [
  {
    id: `go-${section.id}`,
    title: section.navLabel,
    body: section.goBody,
    target: `nav-${section.id}`,
    advance: 'route',
    route: goTo(section.segment),
    match: underClub(section.segment),
  },
  {
    id: section.id,
    title: section.title,
    body: section.body,
    target: section.target,
    advance: 'next',
    route: goTo(section.segment),
    match: underClub(section.segment),
  },
];

export const TOUR_STEPS: TourStep[] = [
  {
    id: 'welcome',
    title: '¡Te damos la bienvenida a tu panel!',
    body: 'Te muestro cada sección en pocos minutos. Podés frenar cuando quieras con Saltar tutorial y volver a verlo desde el menú de tu usuario.',
    advance: 'next',
  },
  {
    id: 'sidebar',
    title: 'Tu menú',
    body: 'Desde acá llegás a todas las secciones de tu club. Vamos a recorrerlas una por una.',
    target: 'sidebar',
    advance: 'next',
  },
  {
    id: 'dashboard',
    title: 'Resumen: tu pantalla de inicio',
    body: 'Arriba ves los números clave: suscripciones activas, ingreso mensual estimado, clientes y valoración. Más abajo, Requiere tu atención te muestra lo primero que conviene resolver.',
    advance: 'next',
    route: () => '/entrepreneur/dashboard',
    match: (pathname) => pathname === '/entrepreneur/dashboard',
  },
  ...SECTION_TOURS.flatMap(sectionSteps),
  {
    id: 'search',
    title: 'Buscador rápido',
    body: 'Con este botón, o con Ctrl + K, saltás a cualquier sección escribiendo su nombre.',
    target: 'search',
    advance: 'next',
  },
  {
    id: 'assistant',
    title: 'Tu asistente',
    body: 'Este botón abre el asistente. Preguntale lo que no entiendas del panel: conoce tu club y te dice qué te falta para empezar a vender.',
    target: 'assistant',
    advance: 'next',
  },
  {
    id: 'user-menu',
    title: 'Tu menú de usuario',
    body: 'Desde acá entrás a tu perfil y, cuando quieras, elegís Ver tutorial para repetir este recorrido.',
    target: 'user-menu',
    advance: 'next',
  },
  {
    id: 'finish',
    title: '¡Listo!',
    body: 'Un primer paso recomendado: andá a Configuración, pestaña Cumplimiento, y subí tu documentación para que aprueben tu club. Después configurá Cobros y creá tu primer plan.',
    advance: 'next',
  },
];