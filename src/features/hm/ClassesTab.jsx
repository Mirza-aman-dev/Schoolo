import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../context/AuthContext';
import { useNavigate } from 'react-router-dom';
import { FiStar, FiTrash2, FiCpu } from 'react-icons/fi';

// --- EXPLY AI CONFIGURATION ---
const GROQ_API_KEY = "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";
const GROQ_URL = "https://api.groq.com/openai/v1/chat/completions";

const generateClassDiagnostic = async (dataMatrix) => {
  const systemInstructionText = `
You are 'Exply AI', an elite educational intelligence analytics engine.
Your purpose is to synthesize the school's structural class architecture into a holistic, highly impressive 3-4 sentence executive overview for the Head Master.
Focus areas: Total classes initialized, gaps in Class Teacher assignments, classes missing subject mapping, and overall architectural readiness.
Tone: Definitive, highly professional, analytical, objective, and deeply insightful. Highlight critical gaps if any.
Rules:
1. Address the Head Master.
2. Do NOT use markdown syntax (no bold text, no bullet points, no asterisks, no hashes). Output plain text only.
3. Keep the briefing highly impactful and strictly under 70 words.
  `;

  const userPrompt = `Current Local Time: ${new Date().toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true })}
Synthesize the live architectural metric envelope:
  ${JSON.stringify(dataMatrix, null, 2)}`;

  try {
    const res = await fetch(GROQ_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${GROQ_API_KEY}`
      },
      body: JSON.stringify({
        model: "llama-3.1-8b-instant",
        messages: [
          { role: "system", content: systemInstructionText },
          { role: "user", content: userPrompt }
        ],
        temperature: 0.5,
        max_tokens: 200
      })
    });

    if (!res.ok) throw new Error(`Exply AI Failure: ${res.status}`);
    const responseData = await res.json();
    return responseData?.choices?.[0]?.message?.content || "Ecosystem parameter tracing nominal. Architectural benchmarks tracking as anticipated.";
  } catch (error) {
    console.error("Exply AI Pipeline Error:", error);
    return `Holistic synthesis matrix offline. Telemetry confirms a baseline record of ${dataMatrix.totalClasses} initialized classes within the system.`;
  }
};

const DAYS_OF_WEEK = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

// Smart parser to extract grades for grouping (e.g., "7B" -> "Grade 7")
const parseGradeGroup = (className) => {
  const numMatch = className.match(/^(\d+)/);
  if (numMatch) return `Grade ${numMatch[1]}`;
  
  const alphaMatch = className.match(/^([A-Za-z]+)/);
  if (alphaMatch) return `${alphaMatch[1]} Level`;
  
  return 'Other Classes';
};

const HMClasses = () => {
  const { currentUser } = useAuth();
  const navigate = useNavigate(); 
  
  const [classes, setClasses] = useState([]);
  const [teachers, setTeachers] = useState([]);
  const [classSubjects, setClassSubjects] = useState({});
  const [isLoading, setIsLoading] = useState(true);
  
  // Exply AI Typewriter State & Ref
  const [aiDossierText, setAiDossierText] = useState("");
  const typewriterIntervalRef = useRef(null);

  // Create Class Modal State
  const [isClassModalOpen, setIsClassModalOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [classForm, setClassForm] = useState({
    class_name: '', class_teacher_id: '', start_time: '09:00', period_duration: '45', total_periods: '8', working_days: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri']
  });

  // Manage Subjects & Faculty Modal State
  const [selectedClass, setSelectedClass] = useState(null);
  const [subjectForm, setSubjectForm] = useState({ subject_name: '', subject_teacher_id: '' });
  const [isSubjectSubmitting, setIsSubjectSubmitting] = useState(false);
  const [isUpdatingTeacher, setIsUpdatingTeacher] = useState(false);

  useEffect(() => {
    if (currentUser?.school_id) {
      fetchCoreData();
    }
    return () => {
        if (typewriterIntervalRef.current) clearInterval(typewriterIntervalRef.current);
    };
  }, [currentUser]);

  const triggerTypewriter = (text) => {
      if (typewriterIntervalRef.current) clearInterval(typewriterIntervalRef.current);
      let currentText = "";
      let currentIndex = 0;
      setAiDossierText(""); 
      
      typewriterIntervalRef.current = setInterval(() => {
          if (currentIndex < text.length) {
              currentText += text[currentIndex];
              setAiDossierText(currentText);
              currentIndex++;
          } else {
              clearInterval(typewriterIntervalRef.current);
          }
      }, 15);
  };

  const fetchCoreData = async () => {
    setIsLoading(true);
    setAiDossierText("Exply AI is securely synthesizing architectural telemetry...");

    // 1. Fetch Teachers (for dropdowns)
    const { data: staff } = await supabase.from('teachers').select('*').eq('school_id', currentUser.school_id);
    if (staff) setTeachers(staff);

    // 2. Fetch Classes (joined with class teacher info)
    const { data: classData } = await supabase
      .from('classes')
      .select('*, teachers(full_name)')
      .eq('school_id', currentUser.school_id)
      .order('class_name', { ascending: true });
    
    if (classData) {
      setClasses(classData);
      
      // Fetch subjects for these classes
      const { data: subjectData } = await supabase
        .from('class_subjects')
        .select('*, teachers(full_name)')
        .in('class_id', classData.map(c => c.id));
      
      let subjectsMap = {};
      if (subjectData) {
        subjectData.forEach(sub => {
          if (!subjectsMap[sub.class_id]) subjectsMap[sub.class_id] = [];
          subjectsMap[sub.class_id].push(sub);
        });
        setClassSubjects(subjectsMap);
      }

      // Prepare data for Exply AI
      const totalClasses = classData.length;
      const unassignedClassTeachers = classData.filter(c => !c.class_teacher_id).length;
      const classesWithoutSubjects = classData.filter(c => !subjectsMap[c.id] || subjectsMap[c.id].length === 0).length;

      const diagnosticInput = {
          totalClasses,
          classesLackingClassTeacher: unassignedClassTeachers,
          classesLackingSubjectMapping: classesWithoutSubjects,
          systemStatus: totalClasses === 0 ? "Initialization required" : (unassignedClassTeachers > 0 || classesWithoutSubjects > 0) ? "Incomplete architecture" : "Fully synchronized"
      };

      // Trigger asynchronous background intelligence pipeline
      generateClassDiagnostic(diagnosticInput).then(aiBriefing => {
          triggerTypewriter(aiBriefing);
      });
    }
    setIsLoading(false);
  };

  // --- CLASS CREATION HANDLERS ---
  const handleClassFormChange = (e) => {
    setClassForm(prev => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const toggleDay = (day) => {
    setClassForm(prev => {
      const days = prev.working_days.includes(day) 
        ? prev.working_days.filter(d => d !== day) 
        : [...prev.working_days, day];
      return { ...prev, working_days: days };
    });
  };

  const handleCreateClass = async (e) => {
    e.preventDefault();
    setIsSubmitting(true);

    const { data, error } = await supabase
      .from('classes')
      .insert([{
        school_id: currentUser.school_id,
        ...classForm
      }])
      .select('*, teachers(full_name)');

    if (error) {
      alert(`Error creating class: ${error.message}`);
    } else {
      setClasses([...classes, data[0]]);
      setIsClassModalOpen(false);
      setClassForm({ class_name: '', class_teacher_id: '', start_time: '09:00', period_duration: '45', total_periods: '8', working_days: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'] });
      fetchCoreData(); // Re-trigger AI synthesis
    }
    setIsSubmitting(false);
  };

  // --- MANAGE CLASS FACULTY & SUBJECTS ---
  const handleUpdateClassTeacher = async (newTeacherId) => {
    setIsUpdatingTeacher(true);
    const { data, error } = await supabase
      .from('classes')
      .update({ class_teacher_id: newTeacherId || null })
      .eq('id', selectedClass.id)
      .select('*, teachers(full_name)')
      .single();

    if (error) {
      alert(`Error updating Class Teacher: ${error.message}`);
    } else {
      setSelectedClass(data);
      setClasses(prev => prev.map(c => c.id === data.id ? data : c));
      fetchCoreData(); // Re-trigger AI synthesis
    }
    setIsUpdatingTeacher(false);
  };

  const handleAddSubject = async (e) => {
    e.preventDefault();
    setIsSubjectSubmitting(true);

    const { data, error } = await supabase
      .from('class_subjects')
      .insert([{
        class_id: selectedClass.id,
        subject_name: subjectForm.subject_name,
        subject_teacher_id: subjectForm.subject_teacher_id
      }])
      .select('*, teachers(full_name)');

    if (error) {
      alert(`Error assigning subject: ${error.message}`);
    } else {
      setClassSubjects(prev => ({
        ...prev,
        [selectedClass.id]: [...(prev[selectedClass.id] || []), data[0]]
      }));
      setSubjectForm({ subject_name: '', subject_teacher_id: '' });
      fetchCoreData(); // Re-trigger AI synthesis
    }
    setIsSubjectSubmitting(false);
  };

  const handleDeleteSubject = async (subjectId) => {
    if (!window.confirm("Remove this subject map?")) return;
    const { error } = await supabase.from('class_subjects').delete().eq('id', subjectId);
    if (!error) {
      setClassSubjects(prev => ({
        ...prev,
        [selectedClass.id]: prev[selectedClass.id].filter(s => s.id !== subjectId)
      }));
      fetchCoreData(); // Re-trigger AI synthesis
    }
  };

  // --- GROUPING LOGIC ---
  const groupedClasses = classes.reduce((acc, cls) => {
    const grade = parseGradeGroup(cls.class_name);
    if (!acc[grade]) acc[grade] = [];
    acc[grade].push(cls);
    return acc;
  }, {});

  // Sort logic (Grade 1, Grade 2... Grade 10)
  const sortedGrades = Object.keys(groupedClasses).sort((a, b) => {
    const numA = parseInt(a.replace('Grade ', ''));
    const numB = parseInt(b.replace('Grade ', ''));
    if (!isNaN(numA) && !isNaN(numB)) return numA - numB;
    return a.localeCompare(b);
  });

  return (
    <div className="max-w-7xl mx-auto space-y-6 pb-12 relative">
      
      {/* HEADER ACTION BAR */}
      <div className="flex justify-between items-end mb-4">
        <div>
          <h2 className="text-2xl font-light text-white mb-1">Class & Subject Engine</h2>
          <p className="text-sm text-neutral-500">Architect the school's structural layout and timetable boundaries.</p>
        </div>
        <button 
          onClick={() => setIsClassModalOpen(true)} 
          className="bg-emerald-500 hover:bg-emerald-400 text-black px-5 py-2.5 rounded-lg text-sm font-medium transition-colors shadow-[0_0_15px_rgba(16,185,129,0.2)] flex items-center gap-2"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 4v16m8-8H4"></path></svg>
          Create New Class
        </button>
      </div>

      {/* Exply AI Dossier Box */}
      <div className="bg-gradient-to-r from-blue-950/20 to-black border border-blue-900/30 rounded-2xl p-5 relative overflow-hidden shadow-lg mb-8">
          <div className="absolute right-0 top-0 p-4 opacity-10"><FiCpu size={40} className="text-blue-400" /></div>
          <h3 className="text-[10px] font-semibold text-blue-400 uppercase tracking-widest mb-2 flex items-center gap-1.5">
              <FiCpu className="w-3 h-3" /> Exply AI Architectural Review
              {aiDossierText.includes("synthesizing") && (
                  <span className="w-1.5 h-1.5 rounded-full bg-blue-500 animate-pulse ml-1" />
              )}
          </h3>
          <p className={`text-xs leading-relaxed font-light ${aiDossierText.includes("synthesizing") ? "text-blue-300 animate-pulse" : "text-neutral-200"}`}>
              {aiDossierText}
              {!aiDossierText.includes("synthesizing") && aiDossierText.length > 0 && <span className="inline-block w-1 h-3 ml-0.5 bg-blue-400 animate-pulse align-middle" />}
          </p>
      </div>

      {/* --- CREATE CLASS MODAL (RESTORED) --- */}
      <AnimatePresence>
        {isClassModalOpen && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
            <motion.div initial={{ y: 20, scale: 0.95 }} animate={{ y: 0, scale: 1 }} exit={{ y: 20, scale: 0.95 }} className="bg-[#0a0a0a] border border-neutral-800 rounded-2xl w-full max-w-2xl shadow-2xl overflow-hidden">
              <div className="px-6 py-4 border-b border-neutral-800 flex justify-between items-center bg-neutral-900/30">
                <h2 className="text-lg font-medium text-white">Initialize New Class</h2>
                <button onClick={() => setIsClassModalOpen(false)} className="text-neutral-500 hover:text-white"><svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12"></path></svg></button>
              </div>

              <form onSubmit={handleCreateClass} className="p-6 space-y-6">
                {/* Identification */}
                <div className="grid grid-cols-2 gap-5">
                  <div className="space-y-1">
                    <label className="text-xs font-medium text-neutral-400 uppercase tracking-wider">Class Designation</label>
                    <input required name="class_name" value={classForm.class_name} onChange={handleClassFormChange} type="text" placeholder="e.g. 7B, 10A" className="w-full bg-neutral-900/50 border border-neutral-800 rounded-lg px-4 py-2.5 text-sm text-white focus:outline-none focus:border-emerald-500 transition-colors placeholder:text-neutral-600" />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-medium text-neutral-400 uppercase tracking-wider">Class Teacher</label>
                    <select required name="class_teacher_id" value={classForm.class_teacher_id} onChange={handleClassFormChange} className="w-full bg-neutral-900/50 border border-neutral-800 rounded-lg px-4 py-2.5 text-sm text-white focus:outline-none focus:border-emerald-500 transition-colors">
                      <option value="" disabled className="text-neutral-600">Select provisioned faculty...</option>
                      {teachers.map(t => <option key={t.id} value={t.id}>{t.full_name} ({t.employee_id})</option>)}
                    </select>
                  </div>
                </div>

                <hr className="border-neutral-800/50" />

                {/* Timetable Boundaries */}
                <div>
                  <h3 className="text-sm font-medium text-white mb-4">Timetable Boundaries</h3>
                  <div className="grid grid-cols-3 gap-4">
                    <div className="space-y-1">
                      <label className="text-[10px] uppercase text-neutral-500">Day Start Time</label>
                      <input required name="start_time" value={classForm.start_time} onChange={handleClassFormChange} type="time" className="w-full bg-neutral-900/50 border border-neutral-800 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-emerald-500 [color-scheme:dark]" />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[10px] uppercase text-neutral-500">Period Duration (Mins)</label>
                      <input required name="period_duration" value={classForm.period_duration} onChange={handleClassFormChange} type="number" min="15" className="w-full bg-neutral-900/50 border border-neutral-800 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-emerald-500" />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[10px] uppercase text-neutral-500">Total Periods / Day</label>
                      <input required name="total_periods" value={classForm.total_periods} onChange={handleClassFormChange} type="number" min="1" max="12" className="w-full bg-neutral-900/50 border border-neutral-800 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-emerald-500" />
                    </div>
                  </div>
                  
                  {/* Working Days Config */}
                  <div className="mt-4">
                    <label className="text-[10px] uppercase text-neutral-500 block mb-2">Active Working Days</label>
                    <div className="flex gap-2">
                      {DAYS_OF_WEEK.map(day => (
                        <button 
                          key={day} type="button" 
                          onClick={() => toggleDay(day)}
                          className={`flex-1 py-1.5 text-xs font-medium rounded-md border transition-colors ${
                            classForm.working_days.includes(day) 
                              ? 'bg-emerald-950/40 border-emerald-900/50 text-emerald-400' 
                              : 'bg-neutral-900/30 border-neutral-800 text-neutral-500 hover:text-white'
                          }`}
                        >
                          {day}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="pt-4 border-t border-neutral-800 flex justify-end gap-3">
                  <button type="button" onClick={() => setIsClassModalOpen(false)} className="px-5 py-2 text-sm font-medium text-neutral-400 hover:text-white transition-colors">Cancel</button>
                  <button type="submit" disabled={isSubmitting} className="bg-white text-black px-6 py-2 rounded-md text-sm font-medium hover:bg-neutral-200 disabled:opacity-50 transition-colors">
                    {isSubmitting ? 'Processing...' : 'Compile Class Architecture'}
                  </button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* --- MANAGE SUBJECTS & FACULTY MODAL (RESTORED) --- */}
      <AnimatePresence>
        {selectedClass && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-[60] flex justify-end bg-black/60 backdrop-blur-sm">
            <motion.div initial={{ x: "100%" }} animate={{ x: 0 }} exit={{ x: "100%" }} transition={{ type: "spring", stiffness: 300, damping: 30 }} className="w-full max-w-md bg-[#0a0a0a] border-l border-neutral-800 h-full shadow-2xl flex flex-col">
              
              <div className="p-6 border-b border-neutral-800 flex justify-between items-center bg-neutral-900/30">
                <div>
                  <h2 className="text-xl font-medium text-white mb-1">Class {selectedClass.class_name} Settings</h2>
                  <p className="text-xs text-neutral-400">Manage class teacher and map specialized subjects.</p>
                </div>
                <button onClick={() => setSelectedClass(null)} className="text-neutral-500 hover:text-white bg-neutral-800/50 p-2 rounded-full"><svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12"></path></svg></button>
              </div>

              {/* 1. Class Teacher Reassignment Block */}
              <div className="p-6 border-b border-neutral-800 bg-[#050505]">
                <h3 className="text-[10px] font-medium text-neutral-500 uppercase tracking-widest mb-3 flex items-center gap-1.5"><FiStar className="w-3 h-3 text-emerald-500" /> Primary Class Teacher</h3>
                <div className="flex gap-2">
                  <select 
                    value={selectedClass.class_teacher_id || ''} 
                    onChange={(e) => handleUpdateClassTeacher(e.target.value)}
                    disabled={isUpdatingTeacher}
                    className="flex-1 bg-neutral-900/80 border border-neutral-800 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-emerald-500 transition-colors"
                  >
                    <option value="" disabled>Unassigned (Requires Action)</option>
                    {teachers.map(t => <option key={t.id} value={t.id}>{t.full_name}</option>)}
                  </select>
                  {isUpdatingTeacher && <div className="w-9 h-9 flex items-center justify-center bg-neutral-800 rounded-lg"><svg className="w-4 h-4 animate-spin text-emerald-500" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path></svg></div>}
                </div>
              </div>

              {/* 2. Add New Subject Form */}
              <div className="p-6 border-b border-neutral-800 bg-neutral-900/10">
                <h3 className="text-[10px] font-medium text-neutral-500 uppercase tracking-widest mb-3">Map Subject to Class</h3>
                <form onSubmit={handleAddSubject} className="space-y-4">
                  <div className="space-y-1">
                    <input required name="subject_name" value={subjectForm.subject_name} onChange={(e) => setSubjectForm(prev => ({...prev, subject_name: e.target.value}))} type="text" placeholder="Subject Name (e.g. Adv. Physics)" className="w-full bg-neutral-900/50 border border-neutral-800 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-emerald-500" />
                  </div>
                  <div className="space-y-1">
                    <select required name="subject_teacher_id" value={subjectForm.subject_teacher_id} onChange={(e) => setSubjectForm(prev => ({...prev, subject_teacher_id: e.target.value}))} className="w-full bg-neutral-900/50 border border-neutral-800 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-emerald-500">
                      <option value="" disabled>Select Subject Teacher...</option>
                      {teachers.map(t => <option key={t.id} value={t.id}>{t.full_name} ({t.subject || 'Gen'})</option>)}
                    </select>
                  </div>
                  <button type="submit" disabled={isSubjectSubmitting} className="w-full bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/30 text-emerald-400 py-2.5 rounded-lg text-sm font-medium transition-colors disabled:opacity-50">
                    {isSubjectSubmitting ? 'Mapping...' : '+ Add Subject'}
                  </button>
                </form>
              </div>

              {/* 3. List of mapped subjects */}
              <div className="flex-1 overflow-y-auto p-6 space-y-3">
                <h3 className="text-xs font-medium text-neutral-500 uppercase tracking-wider mb-4">Current Subject Map</h3>
                {(!classSubjects[selectedClass.id] || classSubjects[selectedClass.id].length === 0) ? (
                  <p className="text-sm text-neutral-500 italic text-center mt-10">No subjects mapped yet.</p>
                ) : (
                  classSubjects[selectedClass.id].map(sub => (
                    <div key={sub.id} className="bg-neutral-900/40 border border-neutral-800/80 rounded-xl p-3 flex justify-between items-center group">
                      <div>
                        <p className="text-sm font-medium text-neutral-200">{sub.subject_name}</p>
                        <p className="text-[10px] text-emerald-400 font-mono mt-0.5">{sub.teachers?.full_name}</p>
                      </div>
                      <button onClick={() => handleDeleteSubject(sub.id)} className="text-neutral-500 hover:bg-rose-950/50 hover:text-rose-400 p-2 rounded-lg opacity-0 group-hover:opacity-100 transition-all">
                         <FiTrash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* --- CLASSES DIRECTORY: GROUPED BY GRADE --- */}
      {isLoading ? (
        <div className="text-center p-12 text-neutral-500 animate-pulse">Synchronizing architectural data...</div>
      ) : sortedGrades.length === 0 ? (
        <div className="border border-dashed border-neutral-800 rounded-2xl p-16 text-center flex flex-col items-center justify-center">
           <svg className="w-12 h-12 text-neutral-700 mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1" d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10"></path></svg>
           <h3 className="text-lg font-medium text-white mb-1">Structural Void</h3>
           <p className="text-sm text-neutral-500">No classes have been initialized in the system yet.</p>
        </div>
      ) : (
        <div className="space-y-10">
          {sortedGrades.map(grade => (
            <div key={grade}>
              <div className="flex items-center gap-4 mb-4">
                <h3 className="text-sm font-semibold text-neutral-400 uppercase tracking-widest">{grade}</h3>
                <div className="flex-1 h-px bg-gradient-to-r from-neutral-800 to-transparent"></div>
              </div>
              
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {groupedClasses[grade].map(cls => (
                  <motion.div key={cls.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="bg-[#0a0a0a] border border-neutral-800/60 rounded-2xl overflow-hidden flex flex-col group hover:border-neutral-700 transition-colors shadow-lg">
                    
                    {/* CLICKABLE CARD AREA FOR ROUTING */}
                    <div onClick={() => navigate(`/hm/classes/${cls.id}`)} className="cursor-pointer">
                      <div className="p-5 border-b border-neutral-800/50 flex justify-between items-start bg-neutral-900/20 group-hover:bg-neutral-900/40 transition-colors">
                        <div>
                          <h3 className="text-2xl font-light text-white flex items-center gap-2">Class {cls.class_name}</h3>
                          <p className="text-xs text-neutral-500 mt-1 flex items-center gap-1.5">
                            <FiStar className={`w-3.5 h-3.5 ${cls.class_teacher_id ? 'text-emerald-500' : 'text-neutral-600'}`} />
                            Class Teacher: <span className={cls.class_teacher_id ? 'text-neutral-300 font-medium' : 'text-rose-400 font-medium italic'}>{cls.teachers?.full_name || 'Unassigned Action Required'}</span>
                          </p>
                        </div>
                      </div>
                      <div className="p-5 grid grid-cols-2 gap-4 flex-1">
                        <div>
                          <p className="text-[10px] uppercase tracking-wider text-neutral-500 mb-1">Timetable Base</p>
                          <p className="text-sm text-neutral-300 font-mono">{cls.start_time.slice(0,5)} • {cls.total_periods} Periods</p>
                        </div>
                        <div>
                          <p className="text-[10px] uppercase tracking-wider text-neutral-500 mb-1">Mapped Subjects</p>
                          <p className="text-sm text-emerald-400 font-mono">{(classSubjects[cls.id] || []).length} Associated</p>
                        </div>
                      </div>
                    </div>

                    {/* Action Button (Stops propagation to avoid routing when opening modal) */}
                    <div className="p-4 border-t border-neutral-800/50 bg-neutral-900/20">
                      <button 
                        onClick={(e) => { e.stopPropagation(); setSelectedClass(cls); }}
                        className="w-full py-2 bg-neutral-800/50 hover:bg-neutral-700/80 rounded-lg text-xs font-medium text-white transition-colors border border-neutral-700 flex justify-center items-center gap-2"
                      >
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z"></path><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"></path></svg>
                        Manage Settings
                      </button>
                    </div>
                  </motion.div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default HMClasses;