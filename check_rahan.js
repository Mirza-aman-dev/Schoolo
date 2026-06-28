const { createClient } = require('@supabase/supabase-js');
const fs = require('fs');
const envFile = fs.readFileSync('.env', 'utf8');
const envUrl = envFile.match(/REACT_APP_SUPABASE_URL=(.*)/)[1];
const envKey = envFile.match(/REACT_APP_SUPABASE_ANON_KEY=(.*)/)[1];
const supabase = createClient(envUrl, envKey);

async function run() {
    const { data } = await supabase.from('class_subjects').select('class_id, classes(class_name), subject_name, subject_teacher_id').eq('subject_teacher_id', '41f1f1c5-4f7a-43ea-9df3-b75518729e4d');
    console.log("Rahan mappings:");
    console.log(data);
}
run();
