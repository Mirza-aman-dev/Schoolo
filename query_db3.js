const { createClient } = require('@supabase/supabase-js');
const fs = require('fs');
const envFile = fs.readFileSync('.env', 'utf8');
const envUrl = envFile.match(/REACT_APP_SUPABASE_URL=(.*)/)[1];
const envKey = envFile.match(/REACT_APP_SUPABASE_ANON_KEY=(.*)/)[1];

const supabase = createClient(envUrl, envKey);

async function run() {
  const { data: t } = await supabase.from('teachers').select('*').eq('id', 'afc7277f-cb20-4437-b13e-5f8ce38387cd');
  const { data: cs } = await supabase.from('class_subjects').select('*').eq('subject_teacher_id', 'afc7277f-cb20-4437-b13e-5f8ce38387cd');
  console.log("Teacher Profile:", t[0]?.subject);
  console.log("Class Subjects:", cs.map(c => c.subject_name));
}
run();
