const { createClient } = require('@supabase/supabase-js');
const fs = require('fs');
const envFile = fs.readFileSync('.env', 'utf8');
const envUrl = envFile.match(/REACT_APP_SUPABASE_URL=(.*)/)[1];
const envKey = envFile.match(/REACT_APP_SUPABASE_ANON_KEY=(.*)/)[1];
const supabase = createClient(envUrl, envKey);

async function run() {
    const { count } = await supabase
        .from('academic_records')
        .select('*', { count: 'exact', head: true })
        .eq('assessment_type', 'First Term 2026');
    console.log("Total records for First Term 2026:", count);
}
run();
