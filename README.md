# MesaCero - Frontend

Interfaz web en Angular 19 (componentes standalone) del sistema **Mesa Cero**, conectada directamente con la API REST desplegada en **Render** y preparada para despliegue continuo en **Cloudflare Pages**.

## Tecnologías utilizadas

- Angular 19 (`standalone: true`, `@if`, `@for`, `@empty`, `AsyncPipe`)
- TypeScript 5.5
- RxJS 7.8 (`HttpClient` + `withInterceptors`)
- Web Crypto API (`RSA-OAEP` SHA-256)

## Backend conectado en Render

Todos los servicios en `src/app/services/*.service.ts` apuntan de forma estática a la API REST desplegada en Render:

- **URL Base API:** `https://mesa-cero-api.onrender.com/mesacero-api/api`
- **Healthcheck:** `https://mesa-cero-api.onrender.com/mesacero-api/api/health`

## Instalación y ejecución local

```bash
npm ci
npm start
```

Abrir en el navegador: `http://localhost:4200`

## Compilación de producción

```bash
npm run build
```

Directorio generado:

```text
dist/mesa-cero-frontend/browser
```

Incluye automáticamente el archivo `_redirects` (`/* /index.html 200`) desde `public/_redirects` para soportar todas las rutas SPA en Cloudflare Pages.

## Despliegue en Cloudflare Pages (desde GitHub)

1. En **Cloudflare Dashboard** → **Workers & Pages** → **Create** → **Pages** → **Connect to Git**.
2. Selecciona el repositorio `Jahean-s/MesaCero-Frontend` (rama `main`).
3. Configura los parámetros de compilación:
   - **Framework preset:** `Angular` (o `None`)
   - **Build command:** `npm run build`
   - **Build output directory:** `dist/mesa-cero-frontend/browser`
   - **Environment variables (Build):** `NODE_VERSION = 22`
4. Una vez generado tu dominio `https://<proyecto>.pages.dev`, agrégalo en la variable de entorno **`CORS_ORIGINS`** del servicio backend en **Render** (separado por comas junto a `http://localhost:4200`).
