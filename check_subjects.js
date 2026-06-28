const { createClient } = require('@supabase/supabase-js');
const fs = require('fs');
const envFile = fs.readFileSync('.env', 'utf8');
const envUrl = envFile.match(/REACT_APP_SUPABASE_URL=(.*)/)[1];
const envKey = envFile.match(/REACT_APP_SUPABASE_ANON_KEY=(.*)/)[1];
const supabase = createClient(envUrl, envKey);

async function run() {
    const { data: mappings } = await supabase.from('class_subjects').select('class_id, classes(class_name), subject_name, subject_teacher_id, teachers(full_name)').in('class_id', [
      "2d94c5d5-da46-47e4-beda-0f4bd9818217",
      "4910101b-7d62-40b3-902c-f7414a533904"
    ]);
    
    const missingTeachers = mappings.filter(m => m.teachers.full_name === 'Adhnan CP' || m.teachers.full_name === 'Rahil');
    console.log(missingTeachers);
}
run();
