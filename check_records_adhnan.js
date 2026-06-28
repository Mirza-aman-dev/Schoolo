const { createClient } = require('@supabase/supabase-js');
const fs = require('fs');
const envFile = fs.readFileSync('.env', 'utf8');
const envUrl = envFile.match(/REACT_APP_SUPABASE_URL=(.*)/)[1];
const envKey = envFile.match(/REACT_APP_SUPABASE_ANON_KEY=(.*)/)[1];
const supabase = createClient(envUrl, envKey);

async function run() {
    const { data: records } = await supabase.from('academic_records').select('title, teacher_id, assessment_type').in('teacher_id', [
      "2fcd3ad0-ebea-4377-beac-394772b2a9c5",
      "8733266f-bda0-4932-a3f3-1082a8124970"
    ]);
    console.log(records);
}
run();
