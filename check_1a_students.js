const { createClient } = require('@supabase/supabase-js');
const fs = require('fs');
const envFile = fs.readFileSync('.env', 'utf8');
const envUrl = envFile.match(/REACT_APP_SUPABASE_URL=(.*)/)[1];
const envKey = envFile.match(/REACT_APP_SUPABASE_ANON_KEY=(.*)/)[1];
const supabase = createClient(envUrl, envKey);

async function run() {
    const { data: terms } = await supabase.from('academic_terms').select('applicable_classes').eq('term_name', 'test term');
    const classId = terms[0].applicable_classes[0];
    const { data: students } = await supabase.from('students').select('full_name').eq('class_id', classId);
    console.log(students);
}
run();
