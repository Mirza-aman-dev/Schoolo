require('dotenv').config();
const { createClient } = require('@supabase/supabase-js');
// Need to find the supabase url and key from src/lib/supabase.js
const fs = require('fs');
const supabaseFile = fs.readFileSync('src/lib/supabase.js', 'utf8');
const urlMatch = supabaseFile.match(/const supabaseUrl = import\.meta\.env\.VITE_SUPABASE_URL \|\| ['"]([^'"]+)['"]/);
const keyMatch = supabaseFile.match(/const supabaseAnonKey = import\.meta\.env\.VITE_SUPABASE_ANON_KEY \|\| ['"]([^'"]+)['"]/);

if (!urlMatch || !keyMatch) {
  // Let's just grep the .env file instead
  const envFile = fs.readFileSync('.env', 'utf8');
  const envUrl = envFile.match(/VITE_SUPABASE_URL=(.*)/)[1];
  const envKey = envFile.match(/VITE_SUPABASE_ANON_KEY=(.*)/)[1];
  
  const supabase = createClient(envUrl, envKey);
  supabase.from('academic_records').select('*').then(({data}) => console.log(JSON.stringify(data.slice(0, 5), null, 2)));
} else {
  const supabase = createClient(urlMatch[1], keyMatch[1]);
  supabase.from('academic_records').select('*').then(({data}) => console.log(JSON.stringify(data.slice(0, 5), null, 2)));
}
