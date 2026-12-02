import { Body, Controller, Delete, Get, HttpCode, Inject, Param, Patch, Post } from '@nestjs/common';
import {
  CreateDrawingSchema,
  UpdateDrawingSchema,
  type CreateDrawingInput,
  type UpdateDrawingInput,
} from '@atlas/shared';
import { CurrentUser } from '../access-control/decorators';
import { ParseUuidPipe } from '../common/pipes/parse-uuid.pipe';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import type { UserRow } from '../database/database.types';
import { DrawingsService } from './drawings.service';

@Controller('drawings')
export class DrawingsController {
  constructor(@Inject(DrawingsService) private readonly drawings: DrawingsService) {}

  @Get()
  list(@CurrentUser() user: UserRow) {
    return this.drawings.listForUser(user.id);
  }

  @Get(':id')
  getOne(@Param('id', ParseUuidPipe) id: string, @CurrentUser() user: UserRow) {
    return this.drawings.getById(id, user.id);
  }

  @Post()
  create(
    @CurrentUser() user: UserRow,
    @Body(new ZodValidationPipe(CreateDrawingSchema)) body: CreateDrawingInput,
  ) {
    return this.drawings.create(user.id, body);
  }

  @Patch(':id')
  update(
    @Param('id', ParseUuidPipe) id: string,
    @CurrentUser() user: UserRow,
    @Body(new ZodValidationPipe(UpdateDrawingSchema)) body: UpdateDrawingInput,
  ) {
    return this.drawings.update(id, user.id, body);
  }

  @Delete(':id')
  @HttpCode(204)
  async remove(@Param('id', ParseUuidPipe) id: string, @CurrentUser() user: UserRow) {
    await this.drawings.remove(id, user.id);
  }
}
