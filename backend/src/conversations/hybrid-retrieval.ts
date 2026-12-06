import { rankKnowledgeChunks } from './knowledge-match';

/** Cuántos chunks se pasan como contexto al chat. */
export const RETRIEVAL_LIMIT = 5;
/** Similitud coseno mínima para considerar relevante un chunk. */
export const MIN_SIMILARITY = 0.35;

export type RetrievableChunk = {
  id: string;
  documentId: string;
  content: string;
};

export type SemanticMatch = RetrievableChunk & { similarity: number };

/**
 * Combina la búsqueda semántica con la de palabras clave:
 * - los chunks con embedding entran solo si superan `MIN_SIMILARITY`
 *   (si la pregunta no tiene que ver con los documentos, no se trae ruido);
 * - los chunks aún sin embedding (`pendingIds`, p. ej. entrenados antes de
 *   activar embeddings) se rankean por palabras clave y completan el cupo.
 */
export function mergeHybridResults<T extends RetrievableChunk>(input: {
  semantic: SemanticMatch[];
  chunks: T[];
  pendingIds: Set<string>;
  message: string;
  limit?: number;
}): RetrievableChunk[] {
  const limit = input.limit ?? RETRIEVAL_LIMIT;

  const selected: RetrievableChunk[] = input.semantic
    .filter((match) => match.similarity > MIN_SIMILARITY)
    .sort((a, b) => b.similarity - a.similarity)
    .slice(0, limit)
    .map(({ id, documentId, content }) => ({ id, documentId, content }));

  if (selected.length >= limit || input.pendingIds.size === 0) {
    return selected;
  }

  const taken = new Set(selected.map((chunk) => chunk.id));
  const pending = input.chunks.filter(
    (chunk) => input.pendingIds.has(chunk.id) && !taken.has(chunk.id),
  );

  for (const chunk of rankKnowledgeChunks(
    pending,
    input.message,
    limit - selected.length,
  )) {
    selected.push({
      id: chunk.id,
      documentId: chunk.documentId,
      content: chunk.content,
    });
  }

  return selected;
}
