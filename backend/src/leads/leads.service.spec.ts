import { Test, TestingModule } from '@nestjs/testing';

import { PrismaService } from '../database/prisma.service';
import { WidgetStatus } from '../generated/prisma/client';
import { LeadsService, csvCell, normalizePhone } from './leads.service';

describe('LeadsService', () => {
  let service: LeadsService;

  const prisma = {
    widget: { findFirst: jest.fn() },
    conversation: { findFirst: jest.fn() },
    lead: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
  };

  const widget = {
    id: 'widget-1',
    status: WidgetStatus.ACTIVE,
    allowedDomains: ['nuvcore.cl'],
    requireLeadForm: true,
    agent: {
      id: 'agent-1',
      companyId: 'company-1',
      status: 'ACTIVE',
      company: { status: 'ACTIVE', website: null },
    },
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    prisma.widget.findFirst.mockResolvedValue(widget);

    const module: TestingModule = await Test.createTestingModule({
      providers: [LeadsService, { provide: PrismaService, useValue: prisma }],
    }).compile();

    service = module.get<LeadsService>(LeadsService);
  });

  describe('createPublic', () => {
    it('creates a new lead with normalized email and phone', async () => {
      prisma.lead.findFirst.mockResolvedValue(null);
      prisma.lead.create.mockResolvedValue({ id: 'lead-1' });

      await service.createPublic(
        'widget-1',
        { name: 'Ñandú', email: 'Ana@Mail.CL', phone: '+56 9 1234-5678' },
        'https://nuvcore.cl',
      );

      expect(prisma.lead.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            companyId: 'company-1',
            agentId: 'agent-1',
            name: 'Ñandú',
            email: 'ana@mail.cl',
            phone: '+56912345678',
          }),
        }),
      );
      expect(prisma.lead.update).not.toHaveBeenCalled();
    });

    it('reuses an existing lead with the same email instead of duplicating', async () => {
      prisma.lead.findFirst.mockResolvedValue({
        id: 'lead-1',
        email: 'ana@mail.cl',
        phone: null,
        notes: null,
        conversationId: null,
      });
      prisma.lead.update.mockResolvedValue({ id: 'lead-1' });

      const result = await service.createPublic(
        'widget-1',
        { name: 'Ana', email: 'ANA@mail.cl', phone: '+56912345678' },
        'https://nuvcore.cl',
      );

      expect(result).toEqual({ id: 'lead-1' });
      expect(prisma.lead.create).not.toHaveBeenCalled();
      expect(prisma.lead.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'lead-1' },
          data: { name: 'Ana', phone: '+56912345678' },
        }),
      );
    });
  });

  describe('exportCsv', () => {
    it('uses UTF-8 BOM, semicolon separator and CRLF', async () => {
      prisma.lead.findMany.mockResolvedValue([
        {
          id: 'lead-1',
          name: 'José Ñúñez',
          email: 'jose@mail.cl',
          phone: '+56912345678',
          notes: 'Quiere cotización; urgente',
          conversationId: null,
          createdAt: new Date('2026-11-30T14:05:00Z'),
          agent: { id: 'agent-1', name: 'Sophia' },
        },
      ]);

      const csv = await service.exportCsv('company-1');

      expect(csv.startsWith('﻿"Nombre";"Correo";"Teléfono"')).toBe(true);
      expect(csv).toContain(
        '"José Ñúñez";"jose@mail.cl";"+56912345678";"Sophia";"2026-11-30 14:05";"Quiere cotización; urgente"\r\n',
      );
    });
  });

  it('normalizePhone keeps only digits and a leading plus', () => {
    expect(normalizePhone(' +56 (9) 1234-5678 ')).toBe('+56912345678');
    expect(normalizePhone('9 1234 5678')).toBe('912345678');
  });

  it('csvCell neutralizes formulas but not phone numbers', () => {
    expect(csvCell('=HYPERLINK("x")')).toBe('"\'=HYPERLINK(""x"")"');
    expect(csvCell('+56 9 1234')).toBe('"+56 9 1234"');
  });
});
