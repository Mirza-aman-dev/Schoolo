const { createClient } = require('@supabase/supabase-js');
const fs = require('fs');
const envFile = fs.readFileSync('.env', 'utf8');
const envUrl = envFile.match(/REACT_APP_SUPABASE_URL=(.*)/)[1];
const envKey = envFile.match(/REACT_APP_SUPABASE_ANON_KEY=(.*)/)[1];
const supabase = createClient(envUrl, envKey);

async function run() {
    const { count, error } = await supabase
        .from('academic_records')
        .select('*', { count: 'exact', head: true })
        .eq('school_id', 'ec689a95-5db4-4f40-8bda-69a4c0cd9f38');
        
    console.log("Total records:", count);
}
run();
