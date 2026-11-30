import { z } from "zod";

export const baseEventEnvelopeSchema = z.object({
  eventId: z.string().min(1),
  eventType: z.string().min(1),
  eventVersion: z.number().int().positive(),
  occurredAt: z.string().datetime(),
});

export type BaseEventEnvelope = z.infer<typeof baseEventEnvelopeSchema>;
