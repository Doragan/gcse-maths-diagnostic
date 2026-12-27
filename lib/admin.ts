import { getUser } from './auth'
import { supabase } from './supabase'
import { throwIfFailed } from './loadFailure'

export async function checkIsAdmin(): Promise<boolean> {
  const user = await getUser()
  if (!user) return false

  const { data, error } = await supabase
    .from('teachers')
    .select('is_admin')
    .eq('id', user.id)
    .single()

  throwIfFailed(error)
  return data?.is_admin === true
}