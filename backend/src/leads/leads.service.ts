import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import { PrismaService } from '../database/prisma.service';
import { WidgetStatus } from '../generated/prisma/client';
import { isWidgetOriginAllowed } from '../widgets/origin-policy';

import { CreatePublicLeadDto } from './dto/create-public-lead.dto';
import { UpdatePublicLeadDto } from './dto/update-public-lead.dto';

const leadSelect = {
  id: true,
  name: true,
  email: true,
  phone: true,
  notes: true,
  conversationId: true,
  createdAt: true,
  agent: {
    select: {
      id: true,
      name: true,
    },
  },
} as const;

@Injectable()
export class LeadsService {
  constructor(private readonly prisma: PrismaService) {}

  async list(companyId: string, agentId?: string) {
    return this.prisma.lead.findMany({
      where: {
        companyId,
        ...(agentId ? { agentId } : {}),
      },
      select: leadSelect,
      orderBy: { createdAt: 'desc' },
    });
  }

  async exportCsv(companyId: string, agentId?: string) {
    const leads = await this.list(companyId, agentId);
    const header = ['Nombre', 'Correo', 'Teléfono', 'Agente', 'Fecha', 'Notas'];
    const rows = leads.map((lead) => [
      lead.name,
      lead.email ?? '',
      lead.phone ?? '',
      lead.agent.name,
      formatCsvDate(lead.createdAt),
      lead.notes ?? '',
    ]);

    // BOM UTF-8 + ';' + CRLF: Excel en configuraci\u00F3n regional espa\u00F1ola usa
    // ';' como separador de listas y necesita el BOM para leer tildes y \u00F1.
    // No se usa la l\u00EDnea "sep=;" porque hace que Excel ignore el BOM.
    const body = [header, ...rows]
      .map((row) => row.map(csvCell).join(CSV_SEPARATOR))
      .join('\r\n');

    return `\uFEFF${body}\r\n`;
  }

  async createPublic(
    widgetId: string,
    data: CreatePublicLeadDto,
    requestOrigin?: string,
  ) {
    const widget = await this.loadPublicWidget(widgetId, requestOrigin);
    const email = data.email?.toLowerCase();
    const phone = data.phone ? normalizePhone(data.phone) : undefined;

    if (!email && !phone) {
      throw new BadRequestException('Indicá un correo o un WhatsApp');
    }

    if (phone && phone.replace(/\D/g, '').length < 6) {
      throw new BadRequestException('El teléfono es demasiado corto');
    }

    const companyId = widget.agent.companyId;
    const agentId = widget.agent.id;
    const conversationId = await this.resolveConversation(
      companyId,
      agentId,
      data.conversationId,
    );

    const publicSelect = {
      id: true,
      name: true,
      email: true,
      phone: true,
    } as const;

    // Evita duplicados: si el mismo contacto (correo o teléfono) ya dejó sus
    // datos con este agente, se reutiliza el lead y solo se completan huecos.
    const existing = await this.prisma.lead.findFirst({
      where: {
        companyId,
        agentId,
        OR: [
          ...(email
            ? [{ email: { equals: email, mode: 'insensitive' as const } }]
            : []),
          ...(phone ? [{ phone }] : []),
        ],
      },
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        email: true,
        phone: true,
        notes: true,
        conversationId: true,
      },
    });

    if (existing) {
      return this.prisma.lead.update({
        where: { id: existing.id },
        data: {
          name: data.name,
          ...(!existing.email && email ? { email } : {}),
          ...(!existing.phone && phone ? { phone } : {}),
          ...(!existing.notes && data.notes ? { notes: data.notes } : {}),
          ...(!existing.conversationId && conversationId
            ? { conversationId }
            : {}),
        },
        select: publicSelect,
      });
    }

