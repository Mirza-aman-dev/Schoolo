const { createClient } = require('@supabase/supabase-js');
const fs = require('fs');
const envFile = fs.readFileSync('.env', 'utf8');
const envUrl = envFile.match(/REACT_APP_SUPABASE_URL=(.*)/)[1];
const envKey = envFile.match(/REACT_APP_SUPABASE_ANON_KEY=(.*)/)[1];
const supabase = createClient(envUrl, envKey);

async function run() {
    const { data: terms } = await supabase.from('academic_terms').select('*').eq('term_name', 'First Term 2026');
    const term = terms[1]; // The one with 1A and 2A
    
    // Count students per class
    let totalExpectedRecordsPerField = 0;
    
    for (const classId of term.applicable_classes) {
        const { count: studentCount } = await supabase.from('students').select('*', { count: 'exact', head: true }).eq('class_id', classId);
        const { count: subjectCount } = await supabase.from('class_subjects').select('*', { count: 'exact', head: true }).eq('class_id', classId);
        
        totalExpectedRecordsPerField += (studentCount * subjectCount);
    }
    
    let allRecords = [];
    let hasMore = true;
    let start = 0;
    const step = 1000;
    while(hasMore) {
        const { data, error } = await supabase.from('academic_records').select('title').eq('assessment_type', term.term_name).range(start, start + step - 1);
        if(error || !data || data.length === 0) hasMore = false;
        else {
            allRecords = [...allRecords, ...data];
            if(data.length < step) hasMore = false;
            else start += step;
        }
    }
    console.log("Total records fetched:", allRecords.length);
    
    for (const field of term.evaluation_fields) {
        const cleanFieldName = field.name.trim().toLowerCase();
        let fieldRecords = 0;
        
        for (const r of allRecords) {
            const parts = r.title.split('-');
            if (parts.length < 2) continue;
            const val = parts[1].trim().replace(/\s+/g, ' ').toLowerCase();
            if (val === cleanFieldName.replace(/\s+/g, ' ')) {
                fieldRecords++;
            }
        }
        
        console.log(`Field "${field.name}": Expected ${totalExpectedRecordsPerField}, Actual ${fieldRecords}`);
    }
}
run();
