# CLAUDE.md

Guía para trabajar en este repositorio (AtlasIA — plataforma de agentes IA con widget embebible).

## Arquitectura

| Capa | Ruta | Stack |
|------|------|-------|
| Backend / API | `backend/` | NestJS 11 + Prisma 7 + PostgreSQL (pgvector) |
| Frontend (panel) | `frontend/` | Next.js 15 (App Router) + React 19 |
| Widget embebible | `widget/` | JS vanilla embebible en sitios de clientes |

### Backend (`backend/`)
- Módulos en `backend/src/`: `agents`, `auth`, `companies`, `conversations`, `documents`, `leads`, `training`, `users`, `widgets`, `database`.
- Esquema de datos: `backend/prisma/schema.prisma`; migraciones en `backend/prisma/migrations/`; seed en `backend/prisma/seed.ts`.
- El cliente Prisma se genera en `backend/src/generated/prisma` (no editar a mano).
- Archivos estáticos servidos por la API en `backend/public/` (incluye la versión servida actualmente de `widget.js` y páginas demo).

### Frontend (`frontend/`)
- Rutas en `frontend/src/app/` (`dashboard`, `agents`, `leads`, `login`, `register`).
- Cliente HTTP hacia el backend en `frontend/src/lib/api.ts`.

### Widget (`widget/`)
- El código fuente vive en `widget/src/` (módulos con `require` / `module.exports`):
  - `styles.js`: todo el CSS.
  - `icons.js`: íconos SVG.
  - `api.js`: llamadas `fetch` a `/public/widgets/...`.
  - `ui.js`: construcción y renderizado del DOM.
  - `index.js`: punto de entrada; estado, `localStorage`, validación y eventos.
- `widget/widget.js` y `backend/public/widget.js` (el que sirve la API) son **generados: no editarlos a mano**. Después de cualquier cambio en `widget/src/`, compilar desde la raíz del repo y commitear también los archivos generados:

```bash
node widget/build.js     # o: cd widget && npm run build
```

- La apariencia del widget (tamaño, posición, botón, ventana, estado, logo, contacto) se edita solo en `backend/public/demo-nuvcore.html`, que el panel abre con "Abrir vista previa" y que guarda a través de él con `postMessage`. Si cambian esos valores en `UpsertWidgetDto`, actualizar los controles de la demo y el tipo `WidgetAppearance` de `frontend/src/app/agents/[id]/page.tsx`.
- `widget/build.js` no tiene dependencias: sigue los `require('./modulo')` desde `index.js` (solo módulos planos dentro de `src/`) y genera un único script autocontenido. Escribir JS que el navegador entienda tal cual: no hay transpilación ni minificado.

## Base de datos local

```bash
docker compose -p atlasia up -d
```

- Imagen `pgvector/pgvector:pg17`, contenedor `atlasia-postgres`.
- Expuesta en `localhost:5433` (usuario/clave `postgres`/`postgres`, BD `atlasia`).
- Usar siempre el nombre de proyecto `-p atlasia` para no duplicar contenedores/volúmenes.

## Comandos habituales

```bash
# Backend
cd backend
npm run start:dev        # API en modo watch
npx prisma migrate dev   # aplicar/crear migraciones
npx prisma generate      # regenerar cliente
npm run prisma:seed      # datos iniciales
npm test                 # tests unitarios (jest)
npm run lint

# Frontend
cd frontend
npm run dev
```

## REGLA ESTRICTA: sincronización backend ↔ frontend ↔ widget

Los **tipos, estados (enums) y reglas de validación** deben mantenerse sincronizados entre las tres capas. La fuente de verdad es el backend (`schema.prisma` + DTOs/validaciones de NestJS).

Cada vez que se cambie algo de lo siguiente en una capa, se debe actualizar en el mismo cambio las demás:

1. **Enums / estados** (`AgentStatus`, `ConversationStatus`, `ConversationChannel`, `MessageRole`, `WidgetStatus`, `DocumentStatus`, `TrainingJobStatus`, `UserRole`, `CompanyStatus`, etc.): si se agrega, renombra o elimina un valor en `schema.prisma`, actualizar los tipos/labels/filtros del frontend y cualquier lógica del widget que dependa de él.
2. **Forma de los datos (DTOs / respuestas de la API)**: campos nuevos, renombrados, opcionales u obligatorios deben reflejarse en los tipos de `frontend/src/lib/api.ts` (y componentes que los usan) y en el widget.
3. **Validación**: límites (longitudes, formatos de email/teléfono, campos requeridos, rangos) deben ser idénticos en backend, formularios del frontend y formularios del widget (p. ej. captura de leads). El backend siempre valida; frontend y widget replican las mismas reglas para la UX, nunca reglas más laxas ni distintas.
4. **Contratos de endpoints**: si cambia una ruta, método, payload o código de error, actualizar todos los consumidores (frontend y widget).

Checklist antes de dar un cambio por terminado:
- [ ] ¿Cambié un enum, DTO, validación o endpoint? → buscar sus usos en `backend/`, `frontend/` y el widget (`widget/src/`, y recompilar con `node widget/build.js`).
- [ ] Migración de Prisma creada y cliente regenerado si cambió el esquema.
- [ ] Tests del backend actualizados y pasando.
- [ ] Frontend compila (`npm run build` o typecheck) sin errores de tipos.

No se aceptan cambios que dejen una de las capas desincronizada.
