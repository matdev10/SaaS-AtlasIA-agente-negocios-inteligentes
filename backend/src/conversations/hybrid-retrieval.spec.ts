import { mergeHybridResults, MIN_SIMILARITY } from './hybrid-retrieval';

const chunk = (id: string, content: string) => ({
  id,
  documentId: 'doc-1',
  content,
});

describe('mergeHybridResults', () => {
  it('keeps only semantic matches above the similarity threshold, best first', () => {
    const result = mergeHybridResults({
      semantic: [
        { ...chunk('a', 'Horario de 9 a 18.'), similarity: 0.6 },
        { ...chunk('b', 'Envíos a todo Chile.'), similarity: 0.82 },
        { ...chunk('c', 'Ruido.'), similarity: MIN_SIMILARITY },
      ],
      chunks: [],
      pendingIds: new Set(),
      message: '¿Qué horario tienen?',
    });

    expect(result.map((item) => item.id)).toEqual(['b', 'a']);
    expect(result[0]).not.toHaveProperty('similarity');
  });

  it('returns nothing for off-topic questions when every chunk is embedded', () => {
    const result = mergeHybridResults({
      semantic: [{ ...chunk('a', 'Horario de 9 a 18.'), similarity: 0.12 }],
      chunks: [chunk('a', 'Horario de 9 a 18.')],
      pendingIds: new Set(),
      message: '¿Quién ganó el mundial?',
    });

    expect(result).toEqual([]);
  });

  it('fills the remaining slots with keyword matches from chunks without embedding', () => {
    const chunks = [
      chunk('a', 'Atendemos de lunes a viernes de 9 a 18 horas.'),
      chunk('p1', 'El horario de atención en verano es de 10 a 14 horas.'),
      chunk('p2', 'Aceptamos tarjetas de crédito.'),
    ];

    const result = mergeHybridResults({
      semantic: [{ ...chunks[0], similarity: 0.7 }],
      chunks,
      pendingIds: new Set(['p1', 'p2']),
      message: '¿Cuál es el horario de atención?',
    });

    expect(result.map((item) => item.id)).toEqual(['a', 'p1']);
  });

  it('respects the limit', () => {
    const semantic = Array.from({ length: 6 }, (_, i) => ({
      ...chunk(`s${i}`, `texto ${i}`),
      similarity: 0.9 - i * 0.01,
    }));

    const result = mergeHybridResults({
      semantic,
      chunks: [chunk('p1', 'horario')],
      pendingIds: new Set(['p1']),
      message: 'horario',
      limit: 5,
    });

    expect(result).toHaveLength(5);
    expect(result.some((item) => item.id === 'p1')).toBe(false);
  });
});
