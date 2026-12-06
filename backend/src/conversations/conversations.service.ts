import {
  Injectable,
  Logger,
  NotFoundException,
  ForbiddenException,
} from '@nestjs/common';

import { softAdvanceOnboarding } from '../companies/onboarding';
import { PrismaService } from '../database/prisma.service';
import {
  EmbeddingsService,
  toVectorLiteral,
} from '../embeddings/embeddings.service';
import {
  ConversationChannel,
  ConversationStatus,
  DocumentStatus,
  MessageRole,
} from '../generated/prisma/client';
import { OnboardingStep } from '../generated/prisma/enums';
import { TestChatDto } from './dto/test-chat.dto';
import {
  mergeHybridResults,
  RETRIEVAL_LIMIT,
  type SemanticMatch,
} from './hybrid-retrieval';
import { LlmChatService } from './llm-chat.service';
import { rankKnowledgeChunks } from './knowledge-match';
import { composeConversationalReply } from './reply-composer';

@Injectable()
export class ConversationsService {
  private readonly logger = new Logger(ConversationsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly llmChat: LlmChatService,
    private readonly embeddings: EmbeddingsService,
  ) {}

  async testChat(companyId: string, agentId: string, data: TestChatDto) {
    return this.chat({
      companyId,
      agentId,
      message: data.message,
      conversationId: data.conversationId,
      channel: ConversationChannel.TEST_CHAT,
      requireActiveAgent: false,
    });
  }

  async widgetChat(input: {
    companyId: string;
    agentId: string;
    message: string;
    conversationId?: string;
    visitorName?: string;
    visitorContact?: string;
    requireLeadForm?: boolean;
  }) {
    return this.chat({
      companyId: input.companyId,
      agentId: input.agentId,
      message: input.message,
      conversationId: input.conversationId,
      channel: ConversationChannel.WIDGET,
      requireActiveAgent: true,
      visitorName: input.visitorName,
      visitorContact: input.visitorContact,
      requireLeadForm: input.requireLeadForm ?? false,
    });
  }

