const { createClient } = require('@supabase/supabase-js');
const fs = require('fs');
const envFile = fs.readFileSync('.env', 'utf8');
const envUrl = envFile.match(/REACT_APP_SUPABASE_URL=(.*)/)[1];
const envKey = envFile.match(/REACT_APP_SUPABASE_ANON_KEY=(.*)/)[1];
const supabase = createClient(envUrl, envKey);

async function run() {
    const { data: records } = await supabase.from('academic_records').select('*').eq('assessment_type', 'test term');
    console.log("Records for test term:", records.length);
    console.log("Unique teachers:", new Set(records.map(r => r.teacher_id)).size);
    console.log("Unique students:", new Set(records.map(r => r.student_id)).size);
}
run();
