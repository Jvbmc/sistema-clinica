import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { simulacaoAtiva } from './simulacao/estado'

// Na simulação, as telas falam com uma imitação em memória (carregada à parte); nada vai ao servidor.
export const supabase: SupabaseClient = simulacaoAtiva()
  ? ((await import('./simulacao')).cliente as unknown as SupabaseClient)
  : createClient(import.meta.env.VITE_SUPABASE_URL, import.meta.env.VITE_SUPABASE_ANON_KEY)
