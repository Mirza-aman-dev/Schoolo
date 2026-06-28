import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../context/AuthContext';
import { FiStar, FiBookOpen, FiMail, FiAward, FiUsers } from 'react-icons/fi';

const StudentDirectory = () => {
  const { currentUser } = useAuth();
  
  const [isLoading, setIsLoading] = useState(true);
  const [classInfo, setClassInfo] = useState(null);
  const [classTeacher, setClassTeacher] = useState(null);
  const [subjectTeachers, setSubjectTeachers] = useState([]);

  useEffect(() => {
    if (currentUser) fetchFacultyData();
  }, [currentUser]);

  const fetchFacultyData = async () => {
    setIsLoading(true);

    try {
      // 1. Fetch Student's Class ID
      const { data: studentData } = await supabase
        .from('students')
        .select('class_id')
        .eq('id', currentUser.id)
        .single();

      if (!studentData?.class_id) throw new Error("No class assigned");

      // 2. Fetch Class Details & Class Teacher
      const { data: clsData } = await supabase
        .from('classes')
        .select('class_name, teachers(*)')
        .eq('id', studentData.class_id)
        .single();

      if (clsData) {
        setClassInfo(clsData.class_name);
        setClassTeacher(clsData.teachers); // The joined class teacher profile
      }

      // 3. Fetch all Subjects and their assigned Subject Teachers for this Class
      const { data: subjectsData } = await supabase
        .from('class_subjects')
        .select('subject_name, teachers(*)')
        .eq('class_id', studentData.class_id)
        .order('subject_name', { ascending: true });

      if (subjectsData) {
        setSubjectTeachers(subjectsData);
      }

    } catch (error) {
      console.error("Error fetching directory:", error);
    }
    
    setIsLoading(false);
  };

  const containerVariants = { hidden: { opacity: 0 }, show: { opacity: 1, transition: { staggerChildren: 0.1 } } };
  const itemVariants = { hidden: { opacity: 0, y: 20 }, show: { opacity: 1, y: 0 } };

  if (isLoading) return <div className="p-12 text-center text-neutral-500 animate-pulse">Loading Faculty Directory...</div>;

  return (
    <motion.div variants={containerVariants} initial="hidden" animate="show" className="max-w-6xl mx-auto space-y-8 pb-12">
      
      {/* 1. DIRECTORY HERO */}
      <motion.div variants={itemVariants} className="bg-gradient-to-br from-indigo-900/40 to-[#0a0a0a] border border-indigo-500/20 rounded-3xl p-8 md:p-10 relative overflow-hidden flex flex-col md:flex-row md:items-center justify-between gap-6 shadow-xl">
        <div className="absolute right-0 top-0 w-64 h-64 bg-indigo-500/10 rounded-full blur-3xl pointer-events-none"></div>
        
        <div className="relative z-10">
          <span className="bg-indigo-950 border border-indigo-500/30 text-indigo-400 text-[10px] font-bold uppercase tracking-widest px-3 py-1 rounded-full mb-4 inline-block">
              Class {classInfo || 'N/A'}
          </span>
          <h2 className="text-3xl font-light text-white mb-2 flex items-center gap-3">
            Faculty Directory
          </h2>
          <p className="text-sm text-indigo-200/70 max-w-md leading-relaxed">
            Your dedicated academic team. Connect with your class teacher for general inquiries or reach out directly to subject specialists for coursework assistance.
          </p>
        </div>

        <div className="bg-[#050505]/50 border border-neutral-800/80 p-5 rounded-2xl relative z-10 min-w-[200px] text-center backdrop-blur-md">
            <FiUsers className="w-8 h-8 text-indigo-500 mx-auto mb-2 opacity-80" />
            <div className="text-2xl font-light text-white">{subjectTeachers.length + (classTeacher ? 1 : 0)}</div>
            <div className="text-[10px] uppercase tracking-widest text-neutral-500 mt-1">Total Faculty</div>
        </div>
      </motion.div>

      {/* 2. PRIMARY CLASS TEACHER */}
      <motion.div variants={itemVariants} className="space-y-4">
        <h3 className="text-xs font-semibold text-neutral-500 uppercase tracking-widest flex items-center gap-2">
            <FiStar className="text-emerald-500" /> Primary Class Teacher
        </h3>
        
        {!classTeacher ? (
            <div className="bg-[#0a0a0a] border border-dashed border-neutral-800 rounded-2xl p-8 text-center text-sm text-neutral-500">
                No class teacher assigned yet.
            </div>
        ) : (
            <div className="bg-gradient-to-r from-emerald-950/20 to-[#0a0a0a] border border-emerald-900/30 rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-6 shadow-lg shadow-emerald-900/5 hover:border-emerald-500/50 transition-colors group">
                <div className="flex items-center gap-5">
                    <div className="w-16 h-16 rounded-full bg-emerald-900/50 flex shrink-0 items-center justify-center text-2xl font-light text-emerald-400 border-2 border-emerald-800 shadow-inner group-hover:bg-emerald-800/50 transition-colors">
                        {classTeacher.full_name.charAt(0)}
                    </div>
                    <div>
                        <h4 className="text-xl font-medium text-white group-hover:text-emerald-300 transition-colors">{classTeacher.full_name}</h4>
                        <p className="text-xs text-neutral-400 font-mono mt-1 mb-2">Class {classInfo} Form Tutor</p>
                        <span className="inline-flex text-[10px] uppercase tracking-wider font-semibold px-2 py-0.5 rounded border bg-emerald-500/10 text-emerald-400 border-emerald-500/20">
                            Primary Contact
                        </span>
                    </div>
                </div>

                <a 
                    href={`mailto:${classTeacher.email}`} 
                    className="w-full sm:w-auto bg-[#050505] hover:bg-neutral-800 text-white border border-neutral-700 px-6 py-3 rounded-xl text-sm font-medium transition-all flex justify-center items-center gap-2 shadow-md"
                >
                    <FiMail className="text-neutral-400" /> Message Tutor
                </a>
            </div>
        )}
      </motion.div>

      {/* 3. SUBJECT TEACHERS GRID */}
      <motion.div variants={itemVariants} className="space-y-4 pt-4">
        <h3 className="text-xs font-semibold text-neutral-500 uppercase tracking-widest flex items-center gap-2">
            <FiBookOpen className="text-blue-500" /> Subject Specialists
        </h3>

        {subjectTeachers.length === 0 ? (
            <div className="bg-[#0a0a0a] border border-dashed border-neutral-800 rounded-2xl p-12 text-center text-sm text-neutral-500">
                Subject mapping incomplete. Please check back later.
            </div>
        ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {subjectTeachers.map((mapping, idx) => {
                    // Extract teacher, fallback to 'Unassigned' if mapping is empty
                    const teacher = mapping.teachers;

                    return (
                        <div key={idx} className="bg-[#0a0a0a] border border-neutral-800/80 rounded-2xl p-5 hover:border-blue-500/40 transition-all hover:-translate-y-1 hover:shadow-xl hover:shadow-blue-900/10 group flex flex-col h-full">
                            
                            <div className="flex justify-between items-start mb-4">
                                <span className="text-[10px] uppercase tracking-widest font-semibold px-2 py-1 rounded bg-blue-950/30 text-blue-400 border border-blue-900/50">
                                    {mapping.subject_name}
                                </span>
                                <FiAward className="text-neutral-600 group-hover:text-blue-500 transition-colors" />
                            </div>

                            <div className="flex items-center gap-4 mb-6 flex-1">
                                <div className="w-12 h-12 rounded-full bg-neutral-900 flex shrink-0 items-center justify-center text-lg font-light text-neutral-300 border border-neutral-700 shadow-inner group-hover:border-blue-700/50 group-hover:text-blue-300 transition-colors">
                                    {teacher ? teacher.full_name.charAt(0) : '?'}
                                </div>
                                <div>
                                    <h4 className="text-sm font-medium text-white leading-tight">
                                        {teacher ? teacher.full_name : 'Faculty Pending'}
                                    </h4>
                                    <p className="text-[10px] text-neutral-500 font-mono mt-1">Course Specialist</p>
                                </div>
                            </div>

                            {teacher?.email ? (
                                <a 
                                    href={`mailto:${teacher.email}`}
                                    className="block w-full text-center bg-neutral-900/50 hover:bg-neutral-800 text-neutral-300 text-xs font-medium py-2.5 rounded-lg border border-neutral-800 transition-colors"
                                >
                                    Email Faculty
                                </a>
                            ) : (
                                <button disabled className="w-full bg-[#050505] text-neutral-600 text-xs font-medium py-2.5 rounded-lg border border-neutral-800 cursor-not-allowed">
                                    Contact Unavailable
                                </button>
                            )}
                        </div>
                    );
                })}
            </div>
        )}
      </motion.div>

    </motion.div>
  );
};

export default StudentDirectory;