import { z } from 'zod';

/** Upper bounds that keep one drawing well under the API body limit. */
export const DRAWING_MAX_ELEMENTS = 5000;
export const DRAWING_TITLE_MAX = 200;

/**
 * Elements are owned by the Draw editor and change shape as it grows, so the
 * API only checks what it relies on (an id and a type) and stores the rest as is.
 */
export const DrawingElementSchema = z.looseObject({
  id: z.string().min(1).max(64),
  type: z.string().min(1).max(32),
});

const TitleSchema = z.string().trim().min(1, 'Title is required').max(DRAWING_TITLE_MAX);
const ElementsSchema = z.array(DrawingElementSchema).max(DRAWING_MAX_ELEMENTS);

export const CreateDrawingSchema = z.object({
  title: TitleSchema.default('Untitled diagram'),
  elements: ElementsSchema.default([]),
});

export const UpdateDrawingSchema = z
  .object({
    title: TitleSchema.optional(),
    elements: ElementsSchema.optional(),
  })
  .refine((v) => v.title !== undefined || v.elements !== undefined, {
    message: 'Nothing to update',
  });

export type DrawingElementInput = z.infer<typeof DrawingElementSchema>;
export type CreateDrawingInput = z.infer<typeof CreateDrawingSchema>;
export type UpdateDrawingInput = z.infer<typeof UpdateDrawingSchema>;

export interface DrawingSummaryDto {
  id: string;
  title: string;
  elementCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface DrawingDto extends DrawingSummaryDto {
  elements: DrawingElementInput[];
}
