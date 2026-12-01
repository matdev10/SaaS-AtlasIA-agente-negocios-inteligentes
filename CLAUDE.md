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
- Código del widget embebible. Nota: actualmente el script servido vive en `backend/public/widget.js`; `widget/` está reservado para su código fuente. Cualquier cambio debe reflejarse en el archivo que realmente se sirve.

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
- [ ] ¿Cambié un enum, DTO, validación o endpoint? → buscar sus usos en `backend/`, `frontend/` y el widget (`widget/` y `backend/public/widget.js`).
- [ ] Migración de Prisma creada y cliente regenerado si cambió el esquema.
- [ ] Tests del backend actualizados y pasando.
- [ ] Frontend compila (`npm run build` o typecheck) sin errores de tipos.

No se aceptan cambios que dejen una de las capas desincronizada.