  private async chat(input: {
    companyId: string;
    agentId: string;
    message: string;
    conversationId?: string;
    channel:
      | typeof ConversationChannel.TEST_CHAT
      | typeof ConversationChannel.WIDGET;
    requireActiveAgent: boolean;
    visitorName?: string;
    visitorContact?: string;
    requireLeadForm?: boolean;
  }) {
    const agent = await this.prisma.agent.findFirst({
      where: {
        id: input.agentId,
        companyId: input.companyId,
        status: {
          not: 'ARCHIVED',
        },
      },
      select: {
        id: true,
        name: true,
        tone: true,
        instructions: true,
        welcomeMessage: true,
        status: true,
        company: {
          select: { name: true, status: true },
        },
      },
    });

    if (!agent) {
      throw new NotFoundException('Agente no encontrado');
    }

    if (
      agent.company.status === 'SUSPENDED' ||
      agent.company.status === 'ARCHIVED'
    ) {
      throw new ForbiddenException(
        'La empresa no puede conversar en su estado actual',
      );
    }

    if (input.requireActiveAgent && agent.status !== 'ACTIVE') {
      throw new ForbiddenException('El agente no está activo');
    }

    let conversationId = input.conversationId;
    // El widget crea el lead antes de que exista la conversación y lo enlaza
    // después (PATCH del lead), así que también cuenta el contacto que llega
    // en el propio chat o que quedó guardado en la conversación.
    let hasLead = Boolean(input.visitorContact?.trim());

    if (conversationId) {
      const existing = await this.prisma.conversation.findFirst({
        where: {
          id: conversationId,
          companyId: input.companyId,
          agentId: input.agentId,
          channel: input.channel,
        },
        select: {
          id: true,
          visitorContact: true,
          _count: { select: { leads: true } },
        },
      });

      if (!existing) {
        throw new NotFoundException('Conversación no encontrada');
      }

      hasLead =
        hasLead ||
        existing._count.leads > 0 ||
        Boolean(existing.visitorContact?.trim());
    } else {
      const created = await this.prisma.conversation.create({
        data: {
          companyId: input.companyId,
          agentId: input.agentId,
          channel: input.channel,
          status: ConversationStatus.OPEN,
          visitorName: input.visitorName,
          visitorContact: input.visitorContact,
        },
        select: { id: true },
      });
      conversationId = created.id;
    }

    const messageSelect = {
      id: true,
      role: true,
      content: true,
      createdAt: true,
    } as const;

    const history = (
      await this.prisma.message.findMany({
        where: { conversationId },
        orderBy: { createdAt: 'desc' },
        take: 16,
        select: messageSelect,
      })
    ).reverse();

    const visitorMessage = await this.prisma.message.create({
      data: {
        conversationId,
        role: MessageRole.VISITOR,
        content: input.message,
      },
      select: messageSelect,
    });

    const retrieved = await this.retrieveRelevantChunks(
      input.agentId,
      input.message,
      agent.company.name,
    );
    const contextChunks = retrieved.chunks;

    const profile = {
      name: agent.name,
      tone: agent.tone,
      instructions: agent.instructions,
      companyName: agent.company.name,
    };

    const llmReply = await this.llmChat.generateReply({
      agent: profile,
      message: input.message,
      chunks: contextChunks,
      history: history
        .filter(
          (message) =>
            message.role === MessageRole.VISITOR ||
            message.role === MessageRole.ASSISTANT,
        )
        .map((message) => ({
          role:
            message.role === MessageRole.VISITOR
              ? ('visitor' as const)
              : ('assistant' as const),
          content: message.content,
        })),
      visitor: {
        hasLead,
        requireLeadForm: input.requireLeadForm ?? false,
      },
    });

    const assistantContent =
      llmReply ??
      composeConversationalReply({
        agent: profile,
        message: input.message,
        chunks: contextChunks,
        hasKnowledge: retrieved.hasKnowledge,
      });

    const assistantMessage = await this.prisma.message.create({
      data: {
        conversationId,
        role: MessageRole.ASSISTANT,
        content: assistantContent,
      },
      select: messageSelect,
    });

    if (input.channel === ConversationChannel.TEST_CHAT) {
      await softAdvanceOnboarding(
        this.prisma,
        input.companyId,
        OnboardingStep.KNOWLEDGE,
        OnboardingStep.TEST_CHAT,
      );
    }

    const messages = [...history, visitorMessage, assistantMessage];

    return {
      conversationId,
      agentId: input.agentId,
      messages,
      sources: contextChunks
        .filter((chunk) => chunk.documentId !== 'company-meta')
        .map((chunk) => ({
          chunkId: chunk.id,
          documentId: chunk.documentId,
          excerpt: chunk.content.slice(0, 180),
        })),
    };
  }