    return this.prisma.lead.create({
      data: {
        companyId,
        agentId,
        conversationId,
        name: data.name,
        email,
        phone,
        notes: data.notes,
      },
      select: publicSelect,
    });
  }

  async updatePublic(
    widgetId: string,
    leadId: string,
    data: UpdatePublicLeadDto,
    requestOrigin?: string,
  ) {
    const widget = await this.loadPublicWidget(widgetId, requestOrigin);

    if (!data.notes && !data.conversationId) {
      throw new BadRequestException('No hay datos para actualizar');
    }

    const lead = await this.prisma.lead.findFirst({
      where: {
        id: leadId,
        companyId: widget.agent.companyId,
        agentId: widget.agent.id,
      },
      select: { id: true },
    });

    if (!lead) {
      throw new NotFoundException('Prospecto no encontrado');
    }

    const conversationId = await this.resolveConversation(
      widget.agent.companyId,
      widget.agent.id,
      data.conversationId,
    );

    return this.prisma.lead.update({
      where: { id: lead.id },
      data: {
        ...(data.notes ? { notes: data.notes } : {}),
        ...(conversationId ? { conversationId } : {}),
      },
      select: {
        id: true,
        notes: true,
        conversationId: true,
      },
    });
  }

  private async resolveConversation(
    companyId: string,
    agentId: string,
    conversationId?: string,
  ) {
    if (!conversationId) return null;

    const conversation = await this.prisma.conversation.findFirst({
      where: { id: conversationId, companyId, agentId },
      select: { id: true },
    });

    if (!conversation) {
      throw new BadRequestException('La conversación no pertenece a este agente');
    }

    return conversation.id;
  }

  private async loadPublicWidget(widgetId: string, requestOrigin?: string) {
    const widget = await this.prisma.widget.findFirst({
      where: {
        id: widgetId,
        status: WidgetStatus.ACTIVE,
      },
      select: {
        id: true,
        allowedDomains: true,
        requireLeadForm: true,
        agent: {
          select: {
            id: true,
            companyId: true,
            status: true,
            company: {
              select: { status: true, website: true },
            },
          },
        },
      },
    });

    if (!widget) {
      throw new NotFoundException('Widget no encontrado');
    }

    if (!widget.requireLeadForm) {
      throw new ForbiddenException('Este widget no está pidiendo datos de contacto');
    }

    if (widget.agent.status !== 'ACTIVE') {
      throw new ForbiddenException('El agente no está activo');
    }

    if (
      widget.agent.company.status === 'SUSPENDED' ||
      widget.agent.company.status === 'ARCHIVED'
    ) {
      throw new ForbiddenException('El widget no está disponible');
    }

    const allowed = [
      ...widget.allowedDomains,
      widget.agent.company.website ?? '',
    ];

    if (
      !isWidgetOriginAllowed(requestOrigin, allowed, {
        allowLoopback: process.env.NODE_ENV !== 'production',
      })
    ) {
      throw new ForbiddenException('Origen no permitido para este widget');
    }

    return widget;
  }
}

const CSV_SEPARATOR = ';';

/** Deja solo dígitos y un '+' inicial: "+56 9 1234-5678" → "+56912345678". */
export function normalizePhone(value: string) {
  const trimmed = value.trim();
  const digits = trimmed.replace(/\D/g, '');
  return trimmed.startsWith('+') ? `+${digits}` : digits;
}

function formatCsvDate(date: Date) {
  // "YYYY-MM-DD HH:mm" (UTC): Excel lo reconoce como fecha, a diferencia del ISO con "T".
  return date.toISOString().slice(0, 16).replace('T', ' ');
}

const PHONE_LIKE = /^\+?[\d\s()-]+$/;

export function csvCell(value: string) {
  // Neutraliza inyección de fórmulas (los datos vienen de un formulario público).
  const guarded =
    /^[=+\-@\t\r]/.test(value) && !PHONE_LIKE.test(value) ? `'${value}` : value;
  return `"${guarded.replace(/"/g, '""')}"`;
}
