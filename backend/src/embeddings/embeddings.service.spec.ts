import {
  EMBEDDING_DIMENSIONS,
  EmbeddingsService,
  toVectorLiteral,
} from './embeddings.service';

type FetchInit = { body: string };

const vector = (value: number) =>
  Array.from({ length: EMBEDDING_DIMENSIONS }, () => value);

function okResponse(data: unknown) {
  return Promise.resolve({
    ok: true,
    json: () => Promise.resolve({ data }),
    text: () => Promise.resolve(''),
  });
}

describe('EmbeddingsService', () => {
  const originalKey = process.env.OPENAI_API_KEY;
  const originalModel = process.env.OPENAI_EMBEDDING_MODEL;
  const originalFetch = global.fetch;
  let fetchMock: jest.Mock<Promise<unknown>, [string, FetchInit]>;
  let service: EmbeddingsService;

  beforeEach(() => {
    process.env.OPENAI_API_KEY = 'test-key';
    delete process.env.OPENAI_EMBEDDING_MODEL;
    fetchMock = jest.fn<Promise<unknown>, [string, FetchInit]>();
    global.fetch = fetchMock as unknown as typeof fetch;
    service = new EmbeddingsService();
  });

  afterEach(() => {
    process.env.OPENAI_API_KEY = originalKey;
    process.env.OPENAI_EMBEDDING_MODEL = originalModel;
    global.fetch = originalFetch;
  });

  it('returns null without API key and does not call OpenAI', async () => {
    delete process.env.OPENAI_API_KEY;

    expect(service.isEnabled()).toBe(false);
    await expect(service.embed('hola')).resolves.toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('embeds a single text with text-embedding-3-small at 1536 dims', async () => {
    fetchMock.mockImplementation(() =>
      okResponse([{ index: 0, embedding: vector(0.5) }]),
    );

    await expect(service.embed('¿Qué horario tienen?')).resolves.toEqual(
      vector(0.5),
    );

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('https://api.openai.com/v1/embeddings');
    expect(JSON.parse(init.body)).toEqual({
      model: 'text-embedding-3-small',
      input: ['¿Qué horario tienen?'],
      dimensions: 1536,
    });
  });

  it('uses OPENAI_EMBEDDING_MODEL when set', async () => {
    process.env.OPENAI_EMBEDDING_MODEL = 'text-embedding-3-large';
    fetchMock.mockImplementation(() =>
      okResponse([{ index: 0, embedding: vector(1) }]),
    );

    await service.embed('hola');

    expect(
      (JSON.parse(fetchMock.mock.calls[0][1].body) as { model: string }).model,
    ).toBe('text-embedding-3-large');
  });

  it('embeds a batch in one call, keeping input order', async () => {
    fetchMock.mockImplementation(() =>
      okResponse([
        { index: 1, embedding: vector(2) },
        { index: 0, embedding: vector(1) },
      ]),
    );

    await expect(service.embedMany(['uno', 'dos'])).resolves.toEqual([
      vector(1),
      vector(2),
    ]);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('splits very large batches into several calls', async () => {
    fetchMock.mockImplementation((_url, init) => {
      const { input } = JSON.parse(init.body) as { input: string[] };
      return okResponse(
        input.map((_, index) => ({ index, embedding: vector(1) })),
      );
    });

    const result = await service.embedMany(
      Array.from({ length: 150 }, (_, i) => `chunk ${i}`),
    );

    expect(result).toHaveLength(150);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('returns null on HTTP error', async () => {
    fetchMock.mockImplementation(() =>
      Promise.resolve({
        ok: false,
        status: 429,
        text: () => Promise.resolve('rate limited'),
      }),
    );

    await expect(service.embedMany(['uno'])).resolves.toBeNull();
  });

  it('returns null on network error or timeout', async () => {
    fetchMock.mockRejectedValueOnce(new Error('ECONNRESET'));
    await expect(service.embed('uno')).resolves.toBeNull();

    const timeout = new Error('timeout');
    timeout.name = 'TimeoutError';
    fetchMock.mockRejectedValueOnce(timeout);
    await expect(service.embed('uno')).resolves.toBeNull();
  });

  it('returns null when dimensions or count do not match', async () => {
    fetchMock.mockImplementationOnce(() =>
      okResponse([{ index: 0, embedding: [0.1, 0.2] }]),
    );
    await expect(service.embed('uno')).resolves.toBeNull();

    fetchMock.mockImplementationOnce(() =>
      okResponse([{ index: 0, embedding: vector(1) }]),
    );
    await expect(service.embedMany(['uno', 'dos'])).resolves.toBeNull();
  });

  it('rejects empty texts without calling OpenAI', async () => {
    await expect(service.embedMany(['ok', '  '])).resolves.toBeNull();
    await expect(service.embedMany([])).resolves.toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe('toVectorLiteral', () => {
  it('formats a pgvector literal', () => {
    expect(toVectorLiteral([0.1, -2, 3e-7])).toBe('[0.1,-2,3e-7]');
  });
});
