const { createClient } = require('@supabase/supabase-js');
const fs = require('fs');
const envFile = fs.readFileSync('.env', 'utf8');
const envUrl = envFile.match(/REACT_APP_SUPABASE_URL=(.*)/)[1];
const envKey = envFile.match(/REACT_APP_SUPABASE_ANON_KEY=(.*)/)[1];
const supabase = createClient(envUrl, envKey);

async function run() {
    const { data: terms } = await supabase.from('academic_terms').select('id, term_name, evaluation_fields, applicable_classes').eq('term_name', 'First Term 2026');
    console.log(JSON.stringify(terms, null, 2));
}
run();
