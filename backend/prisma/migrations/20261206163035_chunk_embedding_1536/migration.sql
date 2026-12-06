-- Embeddings con OpenAI text-embedding-3-small (1536 dimensiones).
CREATE EXTENSION IF NOT EXISTS vector;

-- Los vectores de 3072 dimensiones no son convertibles a 1536: se descartan
-- y los documentos deben re-entrenarse para generarlos de nuevo.
ALTER TABLE "chunks" DROP COLUMN IF EXISTS "embedding";
ALTER TABLE "chunks" ADD COLUMN "embedding" vector(1536);

-- Búsqueda por similitud coseno (operador <=>). Prisma no modela este índice:
-- no eliminarlo si aparece un DROP INDEX en una migración futura.
CREATE INDEX IF NOT EXISTS "chunks_embedding_hnsw_idx"
  ON "chunks" USING hnsw ("embedding" vector_cosine_ops);
