# MesaCero - Frontend

Sistema web de gestión de restaurantes orientado a la cocina
oaxaqueña, desarrollado como proyecto académico colaborativo.

Este repositorio contiene exclusivamente la interfaz gráfica
del sistema MesaCero y su comunicación con la API REST.

## Tecnologías utilizadas

- Angular 19
- TypeScript
- HTML5
- CSS3
- Node.js
- NPM

## Requisitos

- Node.js 22
- NPM
- Git
- Visual Studio Code (recomendado)
- Backend de MesaCero en ejecución

## Instalación

Clonar el repositorio:

```bash
git clone https://github.com/Jahean-s/MesaCero-Frontend.git
cd MesaCero-Frontend
```

Instalar las dependencias:

```bash
npm ci
```

## Ejecución

Iniciar el servidor de desarrollo:

```bash
npm start
```

Abrir en el navegador:

http://localhost:4200

## Compilación

Para generar los archivos de distribución:

```bash
npm run build
```

## Conexión con el backend

El frontend utiliza un proxy configurado en el archivo
`proxy.conf.json` para comunicarse con la API REST.

- Frontend: http://localhost:4200
- Backend: http://localhost:8080
- Contexto de la API: /mesacero-api/api

Repositorio del backend:

https://github.com/Jahean-s/MesaCero-Backend

## Estructura del proyecto

- `src/`: código fuente de Angular.
- `public/assets/`: imágenes y recursos gráficos.
- `angular.json`: configuración de Angular.
- `package.json`: dependencias y comandos.
- `proxy.conf.json`: comunicación con el backend.
- `.gitignore`: exclusión de archivos locales y temporales.

## Ramas de desarrollo

- `main`: rama principal del proyecto.
- `feature/seguridad-roles`: desarrollo de autenticación,
  sesiones y permisos por roles.

## Seguridad

No almacenar contraseñas, claves privadas ni credenciales
del servidor dentro del código del frontend.

## Trabajo colaborativo

Cada integrante deberá trabajar en su propia rama y utilizar
Pull Requests para integrar sus cambios a la rama principal.

## Estado del proyecto

El frontend y el backend se encuentran separados en repositorios
independientes. Se ha comprobado la comunicación con la API
y la consulta de productos y estados de mesas desde PostgreSQL.

Las funcionalidades de autenticación y permisos por roles
se encuentran pendientes de validación integral.