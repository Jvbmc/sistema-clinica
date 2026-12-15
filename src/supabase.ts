import type { SupabaseClient } from '@supabase/supabase-js'
import { cliente } from './simulacao'

// O site é só a simulação: as telas falam com uma imitação em memória do cliente do Supabase,
// com as mesmas chamadas do backend real (em supabase/). Nada vai ao servidor.
export const supabase = cliente as unknown as SupabaseClient
