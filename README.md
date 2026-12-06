# AtlasIA

AtlasIA es una plataforma SaaS que permite a pequeñas y medianas empresas crear agentes de inteligencia artificial entrenados con el conocimiento de su propio negocio.

## Estado

🚧 En desarrollo — base API + panel mínimo listos para onboarding local.

## Tecnologías

- NestJS
- Next.js
- PostgreSQL
- Prisma
- pgvector (preparado; retrieval MVP por keywords)

## Arranque local

### Backend

```bash
cd backend
cp .env.example .env
docker compose -f ../docker-compose.yml up -d
npx prisma migrate deploy
npm run start:dev
```

API en `http://localhost:3000`

### Frontend

```bash
cd frontend
cp .env.example .env.local
npm install
npm run dev
```

Panel en `http://localhost:3001`

## Flujo MVP actual

1. Registro / login
2. Configurar agente
3. Cargar documento (texto/FAQ)
4. Entrenar (chunking + embeddings)
5. Chat de prueba
6. Publicar widget (`PUT /agents/:id/widget`)

## Búsqueda semántica (embeddings)

- Con `OPENAI_API_KEY`, al entrenar (`POST /documents/:id/train`) cada chunk se guarda con su embedding (`text-embedding-3-small`, 1536 dims, índice HNSW coseno en `chunks.embedding`). En el chat se traen los 5 chunks más similares con similitud > 0.35.
- Sin API key, si OpenAI falla o si los chunks aún no tienen embedding, el chat usa la búsqueda por palabras clave (`knowledge-match.ts`). Los chunks sin embedding se siguen buscando por palabras clave junto a los semánticos.
- **Documentos entrenados antes de activar embeddings** (o antes de la migración `20261206163035_chunk_embedding_1536`, que descarta los vectores previos) quedan con `embedding` NULL: con la API key configurada, vuelve a entrenarlos con el botón de entrenar del panel o con `POST /documents/:id/train`. Para ver cuáles faltan:

  ```sql
  SELECT d.id, d.name, COUNT(c.id) AS chunks, COUNT(c.embedding) AS con_embedding
  FROM documents d JOIN chunks c ON c."documentId" = d.id
  WHERE d.status = 'PROCESSED'
  GROUP BY d.id, d.name
  HAVING COUNT(c.embedding) < COUNT(c.id);
  ```

## Roadmap

- Upload de PDF/DOCX
- Respuestas LLM con grounding
- Widget embed script
- Analytics
