const { createClient } = require('@supabase/supabase-js');
const fs = require('fs');
const envFile = fs.readFileSync('.env', 'utf8');
const envUrl = envFile.match(/REACT_APP_SUPABASE_URL=(.*)/)[1];
const envKey = envFile.match(/REACT_APP_SUPABASE_ANON_KEY=(.*)/)[1];
const supabase = createClient(envUrl, envKey);

async function run() {
    const { data } = await supabase.from('academic_terms').select('school_id').eq('term_name', 'First Term 2026').limit(1);
    console.log(data);
    
    const schoolId = data[0].school_id;
    const { count } = await supabase
        .from('academic_records')
        .select('*', { count: 'exact', head: true })
        .eq('school_id', schoolId);
    console.log("Total records:", count);
}
run();
