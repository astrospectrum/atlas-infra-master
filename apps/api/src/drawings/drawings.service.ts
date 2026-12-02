import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { sql } from 'kysely';
import type {
  CreateDrawingInput,
  DrawingDto,
  DrawingSummaryDto,
  UpdateDrawingInput,
} from '@atlas/shared';
import type { DrawingRow } from '../database/database.types';
import { DatabaseService } from '../database/database.service';

function toDto(row: DrawingRow): DrawingDto {
  const elements = Array.isArray(row.elements) ? row.elements : [];
  return {
    id: row.id,
    title: row.title,
    elementCount: elements.length,
    elements,
    createdAt: new Date(row.created_at).toISOString(),
    updatedAt: new Date(row.updated_at).toISOString(),
  };
}

/**
 * Drawings are private to their owner. Another user's drawing answers 404, the same
 * as a missing one, so ids cannot be probed.
 */
@Injectable()
export class DrawingsService {
  constructor(@Inject(DatabaseService) private readonly database: DatabaseService) {}

  async listForUser(userId: string): Promise<DrawingSummaryDto[]> {
    const rows = await this.database.db
      .selectFrom('drawings')
      .select([
        'id',
        'title',
        'created_at',
        'updated_at',
        sql<number>`jsonb_array_length(elements)`.as('element_count'),
      ])
      .where('user_id', '=', userId)
      .orderBy('updated_at', 'desc')
      .execute();

    return rows.map((r) => ({
      id: r.id,
      title: r.title,
      elementCount: Number(r.element_count),
      createdAt: new Date(r.created_at).toISOString(),
      updatedAt: new Date(r.updated_at).toISOString(),
    }));
  }

  async getById(id: string, userId: string): Promise<DrawingDto> {
    const row = await this.database.db
      .selectFrom('drawings')
      .selectAll()
      .where('id', '=', id)
      .where('user_id', '=', userId)
      .executeTakeFirst();
    if (!row) throw new NotFoundException('Drawing not found');
    return toDto(row);
  }

  async create(userId: string, input: CreateDrawingInput): Promise<DrawingDto> {
    const row = await this.database.db
      .insertInto('drawings')
      .values({
        user_id: userId,
        title: input.title,
        elements: JSON.stringify(input.elements),
      })
      .returningAll()
      .executeTakeFirstOrThrow();
    return toDto(row);
  }

  async update(id: string, userId: string, input: UpdateDrawingInput): Promise<DrawingDto> {
    const row = await this.database.db
      .updateTable('drawings')
      .set({
        ...(input.title !== undefined ? { title: input.title } : {}),
        ...(input.elements !== undefined ? { elements: JSON.stringify(input.elements) } : {}),
        updated_at: sql`now()`,
      })
      .where('id', '=', id)
      .where('user_id', '=', userId)
      .returningAll()
      .executeTakeFirst();
    if (!row) throw new NotFoundException('Drawing not found');
    return toDto(row);
  }

  async remove(id: string, userId: string): Promise<void> {
    const result = await this.database.db
      .deleteFrom('drawings')
      .where('id', '=', id)
      .where('user_id', '=', userId)
      .executeTakeFirst();
    if (Number(result.numDeletedRows) === 0) throw new NotFoundException('Drawing not found');
  }
}
