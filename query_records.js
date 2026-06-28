const { createClient } = require('@supabase/supabase-js');
const fs = require('fs');
const envFile = fs.readFileSync('.env', 'utf8');
const envUrl = envFile.match(/REACT_APP_SUPABASE_URL=(.*)/)[1];
const envKey = envFile.match(/REACT_APP_SUPABASE_ANON_KEY=(.*)/)[1];
const supabase = createClient(envUrl, envKey);

async function checkRecords() {
    const { data } = await supabase.from('academic_records').select('title, teacher_id').eq('assessment_type', 'First Term 2026').ilike('title', '%Term end examination result%');
    console.log("Found:", data.length);
    const uniqueTitles = [...new Set(data.map(d => d.title))];
    console.log(uniqueTitles);
}
checkRecords();
