import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
dotenv.config();
const supabase = createClient(process.env.REACT_APP_SUPABASE_URL, process.env.REACT_APP_SUPABASE_ANON_KEY);

async function test() {
  const { data, error } = await supabase.from('classes').insert([{ school_id: 'TEST', class_name: 'TEST', total_periods: 8 }]);
  console.log("insert data:", data, "error:", error?.message);
}
test();
