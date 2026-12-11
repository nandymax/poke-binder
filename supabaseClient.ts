import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL ?? 'https://giuonpprdqmpehsxqivx.supabase.co';
const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? 'sb_publishable_KGrvo2ZZhRKga-XOaKGEmQ_zdvUTKIR';

export const supabase = createClient(supabaseUrl, supabaseAnonKey);