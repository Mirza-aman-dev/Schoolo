const { createClient } = require('@supabase/supabase-js');
const fs = require('fs');
const envFile = fs.readFileSync('.env', 'utf8');
const envUrl = envFile.match(/REACT_APP_SUPABASE_URL=(.*)/)[1];
const envKey = envFile.match(/REACT_APP_SUPABASE_ANON_KEY=(.*)/)[1];
const supabase = createClient(envUrl, envKey);

async function run() {
    const { data: records, error } = await supabase.from('academic_records').select('*').eq('student_id', 'b8370d80-573c-467d-b5c1-c7aa3a430229').eq('assessment_type', 'First Term 2026');
    console.log("Error:", error);
    if(records) {
        console.log(records.filter(r => r.title.includes('Term end examination result')).map(r => ({title: r.title, marks: r.marks_obtained, max: r.max_marks})));
    }
}
run();
