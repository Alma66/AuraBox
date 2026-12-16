import { KnowledgeTopic } from './retrieval';

export const ENTREPRENEUR_TOPICS: KnowledgeTopic[] = [
  {
    id: 'primeros-pasos',
    title: 'Primeros pasos para poner el club en marcha',
    keywords: ['empezar', 'empiezo', 'primeros pasos', 'por donde', 'que hago primero', 'que me falta', 'arrancar', 'comenzar', 'nuevo en'],
    paths: ['/dashboard'],
    body: `Orden recomendado, de lo básico a lo opcional:
1. Completá tu cuenta: Mi perfil (menú de tu nombre), pestañas Mi perfil, Negocio y Ubicación.
2. Dejá lindo Mi club: Perfil (logo, eslogan, redes), Historia y Multimedia (fotos). Es lo que ven los clientes antes de suscribirse.
3. Subí tu documentación en Configuración, pestaña Cumplimiento. Hasta que un administrador la revise y apruebe el club, no podés operar con normalidad.
4. Configurá cómo cobrás en Configuración, pestaña Cobros: medios de pago aceptados y datos para transferencias.
5. Creá tu primer plan en Planes y cajas.
6. Cargá cómo entregás: en Envíos, botón Riders y empresas.
7. Opcional pero muy útil: Inventario y Finanzas, para saber cuánto te cuesta armar cada caja y cuánto ganás.
Si la persona pregunta qué le falta, mirá la sección ESTADO ACTUAL DE TU CLUB y PENDIENTES DETECTADOS.`,
  },
  {
    id: 'aprobacion-cumplimiento',
    title: 'Aprobación del club y documentación (Cumplimiento)',
    keywords: ['aprobacion', 'aprobar', 'aprobado', 'aprueban', 'cumplimiento', 'documentacion', 'documento', 'licencia', 'habilitacion', 'rechazad', 'vencid', 'verificacion', 'pendiente de aprobacion', 'suspendido'],
    paths: ['tab=compliance'],
    body: `Dónde: Configuración, pestaña Cumplimiento.
El club tiene un estado: Pendiente de aprobación (recién creado o esperando revisión), Aprobado (un administrador lo revisó y está todo en orden), Suspendido o Inactivo.
Cada documento que subís tiene su propio estado: Sin presentar (todavía no lo subiste), En revisión, Aprobada, Rechazada o Vencida.
Para subir un documento: elegís el archivo (PDF, JPG o PNG), cargás la fecha de emisión y la fecha de vencimiento y lo enviás. Después un administrador lo revisa.
Si un documento figura Rechazado, volvé a subirlo corregido. Si figura Vencido, subí la versión actualizada.
Importante: yo no puedo ver ni acelerar la revisión. Si pasó mucho tiempo, la persona puede escribir a [Contacto](/contact).`,
  },
  {
    id: 'mi-club',
    title: 'Mi club: perfil, historia y multimedia',
    keywords: ['mi club', 'perfil del club', 'logo', 'eslogan', 'slogan', 'historia', 'banner', 'foto', 'imagen', 'video', 'multimedia', 'redes sociales', 'instagram', 'vitrina', 'descripcion del club'],
    paths: ['/my-club'],
    body: `Dónde: menú lateral, Mi club. Tiene tres pestañas.
Perfil: nombre, eslogan, descripción corta, logo, contacto y redes sociales (Instagram, Facebook, TikTok, YouTube, sitio web y otras). También se ven datos como calificación, cantidad de planes y precio desde el cual se puede suscribir uno.
Historia: contá cómo nació el club y subí una imagen de historia. Una historia genuina genera confianza.
Multimedia: fotos y videos del club. Las imágenes tienen secciones (Logo, Banner, Historia y Equipo) y solo se muestran las que están activas.
Consejo práctico: usá fotos nítidas y reales de tus cajas. Es lo primero que mira una persona antes de suscribirse.`,
  },
  {
    id: 'planes-crear',
    title: 'Cómo crear y editar planes de suscripción',
    keywords: ['plan', 'planes', 'crear un plan', 'primer plan', 'precio', 'caja', 'suscripcion nueva', 'zonas de envio', 'que incluye', 'descuento por transferencia', 'descuento por efectivo', 'desactivar un plan', 'plan inactivo'],
    paths: ['/plans'],
    body: `Dónde: menú lateral, Planes y cajas.
Un plan es lo que el cliente compra: una caja con una frecuencia y un precio.
Campos del formulario:
- Nombre del plan (obligatorio), por ejemplo Caja Gourmet.
- Tu precio en pesos (obligatorio). Abajo se ve el precio total que verá el cliente.
- Descripción: contá qué hace especial a esa caja.
- Frecuencia: cada cuánto se entrega.
- Desc. Transferencia (%) y Desc. Efectivo (%): descuentos opcionales para quien paga por transferencia o en efectivo.
- Zonas de envío: dónde entregás (por ejemplo CABA, GBA, Interior).
- Qué incluye: lista de lo que trae la caja.
- Imagen del plan.
Se guarda con el botón Agregar (o el de guardar cuando editás).
Un plan inactivo deja de mostrarse a los clientes, pero las suscripciones que ya tiene se mantienen.`,
  },
  {
    id: 'planes-frecuencia',
    title: 'Frecuencias de entrega de un plan',
    keywords: ['frecuencia', 'mensual', 'bimestral', 'trimestral', 'semestral', 'anual', 'cuatrimestral', 'quinquemestral', 'unica vez', 'cada cuanto'],
    paths: [],
    body: `Las frecuencias disponibles son: Única vez (una sola caja), Mensual (una por mes), Bimestral (cada 2 meses), Trimestral (cada 3), Cuatrimestral (cada 4), Quinquemestral (cada 5), Semestral (cada 6) y Anual (una por año).
La frecuencia define cada cuánto se renueva la suscripción y cuándo toca el próximo envío. No des recomendaciones de negocio sobre cuál conviene; podés explicar qué implica cada una (por ejemplo, una frecuencia más espaciada significa menos envíos al año por cliente).`,
  },
  {
    id: 'cobros',
    title: 'Configurar cobros: medios de pago y datos bancarios',
    keywords: ['cobro', 'cobrar', 'medios de pago', 'metodo de pago', 'transferencia', 'cbu', 'alias', 'titular', 'mercado pago', 'efectivo', 'tarjeta', 'como me pagan'],
    paths: ['tab=billing'],
    body: `Dónde: Configuración, pestaña Cobros.
Medios de pago aceptados: elegís cuáles acepta tu club. Las opciones posibles son Mercado Pago, tarjeta de crédito o débito, transferencia bancaria y efectivo contra entrega.
Datos para transferencias: titular de la cuenta, CBU (22 dígitos) y alias. Son los que ve el cliente cuando elige pagar por transferencia.
Transferencia: la suscripción puede quedar con pago pendiente hasta que el club confirme que recibió el dinero.
Efectivo contra entrega: la suscripción queda activa y se cobra al entregar la caja; después el club registra el cobro.
Si aparece el aviso de cambios sin guardar, hay que guardar antes de salir.
Aviso: hoy AuraBox funciona como demostración y los pagos son simulados.`,
  },
  {
    id: 'clientes-suscripciones',
    title: 'Clientes y suscripciones: estados y cómo gestionarlas',
    keywords: ['cliente', 'clientes', 'suscripcion', 'suscripciones', 'suscriptor', 'estado de la suscripcion', 'pausar', 'pausada', 'cancelar', 'cancelada', 'activa', 'finalizada', 'gestionar', 'directorio', 'proximo pago', 'vencido'],
    paths: ['/customers'],
    body: `Dónde: menú lateral, Clientes. Dos pestañas.
Suscripciones: tabla con cada suscripción (cliente, plan, estado, fecha de inicio, próximo pago y monto). Arriba hay tarjetas con la cantidad por estado y el ingreso mensual estimado; tocar una tarjeta filtra la tabla. Se puede buscar, filtrar por estado y por plan, y ordenar por columna. Si el próximo pago ya pasó, aparece marcado como Vencido.
Estados: Activa (paga y recibe sus cajas), Pago pendiente (falta confirmar el cobro), Pausada (la frenó por un tiempo), Cancelada y Finalizada.
Gestionar: al tocar una suscripción se abre el detalle de la persona y desde ahí se puede cambiar el estado (por ejemplo pausar o cancelar), con un motivo opcional y una confirmación antes de aplicar.
Directorio: lista alfabética de todas las personas suscriptas, con buscador por nombre, email o ciudad, y cuántas suscripciones tiene cada una.
No tenés que atender nada urgente si no hay pagos pendientes ni vencidos.`,
  },
  {
    id: 'envios-asignar',
    title: 'Asignar los envíos del mes',
    keywords: ['asignar', 'asignacion', 'por asignar', 'sin asignar', 'envios del mes', 'enviar la caja', 'repartir', 'entregar', 'quien entrega'],
    paths: ['/shipments'],
    body: `Dónde: menú lateral, Envíos, pestaña Por asignar.
Ahí aparecen las cajas del mes que todavía no tienen quién las entregue. De cada una se ve la persona, el plan y la dirección.
Para asignar: elegí el método de envío (una empresa de envío o tu reparto propio). Si elegís reparto propio aparece un segundo selector para elegir el rider. Después tocá Asignar.
Si el cliente ya eligió una empresa de envío, se marca como Elegido por el cliente. Si usás otra, el costo de envío registrado va a ser el de la nueva.
Si todavía no tenés métodos de envío, aparece un aviso con un enlace para configurarlos ahora (botón Riders y empresas).
La pestaña muestra un número con la cantidad de envíos pendientes.`,
  },
  {
    id: 'envios-riders-empresas',
    title: 'Riders y empresas de envío',
    keywords: ['rider', 'riders', 'repartidor', 'empresa de envio', 'empresas de envio', 'correo', 'courier', 'costo por km', 'costo fijo', 'patente', 'moto', 'bicicleta', 'zonas cubiertas', 'costo de envio'],
    paths: ['/manage-riders'],
    body: `Dónde: menú lateral, Envíos, botón Riders y empresas (arriba a la derecha).
Un rider es un repartidor propio del club. Se carga con su tipo de vehículo (moto, auto, bicicleta o a pie), patente, zonas que cubre y costo por km.
Una empresa de envío es un servicio externo de correo o mensajería. Cada una puede tener un costo fijo por caja.
En el panel hay dos solapas: Mis riders y las empresas de envío. Lo que configurás ahí es lo que después aparece al asignar envíos y lo que puede elegir el cliente en el checkout.
Si el club tiene reparto propio, no se le cobra envío adicional al cliente.`,
  },
  {
    id: 'envios-lista',
    title: 'Lista de envíos, estados e historial',
    keywords: ['estado del envio', 'en camino', 'entregado', 'devuelto', 'problema con el envio', 'historial de envios', 'exportar envios', 'csv', 'ultimos 7 dias', 'seguimiento'],
    paths: ['tab=list'],
    body: `Dónde: Envíos, pestaña Envíos.
Muestra todos los envíos con fecha, cliente, dirección, contenido, estado, empresa de envío y rider.
Estados: Pendiente, Asignado, En camino, Entregado, Problema y Devuelto.
Arriba hay contadores (total, entregados, en curso y con problemas), filtros por estado y por fecha, y un botón Exportar a CSV para abrirlo en Excel.
Hay dos vistas: Últimos 7 días e Historial completo.`,
  },
  {
    id: 'inventario',
    title: 'Inventario: para qué sirve y por dónde empezar',
    keywords: ['inventario', 'deposito', 'insumos', 'insumo', 'materia prima', 'packaging', 'stock'],
    paths: ['/inventory'],
    body: `Dónde: menú lateral, Inventario. Cuatro pestañas: Stock e insumos, Proveedores, Pedidos y Categorías.
Sirve para llevar el control de lo que necesitás para armar las cajas (productos, cajas de cartón, cintas, etiquetas), saber a quién se lo comprás y cuánto gastás.
Si la persona no sabe por dónde empezar, el orden que mejor funciona es este:
1. Categorías: agrupá tus insumos (por ejemplo Packaging, Productos, Etiquetas).
2. Proveedores: cargá a quién le comprás y qué categorías te provee.
3. Stock e insumos: cargá cada insumo con su stock y su costo.
4. Pedidos: registrá las compras a proveedores a medida que las hacés.
No es obligatorio usarlo, pero alimenta Finanzas y la rentabilidad por suscripción.`,
  },
  {
    id: 'inventario-categorias',
    title: 'Categorías de insumos',
    keywords: ['categoria de insumos', 'categorias de insumos', 'crear categoria', 'categoria de insumo'],
    paths: ['tab=categories'],
    body: `Dónde: Inventario, pestaña Categorías.
Una categoría es un grupo para ordenar tus insumos y tus proveedores. Ejemplos: Packaging, Productos, Etiquetas, Cintas.
Para crear una: nombre de la categoría (obligatorio) y descripción (opcional).
Arriba se ve cuántas categorías tenés y cuál tiene más insumos. Se pueden buscar y eliminar.
Hacelas primero: para cargar un proveedor necesitás tener categorías creadas.`,
  },
  {
    id: 'inventario-proveedores',
    title: 'Proveedores: cómo organizarlos',
    keywords: ['proveedor', 'proveedores', 'organizar proveedores', 'a quien le compro', 'agregar proveedor', 'gasto total'],
    paths: ['tab=suppliers'],
    body: `Dónde: Inventario, pestaña Proveedores.
Un proveedor es la persona o empresa a la que le comprás lo que necesitás para armar tus cajas.
Para cargar uno: nombre de la empresa, datos de contacto (email, teléfono, dirección), notas y las categorías que provee. Antes tenés que crear las categorías en la pestaña Categorías; si no, el formulario te avisa.
La lista permite buscar por nombre, filtrar por categoría, ver activos e inactivos y ordenar por gasto total (cuánto le compraste a cada uno). Arriba se ven los proveedores totales y las categorías cubiertas.
Tip de organización: dejá en Notas condiciones útiles, como plazos de entrega o mínimos de compra.`,
  },
  {
    id: 'inventario-stock',
    title: 'Stock e insumos',
    keywords: ['stock e insumos', 'cargar insumo', 'agregar insumo', 'stock minimo', 'costo por unidad', 'valor total en stock', 'unidad'],
    paths: ['tab=stock'],
    body: `Dónde: Inventario, pestaña Stock e insumos (es la que abre por defecto).
Un insumo es cualquier cosa que consumís para armar una caja. De cada uno se guarda: nombre, descripción opcional, categoría, proveedor habitual opcional, tipo de unidad, stock actual, stock mínimo y costo por unidad.
Arriba se ve el valor total en stock (cuánto vale lo que tenés guardado). Se puede buscar por nombre, filtrar por categoría y exportar a CSV.
Para que sirva de verdad, actualizá el stock cuando recibís pedidos o usás insumos.`,
  },
  {
    id: 'inventario-pedidos',
    title: 'Pedidos a proveedores',
    keywords: ['pedido a proveedor', 'pedidos a proveedores', 'orden de compra', 'recibido', 'compra de insumos', 'pedido de insumos', 'gasto recibido'],
    paths: ['tab=orders'],
    body: `Dónde: Inventario, pestaña Pedidos.
Sirve para registrar y hacerle seguimiento a las compras de insumos.
Cada pedido tiene proveedor, insumo, cantidad, costo total, fechas y notas, y pasa por estados: Pendiente, En camino, Recibido o Cancelado.
Arriba se ve cuántos pedidos están pendientes o en camino y cuánto gastaste en lo recibido este mes. Se puede filtrar por proveedor y por producto.`,
  },
  {
    id: 'finanzas-movimientos',
    title: 'Finanzas: caja y movimientos',
    keywords: ['finanzas', 'caja', 'movimiento', 'movimientos', 'ingreso', 'egreso', 'gasto', 'registrar un gasto', 'alquiler', 'comision', 'comision de aurabox'],
    paths: ['/finance'],
    body: `Dónde: menú lateral, Finanzas, pestaña Caja y movimientos.
Es tu libro de caja: ahí anotás lo que entra y lo que sale.
Para registrar un movimiento: Tipo (Ingreso o Egreso), Categoría, Descripción (por ejemplo Pago de alquiler del local), Monto en pesos y Fecha (opcional). El estado puede ser Pendiente, Confirmado o Pagado.
AuraBox cobra el 8% del precio del plan, sin contar el envío. Si el cliente paga con tarjeta o Mercado Pago, además se descuenta el costo de la pasarela de pago, estimado en 7,61%; con transferencia o efectivo no hay costo de pasarela. No hay abono mensual. El precio que ve el cliente es el que cargás en el plan.
La comisión que cobra AuraBox aparece como un movimiento (Comisión AuraBox pagada).
Se puede buscar por descripción, filtrar y exportar a CSV, y hay un resumen por mes.
Consejo: anotá los gastos apenas ocurren, así la rentabilidad refleja la realidad. No des consejos contables ni impositivos.`,
  },
  {
    id: 'finanzas-rentabilidad',
    title: 'Costos y rentabilidad por suscripción',
    keywords: ['rentabilidad', 'margen', 'ganancia', 'cuanto gano', 'costos', 'margen neto', 'cuanto me queda'],
    paths: ['tab=profitability'],
    body: `Dónde: Finanzas, pestaña Costos y rentabilidad.
Muestra el margen real por suscripción: lo que ingresa menos la comisión de AuraBox, menos el costo de envío y menos una porción proporcional de lo que gastaste en insumos.
Se ve por plan: suscriptores activos, ingresos, insumos prorrateados y margen neto, y se puede ordenar por margen.
Para que los números sean confiables hay que cargar bien los pedidos de Inventario y los movimientos de Caja. Si todavía no hay datos suficientes, la pantalla avisa que no puede calcular.
Un margen bajo o negativo en un plan significa que ese plan cuesta más de lo que deja, pero las decisiones sobre precios las toma la persona.`,
  },
  {
    id: 'marketing-promociones',
    title: 'Promociones y cupones',
    keywords: ['promocion', 'promociones', 'descuento', 'cupon', 'combo', 'envio gratis', 'oferta', 'descuento temporal', 'primeros meses', 'por cantidad'],
    paths: ['/marketing'],
    body: `Dónde: Marketing, Promociones. Vistas: Activas, Nueva promoción e Historial.
Tipos de promoción:
- Descuento temporal: un porcentaje de descuento durante un período de fechas.
- Combo de suscripciones: descuento al contratar varios planes juntos (elegís cuáles integran el combo).
- Descuento por cantidad de suscripciones: se aplica al llegar a una cantidad mínima.
- Envío gratis.
- Cupón para próxima suscripción: se genera un código con un porcentaje de descuento.
- Descuento en primeros meses: dura una cantidad de meses.
Campos: nombre, descripción, tipo, suscripción a la que aplica (o todas), porcentaje, código del cupón, fechas de inicio y fin.
Se pueden activar y desactivar. Una promoción no reemplaza los descuentos por transferencia o efectivo que se configuran en cada plan.`,
  },
  {
    id: 'marketing-newsletters',
    title: 'Newsletters (emails a tus suscriptores)',
    keywords: ['newsletter', 'newsletters', 'email masivo', 'mail', 'borrador', 'plantilla', 'opt-in', 'optin', 'aceptaron recibir novedades', 'enviar novedades', 'limite diario'],
    paths: ['group=newsletters'],
    body: `Dónde: Marketing, Newsletters. Vistas: Nuevo, Borradores, Plantillas e Historial y métricas.
Nuevo: escribís asunto y contenido, ves una vista previa y lo enviás. Antes de enviar se indica a cuántas personas va a llegar.
Solo le llega a quienes aceptaron recibir novedades. No se puede escribir a quien no aceptó.
Plantillas: hay modelos como Bienvenida, Promoción mensual y Aviso de envío que cargan asunto y texto listos para editar.
Borradores: se guardan en el navegador que estés usando, así que no aparecen si entrás desde otra computadora o celular.
Historial y métricas: cuántos newsletters enviaste, cuántos destinatarios alcanzaste y el estado de cada envío (Enviando, Completado o Con errores).
Hay un límite diario de emails: si se alcanza, el resto queda pendiente para el día siguiente.`,
  },
  {
    id: 'comunidad-soporte',
    title: 'Atención post-venta y mensajes automáticos',
    keywords: ['post-venta', 'postventa', 'atencion', 'consulta', 'chat con clientes', 'mensaje', 'mensajes automaticos', 'respuesta automatica', 'crear regla', 'cerrar chat', 'reabrir', 'soporte'],
    paths: ['/community', 'group=support'],
    body: `Dónde: Comunidad, Atención post-venta. Vistas: Abiertas, Cerradas y Mensajes automáticos.
Los clientes pueden escribirle al club por una suscripción. Cada consulta es una conversación: respondés desde ahí, podés adjuntar archivos y, cuando se resolvió, la cerrás con Cerrar chat. Si el cliente vuelve a escribir, se puede Reabrir.
Mensajes automáticos: reglas que responden solas. Se crean con Crear regla y se disparan cuando llega el primer mensaje de una conversación o cuando el mensaje contiene una frase que vos definís. Sirven, por ejemplo, para avisar en qué horarios respondés.`,
  },
  {
    id: 'comunidad-resenas',
    title: 'Moderación de reseñas y palabras filtro',
    keywords: ['resena', 'resenas', 'reseña', 'reseñas', 'ocultar', 'oculta', 'palabras filtro', 'palabra prohibida', 'moderar', 'opinion', 'calificacion'],
    paths: ['group=reviews'],
    body: `Dónde: Comunidad, Reseñas. Vistas: Visibles, Ocultas y Palabras filtro.
Las reseñas las escriben los clientes con una calificación de estrellas y un comentario, y pueden incluir fotos y videos. Se pueden reseñar planes con suscripción activa o cancelada hace menos de 30 días.
Visibles: las que ve el público. Ocultas: las que quedaron fuera de la vista pública.
Palabras filtro: cargás palabras que no querés que aparezcan; las reseñas que las contengan se ocultan.
Las reseñas de tu club se muestran en tu página pública y alimentan la calificación promedio.`,
  },
  {
    id: 'analitica-estadisticas',
    title: 'Analítica: Estadísticas, Ventas y Feedback',
    keywords: ['analitica', 'estadisticas', 'estadistica', 'metricas', 'graficos', 'reportes', 'datos', 'evolucion', 'reputacion', 'que son las estadisticas', 'para que sirven'],
    paths: ['/analytics'],
    body: `Dónde: menú lateral, Analítica. Tiene tres grupos.
Estadísticas: resumen general, evolución en el tiempo, logística (cómo van los envíos), reputación y desempeño por plan. Responde a la pregunta de cómo viene el club.
Ventas: resumen, gráficos, pagos, métodos de pago más usados y proyecciones (una estimación de ventas futuras a partir de las suscripciones actuales).
Feedback: rating, altas y bajas de suscriptores, reseñas destacadas, palabras más usadas y multimedia de las reseñas.
Para qué sirven: para decidir con datos. Por ejemplo, mirar qué plan tiene más suscriptores, si las bajas aumentan o qué opinan los clientes.
Si el club es nuevo y todavía no tiene suscripciones, las pantallas pueden verse vacías; es normal.`,
  },
  {
    id: 'dashboard',
    title: 'Resumen (pantalla de inicio del panel)',
    keywords: ['resumen', 'inicio del panel', 'tablero', 'dashboard', 'requiere tu atencion', 'accesos rapidos', 'ingreso mensual'],
    paths: ['/dashboard'],
    body: `Dónde: menú lateral, Resumen (es la pantalla que abre al entrar).
Arriba hay un saludo y, si falta algo del cumplimiento, un aviso con enlace.
Tarjetas: suscripciones activas (con las pausadas), ingreso mensual estimado, clientes, valoración con cantidad de reseñas, pagos pendientes y envíos sin asignar. Las que tienen enlace llevan a la sección donde se resuelve.
Requiere tu atención: lista de lo que hay que resolver primero (pagos pendientes, envíos sin asignar, cobros próximos).
Accesos rápidos: un atajo a cada sección del panel.
También se puede abrir una paleta de comandos para saltar rápido entre pantallas.`,
  },
  {
    id: 'ajustes',
    title: 'Configuración: Ajustes, Legal, Equipo y notificaciones',
    keywords: ['ajustes', 'configuracion', 'notificaciones', 'equipo', 'legal', 'terminos y condiciones', 'politica de privacidad', 'impuestos'],
    paths: ['/settings'],
    body: `Dónde: menú lateral, Configuración. Cinco pestañas.
Ajustes: preferencias del club en secciones, como Finanzas (parámetros de cobros, impuestos y comisiones), Equipo y Notificaciones (qué avisos querés recibir).
Cobros: medios de pago y datos para transferencias.
Legal: los textos legales del club, como términos y condiciones y política de privacidad.
Cumplimiento: estado del club y documentación.
Equipo: es una función en desarrollo; no prometas nada sobre ella.`,
  },
  {
    id: 'perfil-cuenta',
    title: 'Mi perfil de emprendedor',
    keywords: ['mi perfil', 'mis datos', 'contrasena', 'seguridad de la cuenta', 'desactivar mi cuenta', 'ubicacion', 'datos del negocio', 'cuit'],
    paths: ['/entrepreneur/profile'],
    body: `Dónde: menú de tu nombre (arriba), Mi perfil. Pestañas: Mi perfil (datos personales), Negocio (datos del negocio, como el CUIT/CUIL), Ubicación (dirección), Seguridad (contraseña) y Configuración.
Mantené actualizados los datos del negocio y la ubicación: se usan para la operación del club.
Nunca pidas ni aceptes contraseñas por el chat.`,
  },
  {
    id: 'demo',
    title: 'Entorno de demostración',
    keywords: ['demo', 'demostracion', 'simulado', 'real', 'plata de verdad', 'pagos reales', 'prueba'],
    paths: [],
    body: `Hoy AuraBox funciona como entorno de demostración: los pagos son simulados y no se cobra dinero real. Todo lo demás (crear planes, asignar envíos, cargar inventario, usar el panel) funciona igual que en un uso real.`,
  },
];