  async listByAgent(agentId: string, companyId: string) {
    const agent = await this.prisma.agent.findFirst({
      where: { id: agentId, companyId },
      select: { id: true },
    });

    if (!agent) {
      throw new NotFoundException('Agente no encontrado');
    }

    return this.prisma.conversation.findMany({
      where: { agentId, companyId },
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        channel: true,
        status: true,
        visitorName: true,
        startedAt: true,
        createdAt: true,
        _count: {
          select: { messages: true },
        },
        messages: {
          orderBy: { createdAt: 'asc' },
          take: 1,
          select: { content: true },
        },
      },
    });
  }

  async findOne(agentId: string, conversationId: string, companyId: string) {
    const conversation = await this.prisma.conversation.findFirst({
      where: { id: conversationId, agentId, companyId },
      select: {
        id: true,
        channel: true,
        status: true,
        visitorName: true,
        startedAt: true,
        messages: {
          orderBy: { createdAt: 'asc' },
          select: {
            id: true,
            role: true,
            content: true,
            createdAt: true,
          },
        },
      },
    });

    if (!conversation) {
      throw new NotFoundException('Conversación no encontrada');
    }

    return conversation;
  }

  private async retrieveRelevantChunks(
    agentId: string,
    message: string,
    companyName: string,
  ) {
    const chunks = await this.prisma.chunk.findMany({
      where: {
        document: {
          status: DocumentStatus.PROCESSED,
          knowledgeBase: {
            agentId,
          },
        },
      },
      select: {
        id: true,
        documentId: true,
        content: true,
      },
      take: 200,
      orderBy: { sortOrder: 'asc' },
    });

    const asksCompanyName =
      /\b(c[oó]mo se llama|nombre de (la )?(empresa|compa[nñ][ií]a)|qu[eé] empresa)\b/i.test(
        message,
      );

    const companyChunk = {
      id: 'company-meta',
      documentId: 'company-meta',
      content: `La empresa se llama ${companyName}.`,
    };

    const hasKnowledge = chunks.length > 0;

    if (asksCompanyName) {
      return { chunks: [companyChunk], hasKnowledge };
    }

    if (!hasKnowledge) {
      return { chunks: [], hasKnowledge: false };
    }

    const semantic = await this.semanticSearch(agentId, message);

    if (!semantic) {
      return {
        chunks: rankKnowledgeChunks(chunks, message),
        hasKnowledge: true,
      };
    }

    return {
      chunks: mergeHybridResults({
        semantic: semantic.matches,
        chunks,
        pendingIds: semantic.pendingIds,
        message,
      }),
      hasKnowledge: true,
    };
  }

  /**
   * Búsqueda por similitud coseno con pgvector. Devuelve `null` cuando hay
   * que usar solo palabras clave: sin API key, sin chunks con embedding o si
   * falla OpenAI/la consulta.
   */
  private async semanticSearch(
    agentId: string,
    message: string,
  ): Promise<{ matches: SemanticMatch[]; pendingIds: Set<string> } | null> {
    if (!this.embeddings.isEnabled()) {
      return null;
    }

    try {
      const [coverage] = await this.prisma.$queryRaw<
        Array<{ embedded: number | bigint; pending: string[] | null }>
      >`
        SELECT
          COUNT(*) FILTER (WHERE c."embedding" IS NOT NULL) AS embedded,
          ARRAY_AGG(c."id"::text) FILTER (WHERE c."embedding" IS NULL) AS pending
        FROM "chunks" c
        JOIN "documents" d ON d."id" = c."documentId"
        JOIN "knowledge_bases" kb ON kb."id" = d."knowledgeBaseId"
        WHERE kb."agentId" = ${agentId}::uuid
          AND d."status" = 'PROCESSED'
      `;

      // Nada entrenado con embeddings todavía: no vale la pena llamar a OpenAI.
      if (!coverage || Number(coverage.embedded) === 0) {
        return null;
      }
      const pending = coverage.pending ?? [];

      const vector = await this.embeddings.embed(message);
      if (!vector) {
        return null;
      }

      const literal = toVectorLiteral(vector);
      const rows = await this.prisma.$queryRaw<
        Array<{
          id: string;
          documentId: string;
          content: string;
          similarity: number;
        }>
      >`
        SELECT c."id", c."documentId", c."content",
               1 - (c."embedding" <=> ${literal}::vector) AS similarity
        FROM "chunks" c
        JOIN "documents" d ON d."id" = c."documentId"
        JOIN "knowledge_bases" kb ON kb."id" = d."knowledgeBaseId"
        WHERE kb."agentId" = ${agentId}::uuid
          AND d."status" = 'PROCESSED'
          AND c."embedding" IS NOT NULL
        ORDER BY c."embedding" <=> ${literal}::vector
        LIMIT ${RETRIEVAL_LIMIT}
      `;

      return {
        matches: rows.map((row) => ({
          ...row,
          similarity: Number(row.similarity),
        })),
        pendingIds: new Set(pending),
      };
    } catch (error) {
      this.logger.warn(
        `Búsqueda semántica falló, se usan palabras clave: ${
          error instanceof Error ? error.message : 'error desconocido'
        }`,
      );
      return null;
    }
  }
}
