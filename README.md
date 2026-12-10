# AuraBox

Plataforma web y app móvil de clubes de suscripción mensual de cajas sorpresa para Argentina. Conecta emprendedores (que gestionan su club, planes, logística y finanzas), clientes (que descubren y se suscriben) y un panel de administración de la plataforma.

- Web: https://aura-box-blond.vercel.app/
- Proyecto de tesis de Análisis de Sistemas.

## Tecnologías

| Capa | Tecnología |
|---|---|
| Frontend | React 19, TypeScript, Tailwind CSS (Create React App), desplegado en Vercel |
| App móvil | Capacitor 8 (Android, para clientes) |
| Backend | NestJS, Prisma 6, desplegado en Railway |
| Base de datos | PostgreSQL |
| Servicios | Mercado Pago, Cloudinary, correo (SMTP/Brevo) |

## Estructura

```
AuraBox/
├── back/        API NestJS
│   ├── prisma/  esquema y migraciones
│   ├── scripts/ utilidades (crear administrador)
│   └── src/     módulos por funcionalidad
└── front/       aplicación React
    ├── android/ proyecto Android de Capacitor
    ├── public/  archivos estáticos y pantalla sin conexión
    └── src/     páginas, componentes, utilidades y tipos
```

## Roles

- Cliente: explora clubes, se suscribe, paga, sigue sus envíos y deja reseñas.
- Emprendedor: administra su club, planes, cajas, clientes, envíos, inventario, finanzas y comunidad.
- Administrador: aprueba clubes y matrículas, modera reseñas, gestiona reglas, contenido y auditoría.

## Puesta en marcha local

Requisitos: Node.js 20 y PostgreSQL.

Backend:

```bash
cd back
cp .env.example .env
npm install
npx prisma migrate deploy
npm run start:dev
```

Frontend:

```bash
cd front
cp .env.example .env.local
npm install
npm start
```

Crear un administrador:

```bash
cd back
node scripts/create-admin.js email password nombre apellido dni
```

## App Android

```bash
cd front
npm run cap:sync
npx cap open android
```

La app carga la web en vivo y muestra `public/offline.html` cuando no hay conexión. Con `CAP_BUNDLED=1` se empaqueta la web dentro de la app.

## Despliegue

- Frontend: Vercel, con despliegue automático al subir a `main`.
- Backend: Railway, con el Dockerfile del backend. Al iniciar ejecuta `prisma migrate deploy`.