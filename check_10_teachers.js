const { createClient } = require('@supabase/supabase-js');
const fs = require('fs');
const envFile = fs.readFileSync('.env', 'utf8');
const envUrl = envFile.match(/REACT_APP_SUPABASE_URL=(.*)/)[1];
const envKey = envFile.match(/REACT_APP_SUPABASE_ANON_KEY=(.*)/)[1];
const supabase = createClient(envUrl, envKey);

async function run() {
    const { data: terms } = await supabase.from('academic_terms').select('*').eq('term_name', 'First Term 2026');
    const term = terms[1];
    
    let allRecords = [];
    let hasMore = true;
    let start = 0;
    const step = 1000;
    while(hasMore) {
        const { data, error } = await supabase.from('academic_records').select('title, teacher_id').eq('assessment_type', term.term_name).range(start, start + step - 1);
        if(error || !data || data.length === 0) hasMore = false;
        else {
            allRecords = [...allRecords, ...data];
            if(data.length < step) hasMore = false;
            else start += step;
        }
    }
    
    for (const field of term.evaluation_fields) {
        const cleanFieldName = field.name.trim().toLowerCase();
        const relevantRecords = allRecords.filter(r => {
            const parts = r.title.split('-');
            if (parts.length < 2) return false;
            return parts[1].trim().replace(/\s+/g, ' ').toLowerCase() === cleanFieldName.replace(/\s+/g, ' ');
        });
        const uniqueTeachers = new Set(relevantRecords.map(r => r.teacher_id));
        console.log(`Field ${field.name}: ${uniqueTeachers.size} teachers`);
    }
}
run();
