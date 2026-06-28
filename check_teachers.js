const { createClient } = require('@supabase/supabase-js');
const fs = require('fs');
const envFile = fs.readFileSync('.env', 'utf8');
const envUrl = envFile.match(/REACT_APP_SUPABASE_URL=(.*)/)[1];
const envKey = envFile.match(/REACT_APP_SUPABASE_ANON_KEY=(.*)/)[1];
const supabase = createClient(envUrl, envKey);

async function checkExpected() {
    const { data: terms } = await supabase.from('academic_terms').select('applicable_classes').eq('term_name', 'First Term 2026');
    const applicable_classes = terms[0].applicable_classes;
    
    const { data: mappings } = await supabase.from('class_subjects').select('class_id, subject_name, subject_teacher_id, teachers(full_name)').in('class_id', applicable_classes);
    console.log("Class Subjects:", mappings);
}
checkExpected();
