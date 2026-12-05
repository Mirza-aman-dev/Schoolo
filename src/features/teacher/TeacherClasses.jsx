import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../context/AuthContext';
import SendNotificationModal from '../../components/shared/SendNotificationModal';
import { 
  FiCheckSquare, FiAlertCircle, FiPhoneCall, FiUser, FiBarChart2, FiPlus, FiAward, FiLayers, FiTrash2, FiBell 
} from 'react-icons/fi';

// Smart parser: Turns "7B" into { grade: "7", div: "B" }
const parseClassName = (name) => {
  const match = name.match(/^(\d+)\s*([A-Za-z]+)$/);
  if (match) return { grade: match[1], div: match[2].toUpperCase() };
  
  const matchAlpha = name.match(/^([A-Za-z]+)\s+([A-Za-z]+)$/);
  if (matchAlpha) return { grade: matchAlpha[1].toUpperCase(), div: matchAlpha[2].toUpperCase() };
  
  return { grade: 'Other', div: name };
};

const TeacherClasses = () => {
  const { currentUser } = useAuth();
  
  const [isLoading, setIsLoading] = useState(true);
  const [allClasses, setAllClasses] = useState([]);
  const [academicTerms, setAcademicTerms] = useState([]); 
  
  // Filtering State
  const [selectedGrade, setSelectedGrade] = useState(null);
  const [selectedDivision, setSelectedDivision] = useState(null);
  const [searchQuery, setSearchQuery] = useState("");
  
  const [students, setStudents] = useState([]);
  const [isStudentsLoading, setIsStudentsLoading] = useState(false);

  // 360 Tracker State
  const [selectedTrackerStudent, setSelectedTrackerStudent] = useState(null);
  const [activeTab, setActiveTab] = useState('academic'); 
  const [teacherDomainSubject, setTeacherDomainSubject] = useState(''); 
  const [teacherDomainSubjects, setTeacherDomainSubjects] = useState([]); 
  const [isAuthorized, setIsAuthorized] = useState(false); 
  
  // Data States
  const [trackerRemarks, setTrackerRemarks] = useState([]);
  const [academicRecords, setAcademicRecords] = useState([]);
  
  // Loading & Submitting States
  const [isDataLoading, setIsDataLoading] = useState(false);
  const [isRemarkSubmitting, setIsRemarkSubmitting] = useState(false);
  
  // --- NOTIFICATION STATE ---
  const [isNotificationModalOpen, setIsNotificationModalOpen] = useState(false);
  const [notificationTarget, setNotificationTarget] = useState(null); // { class_id, student_id }

  const [isAcademicSubmitting, setIsAcademicSubmitting] = useState(false);
  const [isTermSubmitting, setIsTermSubmitting] = useState(false);
  
  // Form States
  const [remarkForm, setRemarkForm] = useState({ category: 'Behavior', sentiment: 'Neutral', remark_text: '' });
  const [isAddingAcademic, setIsAddingAcademic] = useState(false);
  const [academicForm, setAcademicForm] = useState({ assessment_type: 'Class Test', title: '', score_obtained: '', total_score: '100', remarks: '' });

  // Term Evaluation Form States
  const [selectedTermId, setSelectedTermId] = useState('');
  const [termEvalForm, setTermEvalForm] = useState({ subject: '', fields: {} });

  useEffect(() => {
    if (currentUser?.school_id) {
        fetchAllClassesAndTerms();
    }
  }, [currentUser]);

  const fetchAllClassesAndTerms = async () => {
    setIsLoading(true);
    const schoolId = currentUser.school_id;

    const [classesRes, termsRes] = await Promise.all([
        supabase.from('classes').select('*').eq('school_id', schoolId).order('class_name', { ascending: true }),
        supabase.from('academic_terms').select('*').eq('school_id', schoolId)
    ]);

    if (classesRes.data && classesRes.data.length > 0) {
      const processed = classesRes.data.map(c => ({ ...c, ...parseClassName(c.class_name) }));
      setAllClasses(processed);
      
      const initialGrade = processed[0].grade;
      setSelectedGrade(initialGrade);
      const divisionsForGrade = processed.filter(c => c.grade === initialGrade);
      if (divisionsForGrade.length > 0) setSelectedDivision(divisionsForGrade[0].div);
    }
    
    if (termsRes.data) setAcademicTerms(termsRes.data);

    setIsLoading(false);
  };

  useEffect(() => {
    if (selectedGrade && selectedDivision) {
      fetchStudentsForSelection();
    }
  }, [selectedGrade, selectedDivision]);

  const fetchStudentsForSelection = async () => {
    setIsStudentsLoading(true);
    const targetClass = allClasses.find(c => c.grade === selectedGrade && c.div === selectedDivision);
    
    if (targetClass) {
      const { data } = await supabase
        .from('students')
        .select('*, parents(*)')
        .eq('class_id', targetClass.id)
        .order('roll_number', { ascending: true });
      
      setStudents(data || []);
    }
    setIsStudentsLoading(false);
  };

  // --- OPEN TRACKER & SECURE ALIGNMENT FETCH DATA ---
  const openTracker = async (student) => {
    setSelectedTrackerStudent(student);
    setActiveTab('academic');
    setIsAddingAcademic(false);
    setIsDataLoading(true);
    
    // Reset Term Form
    setSelectedTermId('');
    setTermEvalForm({ subject: '', fields: {} });

    // Step 1: Check Teacher Alignment to Class (Using strict String coercion)
    let isClassTeacher = false;
    const currentClassObj = allClasses.find(c => String(c.id) === String(student.class_id));
    if (currentClassObj && String(currentClassObj.class_teacher_id) === String(currentUser.id)) {
        isClassTeacher = true;
    }

    let determinedSubject = 'Unassigned';
    let determinedSubjects = [];
    let authorized = false;
    
    // Step 2: Check Subject Mapping
    const { data: subjData } = await supabase
        .from('class_subjects')
        .select('subject_name')
        .eq('subject_teacher_id', currentUser.id)
        .eq('class_id', student.class_id);

    if (subjData && subjData.length > 0) {
        determinedSubjects = subjData.map(s => s.subject_name);
        determinedSubject = determinedSubjects[0];
        authorized = true;
    } else if (isClassTeacher) {
        const { data: profileData } = await supabase
            .from('teachers')
            .select('subject')
            .eq('id', currentUser.id)
            .maybeSingle();
            
        determinedSubject = profileData?.subject || 'Class Teacher / General';
        determinedSubjects = [determinedSubject];
        authorized = true;
    }

    setIsAuthorized(authorized);
    setTeacherDomainSubject(determinedSubject);
    setTeacherDomainSubjects(determinedSubjects);
    setTermEvalForm(prev => ({ ...prev, subject: determinedSubject }));

    // Parallel Fetching for historical data
    const [remarksRes, academicRes] = await Promise.all([
      supabase.from('student_remarks').select('*, teachers(full_name)').eq('student_id', student.id).order('created_at', { ascending: false }),
      supabase.from('academic_records').select('*, teachers(full_name)').eq('student_id', student.id).order('created_at', { ascending: false })
    ]);
    
    setTrackerRemarks(remarksRes.data || []);
    setAcademicRecords(academicRes.data || []);
    setIsDataLoading(false);
  };

  // --- PRE-FILL TERM FIELDS LOGIC ---
  useEffect(() => {
      if (selectedTermId && termEvalForm.subject && activeTab === 'term' && isAuthorized) {
          const selectedTerm = academicTerms.find(t => String(t.id) === String(selectedTermId));
          if (!selectedTerm) return;

          const prefilledFields = {};
          
          selectedTerm.evaluation_fields.forEach((field, idx) => {
              const cleanExpectedTitle = `${termEvalForm.subject?.trim()} - ${field.name?.trim()}`.replace(/\s+/g, ' ').toLowerCase();
              
              const existingRecord = academicRecords.find(rec => 
                  rec.assessment_type?.trim().toLowerCase() === selectedTerm.term_name?.trim().toLowerCase() && 
                  rec.title?.trim().replace(/\s+/g, ' ').toLowerCase() === cleanExpectedTitle
              );

              if (existingRecord) {
                  prefilledFields[idx] = {
                      obtained: existingRecord.score_obtained ?? existingRecord.obtained_marks ?? existingRecord.score ?? '',
                      max: existingRecord.total_score ?? existingRecord.max_marks ?? existingRecord.total ?? '',
                      recordId: existingRecord.id
                  };
              } else {
                  prefilledFields[idx] = { obtained: '', max: '', recordId: null };
              }
          });

          setTermEvalForm(prev => ({ ...prev, fields: prefilledFields }));
      }
  }, [selectedTermId, termEvalForm.subject, academicRecords, activeTab, academicTerms, isAuthorized]);

  // --- SUBMISSION HANDLERS ---
  const handleAddRemark = async (e) => {
    e.preventDefault();
    if (!remarkForm.remark_text.trim()) return;
    setIsRemarkSubmitting(true);
    
    const { data, error } = await supabase.from('student_remarks').insert([{
        school_id: currentUser.school_id, 
        student_id: selectedTrackerStudent.id, 
        teacher_id: currentUser.id,
        category: remarkForm.category, 
        sentiment: remarkForm.sentiment, 
        remark_text: remarkForm.remark_text
    }]).select('*, teachers(full_name)');

    if (!error) {
      setTrackerRemarks([data[0], ...trackerRemarks]);
      setRemarkForm({ category: 'Behavior', sentiment: 'Neutral', remark_text: '' });
    } else {
      alert("Error adding remark: " + error.message);
    }
    setIsRemarkSubmitting(false);
  };

  const handleAddAcademicRecord = async (e) => {
    e.preventDefault();
    if (!isAuthorized) return alert("You are not aligned to evaluate this class.");
    if (!academicForm.title.trim() || !academicForm.score_obtained) return;
    setIsAcademicSubmitting(true);
    
    const { data, error } = await supabase.from('academic_records').insert([{
        school_id: currentUser.school_id, 
        student_id: selectedTrackerStudent.id, 
        teacher_id: currentUser.id,
        assessment_type: academicForm.assessment_type, 
        title: academicForm.title, 
        score_obtained: academicForm.score_obtained,
        total_score: academicForm.total_score,
        remarks: academicForm.remarks
    }]).select('*, teachers(full_name)');

    if (!error) {
      setAcademicRecords([data[0], ...academicRecords]);
      setAcademicForm({ assessment_type: 'Class Test', title: '', score_obtained: '', total_score: '100', remarks: '' });
      setIsAddingAcademic(false);
    } else {
      alert("Error saving record: " + error.message);
    }
    setIsAcademicSubmitting(false);
  };

  const handleDeleteAcademicRecord = async (recordId) => {
      if (!window.confirm("Are you sure you want to delete this academic record?")) return;
      
      try {
          const { error } = await supabase.from('academic_records').delete().eq('id', recordId);
          if (error) throw error;
          
          setAcademicRecords(prev => prev.filter(r => r.id !== recordId));
      } catch (error) {
          alert("Failed to delete record: " + error.message);
      }
  };

  // --- HM TERM EVALUATION UPSERT HANDLER ---
  const handleTermSubmit = async (e) => {
      e.preventDefault();
      
      if (!isAuthorized) return alert("You are not aligned to evaluate this class.");
      if (!termEvalForm.subject.trim() || termEvalForm.subject === 'Unassigned') return alert("Subject must be resolved to proceed.");
      
      const selectedTerm = academicTerms.find(t => String(t.id) === String(selectedTermId));
      if (!selectedTerm) return;

      setIsTermSubmitting(true);

      const inserts = [];
      const updatePromises = [];
      let hasError = false;

      selectedTerm.evaluation_fields.forEach((field, idx) => {
          const vals = termEvalForm.fields[idx];
          
          if (vals && vals.obtained !== '' && vals.max !== '') {
              if (Number(vals.obtained) > Number(vals.max)) {
                  hasError = true;
              } else {
                  const payload = {
                      score_obtained: vals.obtained,
                      total_score: vals.max
                  };

                  if (vals.recordId) {
                      updatePromises.push(
                          supabase.from('academic_records')
                          .update(payload)
                          .eq('id', vals.recordId)
                      );
                  } else {
                      inserts.push({
                          school_id: currentUser.school_id,
                          student_id: selectedTrackerStudent.id,
                          teacher_id: currentUser.id,
                          assessment_type: selectedTerm.term_name,
                          title: `${termEvalForm.subject.trim()} - ${field.name.trim()}`,
                          score_obtained: vals.obtained,
                          total_score: vals.max,
                          remarks: `Term Evaluation via System`
                      });
                  }
              }
          }
      });

      if (hasError) {
          setIsTermSubmitting(false);
          return alert("Error: Obtained score cannot exceed Max score in any field.");
      }

      if (inserts.length === 0 && updatePromises.length === 0) {
          setIsTermSubmitting(false);
          return alert("Please fill out at least one evaluation field completely.");
      }

      try {
          if (inserts.length > 0) {
              const { error } = await supabase.from('academic_records').insert(inserts);
              if (error) throw error;
          }
          
          if (updatePromises.length > 0) {
              await Promise.all(updatePromises);
          }
          
          alert("Term Evaluation successfully logged into the student's academic timeline.");
          openTracker(selectedTrackerStudent);
      } catch (error) {
          alert("Error submitting term data: " + error.message);
      }
      
      setIsTermSubmitting(false);
  };

  const availableGrades = [...new Set(allClasses.map(c => c.grade))].sort((a, b) => {
    if (!isNaN(a) && !isNaN(b)) return parseInt(a) - parseInt(b);
    return String(a).localeCompare(String(b));
  });

  const availableDivisions = allClasses.filter(c => c.grade === selectedGrade).map(c => c.div).sort();

  const filteredStudents = students.filter(s => 
    s.full_name.toLowerCase().includes(searchQuery.toLowerCase()) || 
    (s.admission_number && s.admission_number.toLowerCase().includes(searchQuery.toLowerCase()))
  );

  const applicableTerms = selectedTrackerStudent 
        ? academicTerms.filter(t => t.applicable_classes.includes(selectedTrackerStudent.class_id))
        : [];

  if (isLoading) return <div className="p-12 text-center text-neutral-500 animate-pulse">Loading School Directory...</div>;

  return (
    <div className="max-w-7xl mx-auto space-y-6 pb-12 relative">
      
      {/* HEADER ACTION BAR */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-end mb-8 gap-4">
        <div>
          <h2 className="text-2xl font-light text-white mb-1">Classes Directory</h2>
          <p className="text-sm text-neutral-500">Locate students to evaluate academics, log behaviors, and access family contacts.</p>
        </div>
        <div className="w-full md:w-auto flex flex-col sm:flex-row gap-3">
          <div className="relative w-full sm:w-72">
            <input 
              type="text" 
              placeholder="Search by student name or ADM No..." 
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-neutral-900 border border-neutral-700 rounded-lg pl-10 pr-4 py-2 text-sm text-white focus:outline-none focus:border-blue-500"
            />
            <svg className="w-4 h-4 text-neutral-500 absolute left-3 top-2.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"></path></svg>
          </div>
          {selectedGrade && selectedDivision && (
            <button 
              onClick={() => {
                const targetClass = allClasses.find(c => c.grade === selectedGrade && c.div === selectedDivision);
                if (targetClass) {
                  setNotificationTarget({ 
                      class_id: targetClass.id, 
                      context_name: `Class ${selectedGrade}${selectedDivision}` 
                  });
                  setIsNotificationModalOpen(true);
                }
              }}
              className="flex items-center justify-center gap-2 bg-indigo-600 hover:bg-indigo-500 text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors whitespace-nowrap"
            >
              <FiBell className="w-4 h-4" /> Announce to Class
            </button>
          )}
        </div>
      </div>

      {/* FILTER CONTROLS */}
      <div className="bg-[#0a0a0a] border border-neutral-800 rounded-2xl p-6 shadow-xl mb-6">
        <div className="space-y-6">
          <div>
            <h3 className="text-xs uppercase tracking-widest text-neutral-500 mb-3">Select Grade</h3>
            <div className="flex flex-wrap gap-2">
              {availableGrades.map(grade => (
                <button 
                  key={grade}
                  onClick={() => {
                    setSelectedGrade(grade);
                    const divsForNewGrade = allClasses.filter(c => c.grade === grade).map(c => c.div);
                    if (divsForNewGrade.length > 0) setSelectedDivision(divsForNewGrade[0]);
                  }}
                  className={`px-6 py-2 rounded-lg text-sm font-medium transition-all ${
                    selectedGrade === grade 
                      ? 'bg-white text-black shadow-[0_0_15px_rgba(255,255,255,0.2)] scale-105' 
                      : 'bg-neutral-900 border border-neutral-800 text-neutral-400 hover:text-white hover:bg-neutral-800'
                  }`}
                >
                  Grade {grade}
                </button>
              ))}
            </div>
          </div>

          {availableDivisions.length > 0 && (
            <div>
              <h3 className="text-xs uppercase tracking-widest text-neutral-500 mb-3">Select Division</h3>
              <div className="flex flex-wrap gap-2">
                {availableDivisions.map(div => (
                  <button 
                    key={div}
                    onClick={() => setSelectedDivision(div)}
                    className={`px-6 py-1.5 rounded-md text-xs font-medium transition-all ${
                      selectedDivision === div 
                        ? 'bg-blue-600 text-white shadow-[0_0_10px_rgba(37,99,235,0.3)]' 
                        : 'bg-neutral-900 border border-neutral-800 text-neutral-400 hover:text-white hover:bg-neutral-800'
                    }`}
                  >
                    Div {div}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* --- 360 TRACKER SLIDE-OUT DRAWER --- */}
      <AnimatePresence>
        {selectedTrackerStudent && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-[55] flex justify-end bg-black/60 backdrop-blur-sm">
            <motion.div initial={{ x: "100%" }} animate={{ x: 0 }} exit={{ x: "100%" }} transition={{ type: "spring", stiffness: 300, damping: 30 }} className="w-full max-w-lg bg-[#0a0a0a] border-l border-neutral-800 h-full shadow-2xl flex flex-col">
              
              {/* Profile Header */}
              <div className="p-6 border-b border-neutral-800 flex justify-between items-start bg-neutral-900/30">
                <div className="flex gap-4 items-center">
                  <div className="w-12 h-12 rounded-full bg-blue-950/50 flex items-center justify-center text-lg font-bold text-blue-500 border border-blue-900 shadow-inner">
                    {selectedTrackerStudent.full_name.charAt(0)}
                  </div>
                  <div>
                    <h2 className="text-lg font-medium text-white">{selectedTrackerStudent.full_name}</h2>
                    <p className="text-xs text-neutral-400 font-mono mt-0.5">Class {selectedGrade}{selectedDivision} | Roll: {selectedTrackerStudent.roll_number}</p>
                  </div>
                </div>
                <div className="flex gap-2">
                  <button 
                    onClick={() => {
                      setNotificationTarget({ 
                          class_id: selectedTrackerStudent.class_id, 
                          student_id: selectedTrackerStudent.id,
                          context_name: `${selectedTrackerStudent.full_name} (${selectedGrade}${selectedDivision})`
                      });
                      setIsNotificationModalOpen(true);
                    }}
                    title="Send Notification"
                    className="text-neutral-500 hover:text-indigo-400 bg-neutral-800/50 p-2 rounded-full flex items-center justify-center"
                  >
                    <FiBell className="w-4 h-4" />
                  </button>
                  <button onClick={() => setSelectedTrackerStudent(null)} className="text-neutral-500 hover:text-white bg-neutral-800/50 p-2 rounded-full"><svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12"></path></svg></button>
                </div>
              </div>

              {/* Tab Navigation */}
              <div className="flex border-b border-neutral-800 bg-[#050505] px-4 pt-2 overflow-x-auto no-scrollbar">
                <button onClick={() => setActiveTab('academic')} className={`px-4 py-3 text-xs font-medium border-b-2 transition-all flex items-center gap-2 whitespace-nowrap ${activeTab === 'academic' ? 'border-blue-500 text-blue-400' : 'border-transparent text-neutral-500 hover:text-white'}`}>
                  <FiBarChart2 /> Academics
                </button>
                <button onClick={() => setActiveTab('term')} className={`px-4 py-3 text-xs font-medium border-b-2 transition-all flex items-center gap-2 whitespace-nowrap ${activeTab === 'term' ? 'border-indigo-500 text-indigo-400' : 'border-transparent text-neutral-500 hover:text-white'}`}>
                  <FiAward /> Term Evaluation
                </button>
                <button onClick={() => setActiveTab('behavior')} className={`px-4 py-3 text-xs font-medium border-b-2 transition-all flex items-center gap-2 whitespace-nowrap ${activeTab === 'behavior' ? 'border-amber-500 text-amber-400' : 'border-transparent text-neutral-500 hover:text-white'}`}>
                  <FiAlertCircle /> Behavior
                </button>
                <button onClick={() => setActiveTab('guardian')} className={`px-4 py-3 text-xs font-medium border-b-2 transition-all flex items-center gap-2 whitespace-nowrap ${activeTab === 'guardian' ? 'border-emerald-500 text-emerald-400' : 'border-transparent text-neutral-500 hover:text-white'}`}>
                  <FiUser /> Guardian
                </button>
              </div>

              {/* Tab Content Area */}
              <div className="flex-1 overflow-y-auto bg-neutral-900/10 p-6">
                {isDataLoading ? (
                  <div className="text-center text-xs text-neutral-500 animate-pulse py-10">Syncing student profile data...</div>
                ) : (
                  <>
                    {/* TAB 1: ACADEMICS */}
                    {activeTab === 'academic' && (
                      <div className="space-y-6">
                        <div className="flex justify-between items-center">
                          <h3 className="text-xs font-semibold text-neutral-500 uppercase tracking-widest">Assessment Records</h3>
                          {isAuthorized && (
                              <button onClick={() => setIsAddingAcademic(!isAddingAcademic)} className="text-xs bg-blue-600/10 text-blue-400 border border-blue-500/20 px-3 py-1.5 rounded flex items-center gap-1 hover:bg-blue-600/20 transition-colors">
                                {isAddingAcademic ? 'Cancel' : <><FiPlus /> Quick Entry</>}
                              </button>
                          )}
                        </div>

                        {!isAuthorized && (
                            <div className="bg-rose-950/20 border border-rose-900/50 p-4 rounded-xl text-xs text-rose-400 flex items-start gap-3 shadow-inner">
                                <FiAlertCircle className="w-5 h-5 shrink-0 mt-0.5" /> 
                                <p className="leading-relaxed">Access Restricted. You are not mapped as a subject or class teacher for this division. Academic entry is disabled.</p>
                            </div>
                        )}

                        {/* Add Academic Form (Quick Entry) */}
                        <AnimatePresence>
                          {isAddingAcademic && isAuthorized && (
                            <motion.form initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} onSubmit={handleAddAcademicRecord} className="bg-[#050505] p-4 rounded-xl border border-blue-900/30 shadow-lg space-y-4 overflow-hidden">
                              <div className="space-y-1"><label className="text-[10px] uppercase text-neutral-500">Assessment Type</label><select value={academicForm.assessment_type} onChange={e => setAcademicForm({...academicForm, assessment_type: e.target.value})} className="w-full bg-neutral-900 border border-neutral-800 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-blue-500"><option>Class Test</option><option>Assignment</option><option>Lab Activity</option><option>Project</option><option>Custom Entry</option></select></div>
                              <div className="space-y-1"><label className="text-[10px] uppercase text-neutral-500">Title / Topic Name</label><input required value={academicForm.title} onChange={e => setAcademicForm({...academicForm, title: e.target.value})} type="text" placeholder="e.g. Thermodynamics Quiz" className="w-full bg-neutral-900 border border-neutral-800 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-blue-500" /></div>
                              <div className="grid grid-cols-2 gap-3">
                                <div className="space-y-1">
                                    <label className="text-[10px] uppercase text-neutral-500">Score Obtained</label>
                                    <input required value={academicForm.score_obtained} onChange={e => setAcademicForm({...academicForm, score_obtained: e.target.value})} type="number" step="any" placeholder="0" className="w-full bg-neutral-900 border border-neutral-800 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-blue-500" />
                                </div>
                                <div className="space-y-1">
                                    <label className="text-[10px] uppercase text-neutral-500">Total Score</label>
                                    <input required value={academicForm.total_score} onChange={e => setAcademicForm({...academicForm, total_score: e.target.value})} type="number" step="any" placeholder="100" className="w-full bg-neutral-900 border border-neutral-800 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-blue-500" />
                                </div>
                              </div>
                              <div className="space-y-1"><label className="text-[10px] uppercase text-neutral-500">Remarks (Optional)</label><input value={academicForm.remarks} onChange={e => setAcademicForm({...academicForm, remarks: e.target.value})} type="text" placeholder="e.g. Excellent understanding" className="w-full bg-neutral-900 border border-neutral-800 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-blue-500" /></div>
                              <button type="submit" disabled={isAcademicSubmitting} className="w-full bg-blue-600 hover:bg-blue-500 text-white py-2 rounded-lg text-xs font-medium transition-colors disabled:opacity-50">Save Record</button>
                            </motion.form>
                          )}
                        </AnimatePresence>

                        {/* Historical Academic Data */}
                        {academicRecords.length === 0 ? (
                          <div className="text-center py-6 text-xs text-neutral-500">No academic entries logged for this student yet.</div>
                        ) : (
                          <div className="space-y-3">
                            {academicRecords.map(record => {
                              const percentage = (parseFloat(record.score_obtained) / parseFloat(record.total_score)) * 100;
                              let colorClass = 'text-emerald-400';
                              if (percentage < 40) colorClass = 'text-rose-400';
                              else if (percentage < 75) colorClass = 'text-yellow-400';

                              return (
                                <div key={record.id} className="bg-neutral-900/40 border border-neutral-800 rounded-xl p-4 hover:border-blue-900/50 transition-colors group relative">
                                  <div className="flex justify-between items-start mb-2">
                                    <div className="flex-1">
                                      <div className="flex items-center gap-2">
                                          <span className="text-[9px] uppercase tracking-wider font-semibold px-2 py-0.5 rounded border border-neutral-700 bg-neutral-800 text-neutral-300">{record.assessment_type}</span>
                                          {String(record.teacher_id) === String(currentUser.id) && (
                                              <button 
                                                  onClick={() => handleDeleteAcademicRecord(record.id)} 
                                                  className="opacity-0 group-hover:opacity-100 text-neutral-500 hover:text-rose-500 transition-all p-1 rounded-md hover:bg-rose-500/10"
                                                  title="Delete this record"
                                              >
                                                  <FiTrash2 className="w-3.5 h-3.5" />
                                              </button>
                                          )}
                                      </div>
                                      <h4 className="text-sm font-medium text-white mt-1.5 pr-2">{record.title}</h4>
                                    </div>
                                    <div className="text-right shrink-0">
                                      <div className={`text-xl font-mono font-medium ${colorClass}`}>{record.score_obtained}<span className="text-xs text-neutral-500">/{record.total_score}</span></div>
                                      <span className="text-[9px] text-neutral-500 font-mono">{new Date(record.created_at).toLocaleDateString()}</span>
                                    </div>
                                  </div>
                                  {record.remarks && <p className="text-xs text-neutral-400 bg-[#050505] p-2 rounded border border-neutral-800/50 italic mt-2">"{record.remarks}"</p>}
                                  <div className="text-[9px] text-neutral-500 mt-2">Evaluated by: {record.teachers?.full_name}</div>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    )}

                    {/* TAB 2 (NEW): TERM EVALUATION */}
                    {activeTab === 'term' && (
                      <div className="space-y-6">
                        <div className="bg-[#050505] p-5 rounded-2xl border border-indigo-900/30 shadow-xl relative overflow-hidden">
                          <div className="absolute top-0 right-0 w-32 h-32 bg-indigo-500/5 rounded-full blur-3xl pointer-events-none"></div>
                          
                          <h3 className="text-xs font-semibold text-neutral-400 uppercase tracking-widest mb-4 flex items-center gap-2 relative z-10">
                              <FiLayers className="text-indigo-500" /> HM Term Evaluation Matrix
                          </h3>
                          
                          {!isAuthorized ? (
                              <div className="text-center py-8 relative z-10">
                                 <div className="w-12 h-12 rounded-full bg-rose-950/50 border border-rose-900/50 mx-auto mb-3 flex items-center justify-center shadow-inner"><FiAlertCircle className="text-rose-500" /></div>
                                 <p className="text-xs text-rose-400 max-w-xs mx-auto leading-relaxed">Access Denied. You must be aligned to this class by the Head Master to submit term evaluations.</p>
                              </div>
                          ) : applicableTerms.length === 0 ? (
                            <div className="text-center py-8 relative z-10">
                               <div className="w-12 h-12 rounded-full bg-neutral-900/50 border border-neutral-800 mx-auto mb-3 flex items-center justify-center"><FiAward className="text-neutral-600" /></div>
                               <p className="text-xs text-neutral-500 italic max-w-xs mx-auto">No academic terms are currently routed to this class by the Head Master.</p>
                            </div>
                          ) : (
                            <form onSubmit={handleTermSubmit} className="space-y-5 relative z-10">
                              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 bg-neutral-900/40 p-4 rounded-xl border border-neutral-800/50">
                                 <div className="space-y-1.5">
                                    <label className="text-[10px] uppercase tracking-widest font-bold text-neutral-500">Select Active Term</label>
                                    <select 
                                        required
                                        value={selectedTermId} 
                                        onChange={e => {
                                            setSelectedTermId(e.target.value);
                                            setTermEvalForm(prev => ({ ...prev, fields: {} })); 
                                        }} 
                                        className="w-full bg-neutral-950 border border-neutral-700 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500 transition-colors"
                                    >
                                       <option value="" disabled>Choose Term...</option>
                                       {applicableTerms.map(t => <option key={t.id} value={t.id}>{t.term_name}</option>)}
                                    </select>
                                 </div>
                                 <div className="space-y-1.5">
                                    <label className="text-[10px] uppercase tracking-widest font-bold text-neutral-500">Your Domain Subject</label>
                                    {teacherDomainSubjects.length > 1 ? (
                                        <select
                                            value={termEvalForm.subject}
                                            onChange={e => {
                                                const newSubj = e.target.value;
                                                setTeacherDomainSubject(newSubj);
                                                setTermEvalForm(prev => ({ ...prev, subject: newSubj }));
                                            }}
                                            className="w-full bg-neutral-950 border border-indigo-900/50 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500 transition-colors shadow-[0_0_10px_rgba(79,70,229,0.1)]"
                                        >
                                            {teacherDomainSubjects.map(sub => (
                                                <option key={sub} value={sub}>{sub}</option>
                                            ))}
                                        </select>
                                    ) : (
                                        <div className="w-full bg-neutral-900 border border-neutral-700 rounded-lg px-3 py-2 text-xs text-neutral-400 font-mono">
                                            {termEvalForm.subject || 'Fetching context...'}
                                        </div>
                                    )}
                                 </div>
                              </div>

                              {selectedTermId && (() => {
                                  const selectedTerm = academicTerms.find(t => String(t.id) === String(selectedTermId));
                                  const currentSubject = termEvalForm.subject ? termEvalForm.subject.trim() : '';
                                  const isSubjectExempt = selectedTerm?.exempt_subjects?.includes(currentSubject);

                                  if (isSubjectExempt) {
                                      return (
                                          <div className="mt-6 bg-rose-950/20 border border-rose-900/50 p-6 rounded-xl flex flex-col items-center justify-center text-center shadow-inner">
                                              <FiAlertCircle className="w-10 h-10 text-rose-500 mb-3" />
                                              <h4 className="text-rose-400 font-bold mb-2">Subject Exempted</h4>
                                              <p className="text-xs text-neutral-400 max-w-sm leading-relaxed">
                                                  The HeadMaster has configured this academic term to not require entry records for <strong className="text-white">{currentSubject}</strong>.
                                              </p>
                                          </div>
                                      );
                                  }

                                  return (
                                     <div className="space-y-3 pt-2">
                                        <p className="text-[10px] text-indigo-400 uppercase tracking-widest font-bold flex items-center gap-2">
                                            <FiCheckSquare /> Required Evaluation Fields
                                        </p>
                                    <div className="space-y-3">
                                        {academicTerms.find(t => String(t.id) === String(selectedTermId))?.evaluation_fields.map((field, idx) => {
                                            const isEditing = !!termEvalForm.fields[idx]?.recordId;
                                            return (
                                               <div key={idx} className="flex flex-col sm:flex-row sm:items-center gap-3 bg-neutral-900/60 p-3.5 rounded-xl border border-neutral-800 hover:border-indigo-900/50 transition-colors relative">
                                                  {isEditing && <div className="absolute left-0 top-0 bottom-0 w-1 bg-indigo-500 rounded-l-xl shadow-[0_0_10px_rgba(99,102,241,0.5)]"></div>}
                                                  <div className="flex-1">
                                                     <span className="text-xs text-neutral-300 font-medium">{field.name}</span>
                                                     {isEditing && <span className="ml-2 text-[8px] text-indigo-400 font-mono uppercase tracking-widest border border-indigo-900/50 bg-indigo-950/30 px-1.5 py-0.5 rounded">Saved Record Found</span>}
                                                  </div>
                                                  <div className="flex items-center gap-2 w-full sm:w-auto shrink-0">
                                                     <input 
                                                         type="number" 
                                                         min="0"
                                                         step="any"
                                                         placeholder="Obtained" 
                                                         value={termEvalForm.fields[idx]?.obtained || ''} 
                                                         onChange={(e) => setTermEvalForm(prev => ({...prev, fields: {...prev.fields, [idx]: {...prev.fields[idx], obtained: e.target.value}}}))}
                                                         className="w-20 bg-black border border-neutral-700 rounded-md px-3 py-1.5 text-xs text-indigo-300 focus:outline-none focus:border-indigo-500 text-center font-mono placeholder:text-neutral-700"
                                                     />
                                                     <span className="text-neutral-600 font-light">/</span>
                                                     <input 
                                                         type="number" 
                                                         min="0.1"
                                                         step="any"
                                                         placeholder="Max" 
                                                         value={termEvalForm.fields[idx]?.max || ''} 
                                                         onChange={(e) => setTermEvalForm(prev => ({...prev, fields: {...prev.fields, [idx]: {...prev.fields[idx], max: e.target.value}}}))}
                                                         className="w-20 bg-black border border-neutral-700 rounded-md px-3 py-1.5 text-xs text-neutral-400 focus:outline-none focus:border-indigo-500 text-center font-mono placeholder:text-neutral-700"
                                                     />
                                                  </div>
                                               </div>
                                            )
                                        })}
                                    </div>
                                    
                                    <div className="pt-4 border-t border-neutral-800/80">
                                        <button 
                                            type="submit" 
                                            disabled={isTermSubmitting}
                                            className="w-full bg-indigo-600 hover:bg-indigo-500 text-white py-3 rounded-xl text-xs font-bold uppercase tracking-widest transition-colors shadow-[0_0_15px_rgba(79,70,229,0.3)] disabled:opacity-50 flex items-center justify-center gap-2"
                                        >
                                            {isTermSubmitting ? 'Transmitting Data...' : 'Submit / Update Term Evaluation'}
                                        </button>
                                    </div>
                                 </div>
                                  );
                              })()}
                            </form>
                          )}
                        </div>
                      </div>
                    )}

                    {/* TAB 3: BEHAVIOR */}
                    {activeTab === 'behavior' && (
                      <div className="space-y-6">
                        <div className="bg-[#050505] p-4 rounded-xl border border-amber-900/20 shadow-lg">
                          <h3 className="text-[10px] font-medium text-neutral-500 uppercase tracking-widest mb-3">Log Behavior or Incident</h3>
                          <form onSubmit={handleAddRemark} className="space-y-3">
                            <div className="grid grid-cols-2 gap-3">
                              <div className="space-y-1"><select value={remarkForm.category} onChange={e => setRemarkForm({...remarkForm, category: e.target.value})} className="w-full bg-neutral-900 border border-neutral-800 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-amber-500"><option>Behavior</option><option>Uniform / Hygiene</option><option>Academic Effort</option><option>Daily Habit</option><option>Special Remark</option></select></div>
                              <div className="space-y-1"><select value={remarkForm.sentiment} onChange={e => setRemarkForm({...remarkForm, sentiment: e.target.value})} className="w-full bg-neutral-900 border border-neutral-800 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-amber-500"><option>Positive</option><option>Neutral</option><option>Negative</option></select></div>
                            </div>
                            <div className="space-y-1"><textarea required value={remarkForm.remark_text} onChange={e => setRemarkForm({...remarkForm, remark_text: e.target.value})} placeholder="Describe observation..." rows="2" className="w-full bg-neutral-900 border border-neutral-800 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-amber-500 resize-none"></textarea></div>
                            <button type="submit" disabled={isRemarkSubmitting} className="w-full bg-amber-600 hover:bg-amber-500 text-black py-2 rounded-lg text-xs font-medium transition-colors disabled:opacity-50">Log Observation</button>
                          </form>
                        </div>

                        <div>
                          <h3 className="text-xs font-semibold text-neutral-500 uppercase tracking-widest mb-4">Historical Timeline</h3>
                          {trackerRemarks.length === 0 ? <div className="text-center py-6 text-xs text-neutral-500">No behavioral observations logged.</div> : (
                            <div className="space-y-4 relative before:absolute before:inset-0 before:ml-2.5 before:w-px before:bg-neutral-800">
                              {trackerRemarks.map((remark) => (
                                <div key={remark.id} className="relative flex items-start gap-4">
                                  <div className={`mt-1.5 w-2 h-2 rounded-full z-10 shrink-0 ${remark.sentiment === 'Positive' ? 'bg-emerald-500' : remark.sentiment === 'Negative' ? 'bg-rose-500' : 'bg-blue-500'} border-2 border-[#0a0a0a] ring-2 ring-neutral-800`}></div>
                                  <div className="flex-1 bg-neutral-900/40 border border-neutral-800 rounded-lg p-3 hover:border-neutral-700 transition-colors">
                                    <div className="flex justify-between items-center mb-2"><span className="text-[9px] uppercase tracking-wider font-semibold px-2 py-0.5 rounded border border-neutral-700 bg-neutral-800 text-neutral-300">{remark.category}</span><span className="text-[9px] text-neutral-500 font-mono">{new Date(remark.created_at).toLocaleDateString()}</span></div>
                                    <p className="text-xs text-neutral-300 leading-relaxed mb-2">"{remark.remark_text}"</p>
                                    <div className="text-[9px] text-neutral-500 border-t border-neutral-800/60 pt-1.5">Logged By: {remark.teachers?.full_name}</div>
                                  </div>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>
                    )}

                    {/* TAB 4: GUARDIAN */}
                    {activeTab === 'guardian' && (
                      <div className="space-y-6">
                        <div className="bg-neutral-900/40 border border-neutral-800 rounded-xl p-5 relative overflow-hidden">
                          <div className="absolute top-0 right-0 w-32 h-32 bg-emerald-500/5 rounded-full blur-2xl pointer-events-none"></div>
                          
                          <h3 className="text-xs font-semibold text-neutral-400 uppercase tracking-widest mb-4 flex items-center gap-2"><FiUser className="text-emerald-500" /> Primary Contact</h3>
                          
                          <div className="space-y-4">
                            <div>
                              <p className="text-[10px] uppercase text-neutral-500 tracking-wider">Guardian Name(s)</p>
                              <p className="text-sm font-medium text-white mt-1">
                                {selectedTrackerStudent.parents && selectedTrackerStudent.parents.length > 0 
                                  ? selectedTrackerStudent.parents[0].parent_names 
                                  : selectedTrackerStudent.parent_name || 'Not Registered'}
                              </p>
                            </div>
                            
                            <div className="bg-[#050505] p-3 rounded-lg border border-neutral-800/80">
                              <p className="text-[10px] uppercase text-neutral-500 tracking-wider mb-1">Registered Phone</p>
                              <p className="text-base font-mono text-emerald-400 flex items-center gap-2">
                                <FiPhoneCall /> 
                                {selectedTrackerStudent.parents && selectedTrackerStudent.parents.length > 0 
                                  ? selectedTrackerStudent.parents[0].contact_number 
                                  : selectedTrackerStudent.parent_contact || '+91 - Unavailable'}
                              </p>
                            </div>
                            
                            <div>
                              <p className="text-[10px] uppercase text-neutral-500 tracking-wider">Residential Address</p>
                              <p className="text-xs text-neutral-300 mt-1 leading-relaxed">{selectedTrackerStudent.address || 'Address not provided in registry.'}</p>
                            </div>
                          </div>
                        </div>
                        
                        <div className="bg-amber-950/10 border border-amber-900/20 p-4 rounded-xl text-xs text-amber-500/80 leading-relaxed text-center">
                          <FiAlertCircle className="w-5 h-5 mx-auto mb-2 text-amber-500" />
                          Emergency contact data is restricted to authorized faculty only. Log all communications in the behavior tracker if a parent call is made.
                        </div>
                      </div>
                    )}
                  </>
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* --- CLASS DIRECTORY TABLE --- */}
      <div className="bg-[#0a0a0a] border border-neutral-800 rounded-2xl overflow-hidden shadow-2xl relative z-10">
        {isStudentsLoading ? (
          <div className="p-16 text-center text-neutral-500 animate-pulse">Loading Students...</div>
        ) : filteredStudents.length === 0 ? (
          <div className="p-16 text-center flex flex-col items-center">
            <svg className="w-12 h-12 text-neutral-700 mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1" d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z"></path></svg>
            <h3 className="text-lg font-medium text-white mb-1">No Students Found</h3>
            <p className="text-sm text-neutral-500">There are no students matching your filter criteria.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse cursor-pointer">
              <thead>
                <tr className="bg-neutral-900/50 text-[10px] uppercase tracking-wider text-neutral-500 border-b border-neutral-800">
                  <th className="px-6 py-4 font-medium w-16 text-center">Roll</th>
                  <th className="px-6 py-4 font-medium">Student Profile</th>
                  <th className="px-6 py-4 font-medium">Admission ID</th>
                  <th className="px-6 py-4 font-medium">Gender / DOB</th>
                  <th className="px-6 py-4 font-medium text-right">Academic Tracker</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-800/50">
                {filteredStudents.map((student) => (
                  <tr key={student.id} onClick={() => openTracker(student)} className="hover:bg-neutral-900/40 transition-colors group">
                    <td className="px-6 py-4 text-center"><span className="text-lg font-light text-neutral-500">{student.roll_number}</span></td>
                    <td className="px-6 py-4 flex items-center gap-4">
                      <div className="w-9 h-9 rounded-full bg-neutral-800 flex items-center justify-center text-xs font-bold text-white border border-neutral-700 shadow-inner">{student.full_name.charAt(0)}</div>
                      <div><div className="font-medium text-neutral-200 text-sm group-hover:text-blue-400 transition-colors">{student.full_name}</div></div>
                    </td>
                    <td className="px-6 py-4"><span className="text-xs font-mono text-neutral-400 bg-neutral-900 px-2.5 py-1 rounded border border-neutral-800">{student.admission_number}</span></td>
                    <td className="px-6 py-4"><div className="text-xs text-neutral-300">{student.gender}</div></td>
                    <td className="px-6 py-4 text-right">
                      <button className="text-blue-500 hover:text-blue-400 text-xs font-medium transition-colors opacity-0 group-hover:opacity-100 flex items-center gap-1 justify-end w-full">
                        Evaluate <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 5l7 7-7 7"></path></svg>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <SendNotificationModal
        isOpen={isNotificationModalOpen}
        onClose={() => {
          setIsNotificationModalOpen(false);
          setNotificationTarget(null);
        }}
        targetClassId={notificationTarget?.class_id}
        targetUserId={notificationTarget?.student_id}
        contextName={notificationTarget?.context_name || "Global Broadcast"}
      />
    </div>
  );
};

export default TeacherClasses;