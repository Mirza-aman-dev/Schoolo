const { createClient } = require('@supabase/supabase-js');
const fs = require('fs');
const envFile = fs.readFileSync('.env', 'utf8');
const envUrl = envFile.match(/REACT_APP_SUPABASE_URL=(.*)/)[1];
const envKey = envFile.match(/REACT_APP_SUPABASE_ANON_KEY=(.*)/)[1];
const supabase = createClient(envUrl, envKey);

async function run() {
    const { data: records } = await supabase.from('academic_records').select('title, student_id, teacher_id').eq('assessment_type', 'test term');
    console.log(`Total records: ${records.length}`);
    const subjectsEntered = new Set(records.map(r => r.title.split('-')[0].trim()));
    console.log(`Unique subjects entered:`, Array.from(subjectsEntered));
}
run();
