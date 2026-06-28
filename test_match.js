const { createClient } = require('@supabase/supabase-js');
const fs = require('fs');
const envFile = fs.readFileSync('.env', 'utf8');
const envUrl = envFile.match(/REACT_APP_SUPABASE_URL=(.*)/)[1];
const envKey = envFile.match(/REACT_APP_SUPABASE_ANON_KEY=(.*)/)[1];
const supabase = createClient(envUrl, envKey);

async function run() {
    const { data: records } = await supabase.from('academic_records').select('title, teacher_id').eq('teacher_id', "8733266f-bda0-4932-a3f3-1082a8124970").eq('assessment_type', 'First Term 2026');
    console.log("Records for teacher:", records.length);
    const cleanFieldName = "assignment 2";
    records.forEach(r => {
        const parts = r.title.split('-');
        if (parts.length >= 2) {
            const val = parts[1].trim().replace(/\s+/g, ' ').toLowerCase();
            if (val === cleanFieldName) {
                console.log("MATCH:", r.title);
            } else {
                console.log("NO MATCH:", r.title, `(parsed: '${val}')`);
            }
        }
    });
}
run();
