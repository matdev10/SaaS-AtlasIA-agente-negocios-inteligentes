import { PrismaService } from '../database/prisma.service';
import { EmbeddingsService } from '../embeddings/embeddings.service';
import { ConversationsService } from './conversations.service';
import { LlmChatService } from './llm-chat.service';

const chunks = [
  {
    id: 'c1',
    documentId: 'd1',
    content: 'Atendemos de lunes a viernes de 9 a 18 horas.',
  },
  {
    id: 'c2',
    documentId: 'd1',
    content: 'Hacemos envíos a todo Chile en 48 horas.',
  },
];

describe('ConversationsService retrieval (embeddings + fallback)', () => {
  const prisma = {
    chunk: { findMany: jest.fn() },
    $queryRaw: jest.fn(),
  };
  const embeddings = {
    isEnabled: jest.fn(),
    embed: jest.fn(),
  };
  let service: ConversationsService;

  const retrieve = (message: string) =>
    service['retrieveRelevantChunks']('agent-1', message, 'Nuvcore');

  beforeEach(() => {
    jest.clearAllMocks();
    prisma.chunk.findMany.mockResolvedValue(chunks);
    embeddings.isEnabled.mockReturnValue(true);
    service = new ConversationsService(
      prisma as unknown as PrismaService,
      {} as LlmChatService,
      embeddings as unknown as EmbeddingsService,
    );
  });

  it('uses keyword search when there is no API key', async () => {
    embeddings.isEnabled.mockReturnValue(false);

    const result = await retrieve('¿Hacen envíos a todo Chile?');

    expect(result.chunks.map((c) => c.id)).toEqual(['c2']);
    expect(prisma.$queryRaw).not.toHaveBeenCalled();
    expect(embeddings.embed).not.toHaveBeenCalled();
  });

  it('uses keyword search without calling OpenAI when no chunk has embeddings', async () => {
    prisma.$queryRaw.mockResolvedValueOnce([
      { embedded: 0n, pending: ['c1', 'c2'] },
    ]);

    const result = await retrieve('¿Hacen envíos a todo Chile?');

    expect(result.chunks.map((c) => c.id)).toEqual(['c2']);
    expect(embeddings.embed).not.toHaveBeenCalled();
  });

  it('uses keyword search when the question embedding fails', async () => {
    prisma.$queryRaw.mockResolvedValueOnce([{ embedded: 2n, pending: null }]);
    embeddings.embed.mockResolvedValue(null);

    const result = await retrieve('¿Hacen envíos a todo Chile?');

    expect(result.chunks.map((c) => c.id)).toEqual(['c2']);
    expect(prisma.$queryRaw).toHaveBeenCalledTimes(1);
  });

  it('uses keyword search when the vector query throws', async () => {
    prisma.$queryRaw.mockRejectedValueOnce(new Error('vector type missing'));

    const result = await retrieve('¿Hacen envíos a todo Chile?');

    expect(result.chunks.map((c) => c.id)).toEqual(['c2']);
  });

  it('returns semantic matches above the threshold', async () => {
    prisma.$queryRaw
      .mockResolvedValueOnce([{ embedded: 2n, pending: null }])
      .mockResolvedValueOnce([
        { ...chunks[1], similarity: 0.71 },
        { ...chunks[0], similarity: 0.2 },
      ]);
    embeddings.embed.mockResolvedValue([0.1, 0.2]);

    // Sin palabras en común con el chunk: solo la búsqueda semántica lo encuentra.
    const result = await retrieve('¿Despachan a regiones?');

    expect(result).toEqual({
      chunks: [chunks[1]],
      hasKnowledge: true,
    });
    const vectorQueryValues = (
      prisma.$queryRaw.mock.calls[1] as unknown[]
    ).slice(1);
    expect(vectorQueryValues).toContain('[0.1,0.2]');
    expect(vectorQueryValues).toContain('agent-1');
  });

  it('answers the company name without searching', async () => {
    const result = await retrieve('¿Cómo se llama la empresa?');

    expect(result.chunks[0].content).toBe('La empresa se llama Nuvcore.');
    expect(prisma.$queryRaw).not.toHaveBeenCalled();
  });
});
