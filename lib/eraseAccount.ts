import type { SupabaseClient } from '@supabase/supabase-js'

/**
 * Delete an account and everything that identifies its owner. Server only,
 * service role only. Used by app/api/account/delete and app/api/cron/retention.
 *
 * Deleting the auth user cascades through `students` or `teachers`, but two
 * tables hold personal data with no such link, so they are cleared first:
 *
 *   analytics_events   rows the server writes with a student, user or teacher
 *                      id (question reports, feedback, reminder and payment
 *                      events), and messages sent from the same email address
 *   class_invitations  invitations this person accepted or was sent and, for a
 *                      teacher, every invitation to their classes, which outlive
 *                      them (20260915_class_ownership_survives_teacher.sql)
 *
 * Cleared BEFORE the account, because afterwards nothing would say whose they
 * were. If any step fails the account is kept, so it can simply be tried again.
 *
 * The email address only counts once confirmed: otherwise signing up with
 * someone else's address and deleting the account would delete their data.
 */
export async function eraseAccount(
  admin: SupabaseClient,
  userId: string,
): Promise<{ error: string | null }> {
  const { data, error: readError } = await admin.auth.admin.getUserById(userId)
  if (readError || !data?.user) return { error: readError?.message ?? 'account not found' }
  const email = data.user.email_confirmed_at ? data.user.email?.toLowerCase() ?? null : null

  for (const key of ['student_id', 'user_id', 'teacher_id']) {
    const { error } = await admin.from('analytics_events').delete().eq(`properties->>${key}`, userId)
    if (error) return { error: `analytics_events: ${error.message}` }
  }

  const { error: acceptedError } = await admin.from('class_invitations').delete().eq('accepted_by', userId)
  if (acceptedError) return { error: `class_invitations: ${acceptedError.message}` }

  if (email) {
    const { error: invitedError } = await admin.from('class_invitations').delete().eq('email', email)
    if (invitedError) return { error: `class_invitations: ${invitedError.message}` }

    // Messages keep the address as typed, so match any case. The pattern can
    // match more than it should ("_" and "*" are wildcards), so compare exactly.
    const { data: messages, error: messagesError } = await admin
      .from('analytics_events')
      .select('id, properties')
      .in('event', ['contact', 'feedback'])
      .ilike('properties->>email', email)
    if (messagesError) return { error: `analytics_events: ${messagesError.message}` }
    const ids = (messages ?? [])
      .filter(m => String(m.properties?.email).toLowerCase() === email)
      .map(m => m.id as string)
    if (ids.length > 0) {
      const { error } = await admin.from('analytics_events').delete().in('id', ids)
      if (error) return { error: `analytics_events: ${error.message}` }
    }
  }

  const { data: classes, error: classesError } = await admin.from('classes').select('id').eq('teacher_id', userId)
  if (classesError) return { error: `classes: ${classesError.message}` }
  if (classes && classes.length > 0) {
    const { error } = await admin.from('class_invitations').delete().in('class_id', classes.map(c => c.id as string))
    if (error) return { error: `class_invitations: ${error.message}` }
  }

  const { error } = await admin.auth.admin.deleteUser(userId)
  return { error: error?.message ?? null }
}
