import { z } from 'zod';

export const phoneSchema = z.string().trim().regex(/^\+?[0-9 ]{6,20}$/, 'invalid_phone');
export const nameSchema = z.string().trim().min(2, 'too_short').max(120, 'too_long');

export const reservationRequestSchema = z.object({
  branchId: z.string().uuid(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  time: z.string().regex(/^\d{2}:\d{2}(:\d{2})?$/),
  partySize: z.number().int().min(1).max(500),
  seatingPreference: z.enum(['no_preference', 'indoor', 'outdoor']).default('no_preference'),
  specialRequests: z.string().trim().max(1000).optional(),
  contactName: nameSchema,
  contactPhone: phoneSchema,
  contactEmail: z.string().trim().email().optional().or(z.literal('')),
  policyAcknowledged: z.literal(true, { errorMap: () => ({ message: 'policy_not_acknowledged' }) }),
  idempotencyKey: z.string().min(8).max(100),
});
export type ReservationRequest = z.infer<typeof reservationRequestSchema>;

export const signUpSchema = z.object({
  fullName: nameSchema,
  email: z.string().trim().email('invalid_email'),
  password: z.string().min(8, 'weak_password'),
  phone: phoneSchema.optional().or(z.literal('')),
});

export const signInSchema = z.object({
  email: z.string().trim().email('invalid_email'),
  password: z.string().min(1, 'required'),
});

export const rejectReasonSchema = z.string().trim().min(3, 'reason_required').max(500);

/** Map the input to the create_reservation RPC argument names. */
export function toCreateReservationArgs(input: ReservationRequest) {
  return {
    p_branch_id: input.branchId,
    p_date: input.date,
    p_time: input.time,
    p_party_size: input.partySize,
    p_contact_name: input.contactName,
    p_contact_phone: input.contactPhone,
    p_idempotency_key: input.idempotencyKey,
    p_policy_acknowledged: input.policyAcknowledged,
    p_seating_preference: input.seatingPreference,
    p_special_requests: input.specialRequests || null,
    p_contact_email: input.contactEmail || null,
  };
}
