import React, { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../context/AuthContext';
import { 
  FiArrowLeft, FiSearch, FiFilter, FiDownload, FiCheck, FiX, FiActivity, FiUser, FiCpu, FiBookOpen, FiClock, FiFileText, FiCheckSquare, FiMoreHorizontal, FiMessageSquare, FiBell, FiAward, FiPhoneCall, FiCalendar
} from 'react-icons/fi';
import SendNotificationModal from '../../components/shared/SendNotificationModal';

// --- EXPLY AI CONFIGURATION ---
const GROQ_API_KEY = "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";
const GROQ_URL = "https://api.groq.com/openai/v1/chat/completions";

const generateStudentDiagnostic = async (studentName, dataMatrix) => {
  const systemInstructionText = `
You are 'Exply AI', an elite educational intelligence analytics engine.
Your purpose is to synthesize a student's diverse educational data vectors into a holistic, highly impressive 3-4 sentence executive overview for the Head Master.
Focus areas: Core academic capability, knowledge strengths, attendance trends, behavior commendations/flags, and concrete areas for future performance elevation.
Tone: Definitive, highly professional, analytical, objective, and deeply insightful. Highlight specific percentages and metric volumes.
Rules:
1. Address the student specifically by name (${studentName}).
2. Do NOT use markdown syntax (no bold text, no bullet points, no asterisks, no hashes). Output plain text only.
3. Keep the briefing highly impactful and strictly under 70 words.
  `;

  const userPrompt = `Current Local Time: ${new Date().toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true })}
Synthesize the live metric envelope for student ${studentName}:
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
    return responseData?.choices?.[0]?.message?.content || "Ecosystem parameter tracing nominal. Core development benchmarks tracking as anticipated.";
  } catch (error) {
    console.error("Exply AI Pipeline Error:", error);
    return `Holistic synthesis matrix offline. Telemetry confirms a baseline record of ${dataMatrix.totalAssessments} formal assessment matrices and ${dataMatrix.behavioralFlagsCount} behavioral observation points.`;
  }
};

// --- DATA NORMALIZATION ENGINE ---
const normalizeGender = (g) => {
    if (!g) return null;
    const lower = g.toLowerCase().trim();
    if (lower === 'boy' || lower === 'male' || lower === 'm') return 'Male';
    if (lower === 'girl' || lower === 'female' || lower === 'f') return 'Female';
    return g.charAt(0).toUpperCase() + g.slice(1);
};

const HMClassRegistry = () => {
  const { classId } = useParams();
  const navigate = useNavigate();
  const { currentUser } = useAuth();

  const [isLoading, setIsLoading] = useState(true);
  const [classInfo, setClassInfo] = useState(null);
  const [students, setStudents] = useState([]);
  const [absenteesToday, setAbsenteesToday] = useState([]);
  
  // Filtering
  const [searchQuery, setSearchQuery] = useState("");
  const [genderFilter, setGenderFilter] = useState("All");

  // 360 Dossier State
  const [selectedStudent, setSelectedStudent] = useState(null);
  const [studentLogs, setStudentLogs] = useState([]);
  const [studentLeaves, setStudentLeaves] = useState([]);
  const [academicRecords, setAcademicRecords] = useState([]);
  const [dossierTab, setDossierTab] = useState("analytics"); // analytics, academic, behavior, info
  
  // Notification Modal State
  const [isNotificationModalOpen, setIsNotificationModalOpen] = useState(false);
  const [isAnalyticsLoading, setIsAnalyticsLoading] = useState(false);
  const [showAllRemarks, setShowAllRemarks] = useState(false);

  // Exply AI Typewriter State & Ref
  const [aiDossierText, setAiDossierText] = useState("");
  const typewriterIntervalRef = useRef(null);

  useEffect(() => {
    fetchClassData();
    // Cleanup interval on unmount
    return () => {
        if (typewriterIntervalRef.current) clearInterval(typewriterIntervalRef.current);
    };
  }, [classId]);

  const fetchClassData = async () => {
    setIsLoading(true);
    const todayStr = new Date().toISOString().split('T')[0];

    // 1. Fetch Class Info
    const { data: cls } = await supabase
      .from('classes')
      .select('*, teachers(full_name)')
      .eq('id', classId)
      .single();
    if (cls) setClassInfo(cls);

    // 2. Fetch Students WITH Joined Parent Data
    const { data: stds } = await supabase
      .from('students')
      .select('*, parents(*)')
      .eq('class_id', classId)
      .order('full_name', { ascending: true });
    
    if (stds) {
        const mappedStudents = stds.map(student => {
            const parentRecord = student.parents && student.parents.length > 0 ? student.parents[0] : null;
            return { 
                ...student, 
                parentObj: parentRecord,
                gender: normalizeGender(student.gender) 
            };
        });
        setStudents(mappedStudents);
    }

    // 3. Fetch Today's Absentees
    const { data: attendance } = await supabase
      .from('daily_attendance')
      .select('student_id')
      .eq('class_id', classId)
      .eq('date', todayStr)
      .eq('status', 'Absent');
    
    if (attendance) setAbsenteesToday(attendance.map(a => a.student_id));
    setIsLoading(false);
  };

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

  const closeDossier = () => {
      setSelectedStudent(null);
      if (typewriterIntervalRef.current) clearInterval(typewriterIntervalRef.current);
  };

  const openStudentDossier = async (student) => {
    setSelectedStudent(student);
    setStudentLogs([]);
    setStudentLeaves([]);
    setAcademicRecords([]);
    setDossierTab("analytics");
    setShowAllRemarks(false);
    setIsAnalyticsLoading(true);
    setAiDossierText("Exply AI is evaluating holistic student parameters and assembling telemetry...");
    
    try {
        const now = new Date();
        const currentMonth = now.getMonth();
        const currentYear = now.getFullYear();
        const firstDayOfMonth = new Date(currentYear, currentMonth, 1).toISOString().split('T')[0];
        const lastDayOfMonth = new Date(currentYear, currentMonth + 1, 0).toISOString().split('T')[0];

        const [logsResponse, leavesResponse, academicResponse, attResponse] = await Promise.all([
            supabase.from('student_remarks').select('*, teachers(full_name)').eq('student_id', student.id).order('created_at', { ascending: false }),
            supabase.from('student_leaves').select('*').eq('student_id', student.id).order('created_at', { ascending: false }),
            supabase.from('academic_records').select('*, teachers(full_name)').eq('student_id', student.id).order('created_at', { ascending: false }),
            supabase.from('daily_attendance').select('*').eq('student_id', student.id).gte('date', firstDayOfMonth).lte('date', lastDayOfMonth).order('date', { ascending: false })
        ]);

        const logs = logsResponse.data || [];
        const leaves = leavesResponse.data || [];
        const academics = academicResponse.data || [];
        const att = attResponse.data || [];

        setStudentLogs(logs);
        setStudentLeaves(leaves);
        setAcademicRecords(academics);

        // Precompute raw stats for the AI background worker
        let totalEarned = 0; let totalPossible = 0;
        academics.forEach(rec => {
            const obtained = rec.score_obtained ?? rec.marks_obtained ?? rec.score ?? 0;
            const maximum = rec.total_score ?? rec.max_marks ?? 100;
            totalEarned += Number(obtained);
            totalPossible += Number(maximum);
        });
        const aggregateAccuracy = totalPossible > 0 ? Math.round((totalEarned / totalPossible) * 100) : 0;

        const totalMonthDays = att.length;
        const totalAbsences = att.filter(a => a.status === 'Absent').length;
        const monthlyAttendancePercent = totalMonthDays > 0 ? Math.round(((totalMonthDays - totalAbsences) / totalMonthDays) * 100) : 100;
        
        // Ensure totalAssessments is defined here!
        const totalAssessments = academics.length;
        
        setIsAnalyticsLoading(false);

        // Trigger asynchronous background intelligence pipeline
        const diagnosticInput = {
            academicAccuracyStrength: totalAssessments > 0 ? `${aggregateAccuracy}%` : 'No Data',
            totalAssessments: totalAssessments,
            recentAssessments: academics.slice(0, 3).map(a => `${a.title}: ${a.score_obtained}/${a.total_score}`),
            monthlyAttendancePercent: totalMonthDays > 0 ? `${monthlyAttendancePercent}%` : 'No Data',
            totalAbsencesThisMonth: totalAbsences,
            isAbsentToday: absenteesToday.includes(student.id),
            behavioralFlagsCount: logs.length,
            recentRemarks: logs.slice(0, 3).map(r => `[${r.sentiment}] ${r.category}: ${r.remark_text}`)
        };

        generateStudentDiagnostic(student.full_name, diagnosticInput).then(aiBriefing => {
            triggerTypewriter(aiBriefing);
        });

    } catch (err) {
        console.error(err);
        setIsAnalyticsLoading(false);
        triggerTypewriter("Error processing student telemetry. Core databases temporarily unreachable.");
    }
  };

  // Group Academic Records by Subject
  const getGroupedAcademics = () => {
    const groups = {};
    academicRecords.forEach(record => {
      const subject = record.subject_name || 'General / STEM';
      if (!groups[subject]) groups[subject] = [];
      groups[subject].push(record);
    });
    return groups;
  };

  // Filter Logic
  const filteredStudents = students.filter(s => {
    const matchesSearch = s.full_name.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesGender = genderFilter === 'All' || s.gender === genderFilter;
    return matchesSearch && matchesGender;
  });

  const groupedData = getGroupedAcademics();

  if (isLoading) return <div className="p-12 text-center text-neutral-500 animate-pulse">Syncing Class Registry Engine...</div>;

  return (
    <div className="max-w-7xl mx-auto space-y-6 pb-12 relative">
      
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between mb-8 gap-4">
        <div>
          <button onClick={() => navigate('/hm/classes')} className="text-emerald-500 hover:text-emerald-400 text-xs font-medium flex items-center gap-1.5 mb-4 uppercase tracking-wider transition-colors">
             <FiArrowLeft /> Back to Class Engine
          </button>
          <h2 className="text-3xl font-light text-white mb-1">Class {classInfo?.class_name} Registry</h2>
          <p className="text-sm text-neutral-500">Class Instructor: <span className="text-neutral-300">{classInfo?.teachers?.full_name || 'Unassigned'}</span></p>
        </div>
        
        {/* Quick KPI Stats */}
        <div className="flex gap-4">
          <div className="bg-neutral-900/40 border border-neutral-800 rounded-lg px-5 py-3">
             <div className="text-[10px] uppercase text-neutral-500 tracking-wider">Total Enrolled</div>
             <div className="text-xl font-medium text-white">{students.length}</div>
          </div>
          <div className="bg-rose-950/20 border border-rose-900/30 rounded-lg px-5 py-3">
             <div className="text-[10px] uppercase text-rose-500/70 tracking-wider">Absent Today</div>
             <div className="text-xl font-medium text-rose-400">{absenteesToday.length}</div>
          </div>
        </div>
      </div>

      {/* Filters & Search */}
      <div className="flex flex-col sm:flex-row gap-4 bg-[#0a0a0a] p-4 rounded-xl border border-neutral-800/80 shadow-lg">
        <div className="relative flex-1">
          <FiSearch className="absolute left-3 top-3.5 text-neutral-500" />
          <input 
            type="text" 
            placeholder="Search student by name..." 
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full bg-neutral-900/50 border border-neutral-700 rounded-lg pl-10 pr-4 py-2.5 text-sm text-white focus:border-emerald-500 outline-none transition-colors"
          />
        </div>
        <div className="relative w-full sm:w-48 shrink-0">
          <FiFilter className="absolute left-3 top-3.5 text-neutral-500" />
          <select 
            value={genderFilter}
            onChange={(e) => setGenderFilter(e.target.value)}
            className="w-full bg-neutral-900/50 border border-neutral-700 rounded-lg pl-10 pr-4 py-2.5 text-sm text-white focus:border-emerald-500 outline-none appearance-none"
          >
            <option value="All">All Genders</option>
            <option value="Male">Male</option>
            <option value="Female">Female</option>
          </select>
        </div>
      </div>

      {/* Student Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
        {filteredStudents.map(student => {
          const isAbsent = absenteesToday.includes(student.id);
          return (
            <motion.div 
              initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}
              key={student.id} 
              onClick={() => openStudentDossier(student)}
              className={`relative bg-[#0a0a0a] rounded-xl p-5 cursor-pointer transition-all group overflow-hidden ${
                isAbsent ? 'border border-rose-900/50 hover:border-rose-700/50' : 'border border-neutral-800 hover:border-emerald-500/50'
              }`}
            >
              {isAbsent && <div className="absolute top-0 right-0 w-2 h-full bg-rose-500/80"></div>}
              
              <div className="flex items-center gap-3 mb-4">
                <div className={`w-10 h-10 rounded-full flex items-center justify-center font-bold text-sm shadow-inner ${
                  isAbsent ? 'bg-rose-950/50 text-rose-400 border border-rose-900/50' : 'bg-neutral-800 text-neutral-300 border border-neutral-700'
                }`}>
                  {student.full_name.charAt(0)}
                </div>
                <div>
                  <h4 className="text-sm font-medium text-white group-hover:text-emerald-400 transition-colors">{student.full_name}</h4>
                  <p className="text-[10px] text-neutral-500 font-mono">Roll: {student.roll_number || 'N/A'}</p>
                </div>
              </div>
              
              <div className="flex justify-between items-center mt-2 border-t border-neutral-800/50 pt-3">
                <span className={`text-[10px] uppercase tracking-wider font-semibold px-2 py-0.5 rounded border ${
                  isAbsent ? 'bg-rose-500/10 text-rose-500 border-rose-500/20' : 'bg-emerald-500/10 text-emerald-500 border-emerald-500/20'
                }`}>
                  {isAbsent ? 'Absent Today' : 'Present'}
                </span>
                <span className="text-[10px] text-neutral-500 flex items-center gap-1 group-hover:text-white transition-colors">
                  Inspect &rarr;
                </span>
              </div>
            </motion.div>
          );
        })}
        {filteredStudents.length === 0 && (
            <div className="col-span-full p-12 text-center text-neutral-500">No students match your current filters.</div>
        )}
      </div>

      {/* --- 360 ADVANCED FACULTY INSPECTION MODAL --- */}
      <AnimatePresence>
        {selectedStudent && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-[60] flex justify-end bg-black/70 backdrop-blur-sm">
            <motion.div initial={{ x: "100%" }} animate={{ x: 0 }} exit={{ x: "100%" }} transition={{ type: "spring", stiffness: 280, damping: 28 }} className="w-full max-w-lg bg-[#0a0a0a] border-l border-neutral-800 h-full shadow-2xl flex flex-col">
              
              {/* Profile Header */}
              <div className="p-6 border-b border-neutral-800 flex justify-between items-start bg-neutral-900/30">
                <div className="flex gap-4 items-center">
                  <div className={`w-12 h-12 rounded-full flex items-center justify-center text-lg font-bold border shadow-inner ${absenteesToday.includes(selectedStudent.id) ? 'bg-rose-950/50 text-rose-500 border-rose-900' : 'bg-emerald-950/40 text-emerald-400 border-emerald-900/50'}`}>
                    {selectedStudent.full_name.charAt(0)}
                  </div>
                  <div>
                    <h2 className="text-lg font-medium text-white">{selectedStudent.full_name}</h2>
                    <p className="text-xs text-neutral-400 font-mono mt-0.5">ID: {selectedStudent.admission_number || 'N/A'} • Class {classInfo?.class_name}</p>
                  </div>
                </div>
                <div className="flex gap-2">
                    <button onClick={() => setIsNotificationModalOpen(true)} className="text-indigo-400 hover:text-white hover:bg-indigo-600/50 bg-indigo-950/50 border border-indigo-900/50 p-2 rounded-full transition-colors shadow-inner" title="Send Notification to Student/Parent">
                        <FiBell />
                    </button>
                    <button onClick={closeDossier} className="text-neutral-500 hover:text-white bg-neutral-800/50 p-2 rounded-full transition-colors shadow-inner">
                        <FiX />
                    </button>
                </div>
              </div>

              {/* Sub-Navigation Tabs */}
              <div className="flex border-b border-neutral-800 bg-[#050505] px-4 overflow-x-auto scrollbar-none">
                <button onClick={() => setDossierTab('analytics')} className={`px-4 py-3.5 text-xs font-medium border-b-2 transition-all whitespace-nowrap flex items-center gap-1.5 ${dossierTab === 'analytics' ? 'border-cyan-500 text-cyan-400' : 'border-transparent text-neutral-500 hover:text-white'}`}>
                  <FiCpu /> Intelligence
                </button>
                <button onClick={() => setDossierTab('academic')} className={`px-4 py-3.5 text-xs font-medium border-b-2 transition-all whitespace-nowrap flex items-center gap-1.5 ${dossierTab === 'academic' ? 'border-blue-500 text-blue-400' : 'border-transparent text-neutral-500 hover:text-white'}`}>
                  <FiBookOpen /> Academic Breakdowns
                </button>
                <button onClick={() => setDossierTab('behavior')} className={`px-4 py-3.5 text-xs font-medium border-b-2 transition-all whitespace-nowrap flex items-center gap-1.5 ${dossierTab === 'behavior' ? 'border-amber-500 text-amber-400' : 'border-transparent text-neutral-500 hover:text-white'}`}>
                  <FiActivity /> Observation Logs
                </button>
                <button onClick={() => setDossierTab('info')} className={`px-4 py-3.5 text-xs font-medium border-b-2 transition-all whitespace-nowrap flex items-center gap-1.5 ${dossierTab === 'info' ? 'border-emerald-500 text-emerald-400' : 'border-transparent text-neutral-500 hover:text-white'}`}>
                  <FiUser /> Vital Info
                </button>
              </div>

              {/* Tab Display Panel */}
              <div className="flex-1 overflow-y-auto bg-[#050505]/40 p-6 space-y-6">
                
                {/* TAB 1: INTELLIGENCE ENGINE */}
                {dossierTab === 'analytics' && (
                  <div className="space-y-6">
                    <div className="bg-gradient-to-r from-cyan-950/20 to-black border border-cyan-900/30 rounded-2xl p-5 relative overflow-hidden shadow-lg">
                      <div className="absolute right-0 top-0 p-4 opacity-10"><FiCpu size={40} className="text-cyan-400" /></div>
                      <h3 className="text-[10px] font-semibold text-cyan-400 uppercase tracking-widest mb-3 flex items-center gap-1.5">
                          <FiCpu /> Exply AI Diagnostic
                          {aiDossierText.includes("evaluating holistic") && (
                              <span className="w-1.5 h-1.5 rounded-full bg-cyan-500 animate-pulse ml-1" />
                          )}
                      </h3>
                      <p className={`text-sm leading-relaxed font-light min-h-[70px] ${aiDossierText.includes("evaluating holistic") ? "text-cyan-300 animate-pulse" : "text-neutral-200"}`}>
                        {aiDossierText}
                        {!aiDossierText.includes("evaluating holistic") && aiDossierText.length > 0 && <span className="inline-block w-1 h-3.5 ml-1 bg-cyan-400 animate-pulse align-middle" />}
                      </p>
                    </div>

                    {/* Smart Performance Statistics */}
                    <div className="grid grid-cols-2 gap-4">
                      <div className="bg-neutral-900/20 border border-neutral-800 rounded-xl p-4">
                        <span className="text-[10px] uppercase text-neutral-500 tracking-wider">Exam Compliance</span>
                        <div className="text-xl font-medium text-white mt-1">{academicRecords.length} <span className="text-xs text-neutral-500">logged</span></div>
                      </div>
                      <div className="bg-neutral-900/20 border border-neutral-800 rounded-xl p-4">
                        <span className="text-[10px] uppercase text-neutral-500 tracking-wider">Leave Index</span>
                        <div className="text-xl font-medium text-white mt-1">
                          {studentLeaves.length} <span className="text-xs text-neutral-500">Applications</span>
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* TAB 2: SUBJECT BY SUBJECT BREAKDOWNS */}
                {dossierTab === 'academic' && (
                  <div className="space-y-6">
                    <h3 className="text-xs font-semibold text-neutral-400 uppercase tracking-widest flex items-center gap-2">
                      <FiCheckSquare className="text-blue-500" /> Subject Metrics Matrix
                    </h3>
                    
                    {Object.keys(groupedData).length === 0 ? (
                      <div className="text-center py-12 text-xs text-neutral-600 border border-dashed border-neutral-800 rounded-xl">
                        No evaluations or test grades entered for this student cycle.
                      </div>
                    ) : (
                      Object.entries(groupedData).map(([subjectName, records]) => (
                        <div key={subjectName} className="bg-neutral-900/30 border border-neutral-800 rounded-xl p-4 space-y-3">
                          <div className="flex justify-between items-center border-b border-neutral-800/60 pb-2">
                            <span className="text-xs font-medium text-neutral-200 uppercase tracking-wide flex items-center gap-1.5">
                              <FiBookOpen className="text-neutral-500 text-xs" /> {subjectName}
                            </span>
                            <span className="text-[10px] font-mono bg-blue-950/40 border border-blue-900/50 text-blue-400 px-2 py-0.5 rounded">
                              {records.length} {records.length === 1 ? 'Entry' : 'Entries'}
                            </span>
                          </div>

                          <div className="space-y-2.5">
                            {records.map(rec => {
                              const rawObtained = rec.score_obtained ?? rec.marks_obtained ?? rec.obtained_marks ?? rec.obtained_mark ?? rec.mark_obtained ?? rec.score ?? rec.marks ?? rec.mark ?? 0;
                              const rawMax = rec.total_score ?? rec.max_marks ?? rec.maximum_marks ?? rec.total_marks ?? rec.total_mark ?? rec.total ?? 100;
                              
                              const marksObtained = Number(rawObtained) || 0;
                              const maxMarks = Number(rawMax) || 100;
                              const pct = maxMarks > 0 ? (marksObtained / maxMarks) * 100 : 0;

                              let labelColor = 'text-emerald-400 bg-emerald-950/20 border-emerald-900/40';
                              if (pct < 45) labelColor = 'text-rose-400 bg-rose-950/20 border-rose-900/40';
                              else if (pct < 75) labelColor = 'text-amber-400 bg-amber-950/20 border-amber-900/40';

                              return (
                                <div key={rec.id} className="bg-[#050505]/60 border border-neutral-800/80 rounded-lg p-3 flex justify-between items-start">
                                  <div className="space-y-1">
                                    <div className="text-xs text-white font-medium">{rec.title}</div>
                                    <div className="text-[10px] text-neutral-500 flex items-center gap-2">
                                      <span>Type: {rec.assessment_type || rec.type || 'Assessment'}</span>
                                      <span>•</span>
                                      <span>By: {rec.teachers?.full_name || 'Faculty'}</span>
                                    </div>
                                    {rec.remarks && (
                                      <p className="text-[11px] text-neutral-400 italic bg-neutral-900/40 px-2 py-1 rounded border border-neutral-800/50 mt-1">
                                        "{rec.remarks}"
                                      </p>
                                    )}
                                  </div>
                                  <div className={`text-right font-mono px-2.5 py-1 rounded border text-sm font-semibold ${labelColor}`}>
                                    {marksObtained}<span className="text-[10px] opacity-60">/{maxMarks}</span>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                )}

                {/* TAB 3: OBSERVATION LOGS */}
                {dossierTab === 'behavior' && (
                  <div className="space-y-4">
                    <h3 className="text-xs font-semibold text-neutral-400 uppercase tracking-widest flex items-center gap-2">
                      <FiAward className="text-amber-500" /> Disciplinary & General Remarks
                    </h3>
                    {studentLogs.length === 0 ? (
                      <div className="text-xs text-neutral-600 italic py-4">No behavioral marks or tracking parameters added.</div>
                    ) : (
                      <div className="space-y-4 relative before:absolute before:inset-0 before:ml-2.5 before:w-px before:bg-neutral-800">
                        {studentLogs.map(log => (
                          <div key={log.id} className="relative flex items-start gap-4">
                            <div className={`mt-1.5 w-2 h-2 rounded-full z-10 shrink-0 ${log.sentiment === 'Positive' ? 'bg-emerald-500 animate-pulse' : log.sentiment === 'Negative' ? 'bg-rose-500' : 'bg-blue-500'} border-2 border-[#0a0a0a] ring-2 ring-neutral-800`}></div>
                            <div className="flex-1 bg-neutral-900/30 border border-neutral-800 rounded-lg p-3">
                              <div className="flex justify-between items-center mb-1.5">
                                <span className="text-[9px] uppercase tracking-wider font-semibold px-2 py-0.5 rounded border border-neutral-700 bg-neutral-800 text-neutral-300">
                                  {log.category}
                                </span>
                                <span className="text-[9px] text-neutral-500 font-mono">
                                  {new Date(log.created_at).toLocaleDateString()}
                                </span>
                              </div>
                              <p className="text-xs text-neutral-300">"{log.remark_text}"</p>
                              <div className="text-[9px] text-neutral-500 border-t border-neutral-800/60 pt-1.5 mt-2">Logged by: {log.teachers?.full_name || 'Faculty'}</div>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* TAB 4: VITAL INFO & GUARDIANS */}
                {dossierTab === 'info' && (
                  <div className="space-y-5">
                    <div className="bg-neutral-900/30 border border-neutral-800 rounded-xl p-5">
                      <h3 className="text-xs font-semibold text-neutral-400 uppercase tracking-widest mb-4 flex items-center gap-2">
                        <FiUser className="text-emerald-500" /> Guardian Particulars
                      </h3>
                      
                      <div className="space-y-4">
                        <div>
                          <p className="text-[10px] uppercase text-neutral-500 tracking-wider">Registered Name</p>
                          <p className="text-sm font-medium text-white mt-0.5">
                            {selectedStudent.parents && selectedStudent.parents.length > 0 
                              ? selectedStudent.parents[0].parent_names 
                              : selectedStudent.parent_name || 'Not Available'}
                          </p>
                        </div>
                        
                        <div className="bg-[#050505] p-3 rounded-lg border border-neutral-800">
                          <p className="text-[10px] uppercase text-neutral-500 tracking-wider mb-1">Direct Secure Line</p>
                          <p className="text-base font-mono text-emerald-400 flex items-center gap-2">
                            <FiPhoneCall className="text-sm" /> 
                            {selectedStudent.parents && selectedStudent.parents.length > 0 
                              ? selectedStudent.parents[0].contact_number 
                              : selectedStudent.parent_contact || '+91 - Missing'}
                          </p>
                        </div>
                      </div>
                    </div>

                    {/* Leave Form Records */}
                    <div className="space-y-3">
                      <h3 className="text-xs font-semibold text-neutral-400 uppercase tracking-widest flex items-center gap-1.5">
                        <FiCalendar className="text-rose-500" /> Term Absences
                      </h3>
                      {studentLeaves.length === 0 ? (
                        <div className="text-xs text-neutral-600 italic p-1">Zero formal leave letters submitted.</div>
                      ) : (
                        <div className="space-y-2.5">
                          {studentLeaves.map(leave => (
                            <div key={leave.id} className="bg-neutral-900/20 border border-neutral-800 rounded-lg p-3 text-xs">
                              <div className="flex justify-between items-center mb-1">
                                <span className="text-white font-medium">Date: {leave.leave_date}</span>
                                <span className={`text-[9px] uppercase border px-1.5 py-0.5 rounded font-semibold ${
                                  leave.status === 'Approved' ? 'text-emerald-500 border-emerald-900 bg-emerald-950/20' : 'text-yellow-500 border-yellow-900 bg-yellow-950/20'
                                }`}>
                                  {leave.status || 'Pending'}
                                </span>
                              </div>
                              <p className="text-neutral-400 italic">"{leave.reason}"</p>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                )}

              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Send Notification Modal */}
      {selectedStudent && (
        <SendNotificationModal 
            isOpen={isNotificationModalOpen}
            onClose={() => setIsNotificationModalOpen(false)}
            targetClassId={classId}
            targetUserId={selectedStudent.id}
            contextName={`${selectedStudent.full_name} (${classInfo?.class_name})`}
        />
      )}
    </div>
  );
};

export default HMClassRegistry;