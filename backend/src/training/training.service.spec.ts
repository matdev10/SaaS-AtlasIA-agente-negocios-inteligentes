import { BadRequestException, NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';

import { PrismaService } from '../database/prisma.service';
import { EmbeddingsService } from '../embeddings/embeddings.service';
import { TrainingService } from './training.service';

describe('TrainingService', () => {
  let service: TrainingService;

  const prisma = {
    document: {
      findFirst: jest.fn(),
      update: jest.fn(),
    },
    trainingJob: {
      create: jest.fn(),
      update: jest.fn(),
      findMany: jest.fn(),
    },
    chunk: {
      deleteMany: jest.fn(),
      createMany: jest.fn(),
    },
    company: {
      findFirst: jest.fn(),
      update: jest.fn(),
    },
    $executeRaw: jest.fn(),
  };

  const embeddings = {
    isEnabled: jest.fn(),
    embedMany: jest.fn(),
  };

  beforeEach(async () => {
    jest.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        TrainingService,
        { provide: PrismaService, useValue: prisma },
        { provide: EmbeddingsService, useValue: embeddings },
      ],
    }).compile();

    service = module.get<TrainingService>(TrainingService);
    embeddings.isEnabled.mockReturnValue(false);
  });

  function mockSuccessfulTraining(text = 'Contenido de prueba.') {
    prisma.document.findFirst.mockResolvedValue({
      id: 'doc-1',
      extractedText: text,
      status: 'UPLOADED',
      knowledgeBase: { agentId: 'agent-1' },
    });
    prisma.trainingJob.create.mockResolvedValue({ id: 'job-1' });
    prisma.document.update.mockResolvedValue({});
    prisma.chunk.deleteMany.mockResolvedValue({});
    prisma.chunk.createMany.mockResolvedValue({ count: 1 });
    prisma.company.findFirst.mockResolvedValue({
      id: 'company-1',
      onboardingStep: 'KNOWLEDGE',
      onboardingCompleted: false,
      onboardingCompletedAt: null,
    });
    prisma.company.update.mockResolvedValue({});
    prisma.trainingJob.update.mockResolvedValue({
      id: 'job-1',
      status: 'COMPLETED',
    });
  }

  it('without OPENAI_API_KEY trains normally and leaves embeddings NULL', async () => {
    mockSuccessfulTraining();

    await expect(service.trainDocument('doc-1', 'company-1')).resolves.toEqual({
      id: 'job-1',
      status: 'COMPLETED',
    });
    expect(embeddings.embedMany).not.toHaveBeenCalled();
    expect(prisma.$executeRaw).not.toHaveBeenCalled();
  });

  it('stores one embedding per chunk in a single batch', async () => {
    mockSuccessfulTraining('a'.repeat(1500));
    embeddings.isEnabled.mockReturnValue(true);
    embeddings.embedMany.mockImplementation((texts: string[]) =>
      Promise.resolve(texts.map(() => [0.1, 0.2])),
    );
    prisma.$executeRaw.mockResolvedValue(2);

    await service.trainDocument('doc-1', 'company-1');

    const chunks = (
      (prisma.chunk.createMany.mock.calls[0] as unknown[])[0] as {
        data: Array<{ content: string }>;
      }
    ).data.map((chunk) => chunk.content);
    expect(chunks.length).toBeGreaterThan(1);
    expect(embeddings.embedMany).toHaveBeenCalledTimes(1);
    expect(embeddings.embedMany).toHaveBeenCalledWith(chunks);
    expect(prisma.$executeRaw).toHaveBeenCalledTimes(1);
    const values = (prisma.$executeRaw.mock.calls[0] as unknown[]).slice(1);
    expect(values).toEqual([
      chunks.map((_, index) => index),
      chunks.map(() => '[0.1,0.2]'),
      'doc-1',
    ]);
  });

  it('completes training when embeddings fail', async () => {
    mockSuccessfulTraining();
    embeddings.isEnabled.mockReturnValue(true);
    embeddings.embedMany.mockResolvedValue(null);

    await expect(service.trainDocument('doc-1', 'company-1')).resolves.toEqual({
      id: 'job-1',
      status: 'COMPLETED',
    });
    expect(prisma.$executeRaw).not.toHaveBeenCalled();
  });

  it('completes training when saving embeddings fails', async () => {
    mockSuccessfulTraining();
    embeddings.isEnabled.mockReturnValue(true);
    embeddings.embedMany.mockResolvedValue([[0.1]]);
    prisma.$executeRaw.mockRejectedValue(new Error('db down'));

    await expect(service.trainDocument('doc-1', 'company-1')).resolves.toEqual({
      id: 'job-1',
      status: 'COMPLETED',
    });
  });

  it('trains a document into chunks', async () => {
    prisma.document.findFirst.mockResolvedValue({
      id: 'doc-1',
      extractedText: 'Contenido de prueba para chunking del documento.',
      status: 'UPLOADED',
      knowledgeBase: { agentId: 'agent-1' },
    });
    prisma.trainingJob.create.mockResolvedValue({ id: 'job-1' });
    prisma.document.update.mockResolvedValue({});
    prisma.chunk.deleteMany.mockResolvedValue({});
    prisma.chunk.createMany.mockResolvedValue({ count: 1 });
    prisma.company.findFirst.mockResolvedValue({
      id: 'company-1',
      onboardingStep: 'AGENT_CONFIG',
      onboardingCompleted: false,
      onboardingCompletedAt: null,
    });
    prisma.company.update.mockResolvedValue({});
    prisma.trainingJob.update.mockResolvedValue({
      id: 'job-1',
      status: 'COMPLETED',
      progress: 100,
    });

    await expect(service.trainDocument('doc-1', 'company-1')).resolves.toEqual({
      id: 'job-1',
      status: 'COMPLETED',
      progress: 100,
    });
    expect(prisma.chunk.createMany).toHaveBeenCalled();
    expect(prisma.company.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'company-1' },
        data: { onboardingStep: 'KNOWLEDGE' },
      }),
    );
  });

  it('rejects documents without extracted text', async () => {
    prisma.document.findFirst.mockResolvedValue({
      id: 'doc-1',
      extractedText: null,
      status: 'UPLOADED',
      knowledgeBase: { agentId: 'agent-1' },
    });

    await expect(
      service.trainDocument('doc-1', 'company-1'),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('throws when document is missing', async () => {
    prisma.document.findFirst.mockResolvedValue(null);

    await expect(
      service.trainDocument('doc-1', 'company-1'),
    ).rejects.toBeInstanceOf(NotFoundException);
  });
});
