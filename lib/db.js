import { createClient } from '@supabase/supabase-js';
export const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL || 'http://localhost', process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || 'missing');
export const total = items => items.reduce((a, i) => a + i.price * i.qty, 0);
