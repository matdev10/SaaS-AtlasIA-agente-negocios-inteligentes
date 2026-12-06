import { Injectable, Logger } from '@nestjs/common';

/** Dimensiones de la columna `chunks.embedding` (vector(1536)). */
export const EMBEDDING_DIMENSIONS = 1536;

const EMBEDDINGS_TIMEOUT_MS = 15000;
// OpenAI acepta hasta 2048 entradas por llamada; un documento normal cabe en
// una sola. Se parte en lotes solo para no acercarse al tope de tokens.
const MAX_INPUTS_PER_REQUEST = 100;

type EmbeddingsResponse = {
  data?: Array<{ index?: number; embedding?: unknown }>;
};

@Injectable()
export class EmbeddingsService {
  private readonly logger = new Logger(EmbeddingsService.name);

  isEnabled() {
    return Boolean(process.env.OPENAI_API_KEY?.trim());
  }

  /** Embedding de un texto (p. ej. la pregunta del visitante). */
  async embed(text: string): Promise<number[] | null> {
    const vectors = await this.embedMany([text]);
    return vectors?.[0] ?? null;
  }

  /**
   * Embeddings en lote, en el mismo orden que `texts`. Devuelve `null` si no
   * hay API key o si falla cualquier llamada: quien llama decide el respaldo.
   */
  async embedMany(texts: string[]): Promise<number[][] | null> {
    const apiKey = process.env.OPENAI_API_KEY?.trim();
    if (!apiKey || texts.length === 0) {
      return null;
    }

    const inputs = texts.map((text) => text.trim());
    if (inputs.some((text) => !text)) {
      this.logger.warn('No se generan embeddings: hay textos vacíos.');
      return null;
    }

    const vectors: number[][] = [];
    for (let i = 0; i < inputs.length; i += MAX_INPUTS_PER_REQUEST) {
      const batch = await this.request(
        apiKey,
        inputs.slice(i, i + MAX_INPUTS_PER_REQUEST),
      );
      if (!batch) {
        return null;
      }
      vectors.push(...batch);
    }

    return vectors;
  }

  private async request(
    apiKey: string,
    input: string[],
  ): Promise<number[][] | null> {
    const model =
      process.env.OPENAI_EMBEDDING_MODEL?.trim() || 'text-embedding-3-small';
    const baseUrl = (
      process.env.OPENAI_BASE_URL?.trim() || 'https://api.openai.com/v1'
    ).replace(/\/$/, '');

    try {
      const response = await fetch(`${baseUrl}/embeddings`, {
        method: 'POST',
        signal: AbortSignal.timeout(EMBEDDINGS_TIMEOUT_MS),
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
        },
        // `dimensions` fija 1536 aunque se configure un modelo más grande.
        body: JSON.stringify({
          model,
          input,
          dimensions: EMBEDDING_DIMENSIONS,
        }),
      });

      if (!response.ok) {
        const detail = await response.text();
        this.logger.warn(
          `OpenAI embeddings respondió ${response.status}: ${detail.slice(0, 240)}`,
        );
        return null;
      }

      const payload = (await response.json()) as EmbeddingsResponse;
      const data = [...(payload.data ?? [])].sort(
        (a, b) => (a.index ?? 0) - (b.index ?? 0),
      );

      if (data.length !== input.length || !data.every(isValidItem)) {
        this.logger.warn(
          'OpenAI embeddings devolvió una respuesta incompleta o con dimensiones inesperadas.',
        );
        return null;
      }

      return data.map((item) => item.embedding as number[]);
    } catch (error) {
      if (error instanceof Error && error.name === 'TimeoutError') {
        this.logger.warn(
          `La llamada de embeddings superó ${EMBEDDINGS_TIMEOUT_MS} ms y se canceló.`,
        );
        return null;
      }
      this.logger.warn(
        `No se pudieron generar embeddings: ${
          error instanceof Error ? error.message : 'error desconocido'
        }`,
      );
      return null;
    }
  }
}

function isValidItem(item: { embedding?: unknown }) {
  return (
    Array.isArray(item.embedding) &&
    item.embedding.length === EMBEDDING_DIMENSIONS &&
    item.embedding.every((value) => Number.isFinite(value))
  );
}

/** Literal de pgvector: `[0.1,0.2,...]`, para castear con `::vector`. */
export function toVectorLiteral(vector: number[]) {
  return `[${vector.join(',')}]`;
}
