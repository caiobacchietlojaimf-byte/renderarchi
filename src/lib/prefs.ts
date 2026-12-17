import type { Session } from '@supabase/supabase-js'
import { LIGHTS, type LightId } from './lights'
import { supabase } from './supabase'

// Ficam na conta (user_metadata), então acompanham a pessoa em qualquer computador.
export interface Prefs { name: string; office: string; light: LightId; notes: string }

export function readPrefs(session: Session): Prefs {
  const data = session.user.user_metadata
  return {
    name: String(data.name ?? ''),
    office: String(data.office ?? ''),
    light: LIGHTS.find(({ id }) => id === data.light)?.id ?? 'dia',
    notes: String(data.notes ?? ''),
  }
}

export async function savePrefs(change: Partial<Prefs>) {
  const { error } = await supabase.auth.updateUser({ data: change })
  if (error) throw new Error('Não foi possível salvar. Tente de novo.')
}
