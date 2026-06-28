const { createClient } = require('@supabase/supabase-js');
const fs = require('fs');
const envFile = fs.readFileSync('.env', 'utf8');
const envUrl = envFile.match(/REACT_APP_SUPABASE_URL=(.*)/)[1];
const envKey = envFile.match(/REACT_APP_SUPABASE_ANON_KEY=(.*)/)[1];
const supabase = createClient(envUrl, envKey);

async function checkRecords() {
    const { data } = await supabase.from('academic_terms').select('term_name, evaluation_fields');
    console.log(JSON.stringify(data, null, 2));
}
checkRecords();
