import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { useOutletContext } from 'react-router-dom';
import { supabase } from '../../lib/supabase';
import { FiTarget, FiActivity, FiCheckCircle, FiAlertCircle, FiCpu, FiAward, FiBell, FiMessageSquare } from 'react-icons/fi';

const ParentDashboard = () => {
  // Grab the global active child from the Layout
  const { selectedChild } = useOutletContext();
  
  const [isLoading, setIsLoading] = useState(true);
  
  // Child KPIs
  const [attendance, setAttendance] = useState({ percent: 100, text: "Calculating..." });
  const [academics, setAcademics] = useState({ percent: 0, latest: null });
  const [latestRemark, setLatestRemark] = useState(null);
  
  // Smart Narrative String
  const [aiNarrative, setAiNarrative] = useState("");

  useEffect(() => {
    if (selectedChild) fetchChildData();
  }, [selectedChild]);

  const fetchChildData = async () => {
    setIsLoading(true);

    try {
        // 1. Fetch Attendance Stats
        const { data: attData } = await supabase.from('daily_attendance').select('*').eq('student_id', selectedChild.id);
        let attPercent = 100;
        if (attData && attData.length > 0) {
            const absences = attData.filter(a => a.status === 'Absent').length;
            // Rough proxy logic: assume 30 days recorded so far for demo purposes.
            attPercent = Math.max(0, Math.round(((30 - absences) / 30) * 100));
        }
        setAttendance({ 
            percent: attPercent, 
            text: attPercent >= 90 ? "Excellent consistency" : attPercent >= 75 ? "Needs monitoring" : "Critical concern"
        });

        // 2. Fetch Academic Stats
        const { data: acadData } = await supabase.from('academic_records').select('*').eq('student_id', selectedChild.id).order('created_at', { ascending: false });
        let acPercent = 0;
        let latestTest = null;
        if (acadData && acadData.length > 0) {
            latestTest = acadData[0];
            let earned = 0; let possible = 0;
            acadData.forEach(r => { earned += parseFloat(r.score_obtained||0); possible += parseFloat(r.total_score||0); });
            acPercent = possible > 0 ? Math.round((earned / possible) * 100) : 0;
        }
        setAcademics({ percent: acPercent, latest: latestTest });

        // 3. Fetch Latest Behavior Remark
        const { data: remarkData } = await supabase.from('student_remarks').select('*, teachers(full_name)').eq('student_id', selectedChild.id).order('created_at', { ascending: false }).limit(1);
        if (remarkData && remarkData.length > 0) setLatestRemark(remarkData[0]);

        // 4. Generate AI Narrative based on fetched facts
        generateSmartNarrative(selectedChild.full_name, attPercent, acPercent, latestTest, remarkData?.[0]);

    } catch (error) {
        console.error("Error fetching child data:", error);
    }
    
    setIsLoading(false);
  };

  const generateSmartNarrative = (name, att, acad, test, remark) => {
      const firstName = name.split(' ')[0];
      let nar = `This week, ${firstName}'s profile indicates a solid operational rhythm. `;
      
      if (att < 85) nar += `Attendance is currently at ${att}%, which falls below the optimal threshold—please monitor their daily schedule. `;
      else nar += `Attendance is exceptionally stable at ${att}%. `;

      if (test) {
          const testScore = Math.round((test.score_obtained / test.total_score) * 100);
          nar += `In recent academics, they completed the "${test.title}" assessment, scoring ${testScore}%. `;
          if (testScore > 80) nar += `This reflects strong comprehension of the material. `;
          else nar += `We recommend reviewing the study modules for this unit. `;
      }

      if (remark) {
          nar += `A recent observation from Faculty member ${remark.teachers?.full_name || 'staff'} noted: "${remark.remark_text}".`;
      }

      setAiNarrative(nar);
  };

  const containerVariants = { hidden: { opacity: 0 }, show: { opacity: 1, transition: { staggerChildren: 0.1 } } };
  const itemVariants = { hidden: { opacity: 0, y: 20 }, show: { opacity: 1, y: 0 } };

  if (isLoading) return <div className="p-12 text-center text-neutral-500 animate-pulse">Compiling analytical report for {selectedChild?.full_name}...</div>;

  return (
    <motion.div variants={containerVariants} initial="hidden" animate="show" className="max-w-6xl mx-auto space-y-6 pb-12">
      
      {/* 1. DYNAMIC HEADER */}
      <motion.div variants={itemVariants} className="flex flex-col md:flex-row justify-between items-start md:items-end mb-6 gap-4 border-b border-neutral-800/60 pb-6">
        <div className="flex items-center gap-5">
            <div className="w-16 h-16 rounded-full bg-gradient-to-br from-indigo-900 to-black border border-indigo-500/30 flex items-center justify-center text-2xl font-light text-indigo-400 shadow-lg">
                {selectedChild.full_name.charAt(0)}
            </div>
            <div>
                <h1 className="text-3xl font-light text-white mb-1">{selectedChild.full_name}</h1>
                <div className="flex items-center gap-3 text-xs font-mono text-neutral-400">
                    <span className="bg-neutral-900 border border-neutral-800 px-2 py-1 rounded">Class {selectedChild.classes?.class_name || 'N/A'}</span>
                    <span>Roll: {selectedChild.roll_number}</span>
                    <span>Adm: {selectedChild.admission_number}</span>
                </div>
            </div>
        </div>
        <div className="bg-[#0a0a0a] border border-neutral-800 px-4 py-2 rounded-xl text-center shadow-lg">
            <div className="text-[10px] uppercase tracking-widest text-neutral-500">Form Tutor</div>
            <div className="text-sm font-medium text-white">{selectedChild.classes?.teachers?.full_name || 'Pending Allocation'}</div>
        </div>
      </motion.div>

      {/* 2. SYNTHETIC AI NARRATIVE */}
      <motion.div variants={itemVariants} className="bg-gradient-to-r from-emerald-950/20 to-black border border-emerald-900/30 rounded-3xl p-8 relative overflow-hidden shadow-2xl group">
        <div className="absolute top-0 right-0 w-64 h-64 bg-emerald-500/5 rounded-full blur-3xl pointer-events-none group-hover:bg-emerald-500/10 transition-colors duration-700"></div>
        <div className="relative z-10 flex flex-col sm:flex-row gap-6 items-start">
          <div className="p-4 bg-black rounded-2xl border border-emerald-900/50 shadow-inner shrink-0">
            <FiCpu className="w-8 h-8 text-emerald-400" />
          </div>
          <div>
            <h2 className="text-xs font-bold text-emerald-500 uppercase tracking-widest mb-3 flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
                System Analytical Narrative
            </h2>
            <p className="text-neutral-200 leading-relaxed font-light text-lg">
              {aiNarrative}
            </p>
          </div>
        </div>
      </motion.div>

      {/* 3. MACRO KPI DASHBOARD */}
      <motion.div variants={containerVariants} className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-2">
        
        {/* Attendance Card */}
        <motion.div variants={itemVariants} className="bg-[#0a0a0a] border border-neutral-800 rounded-3xl p-6 flex flex-col justify-between shadow-xl relative overflow-hidden group">
          <div className="absolute -right-6 -top-6 text-neutral-900 opacity-20 group-hover:scale-110 transition-transform"><FiCheckCircle size={120} /></div>
          <div className="relative z-10">
            <h3 className="text-[10px] text-neutral-500 font-bold uppercase tracking-widest mb-6">Attendance Matrix</h3>
            <div className="flex items-end gap-3">
                <div className={`text-6xl font-light ${attendance.percent >= 85 ? 'text-white' : 'text-rose-400'}`}>{attendance.percent}%</div>
            </div>
            <p className={`text-xs mt-3 flex items-center gap-1.5 ${attendance.percent >= 85 ? 'text-emerald-400' : 'text-rose-400'}`}>
                <FiActivity /> {attendance.text}
            </p>
          </div>
        </motion.div>

        {/* Academics Aggregate */}
        <motion.div variants={itemVariants} className="bg-[#0a0a0a] border border-neutral-800 rounded-3xl p-6 flex flex-col justify-between shadow-xl relative overflow-hidden group">
          <div className="absolute -right-6 -top-6 text-neutral-900 opacity-20 group-hover:scale-110 transition-transform"><FiTarget size={120} /></div>
          <div className="relative z-10">
            <h3 className="text-[10px] text-neutral-500 font-bold uppercase tracking-widest mb-6">Academic Aggregate</h3>
            <div className="flex items-end gap-3">
                <div className="text-6xl font-light text-white">{academics.percent}%</div>
            </div>
            <p className="text-xs text-blue-400 mt-3 flex items-center gap-1.5">
                <FiAward /> Across all recorded modules
            </p>
          </div>
        </motion.div>

        {/* Latest Test Focus */}
        <motion.div variants={itemVariants} className="bg-[#0a0a0a] border border-neutral-800 rounded-3xl p-6 flex flex-col justify-between shadow-xl relative overflow-hidden">
            <h3 className="text-[10px] text-neutral-500 font-bold uppercase tracking-widest mb-6">Latest Assessment Target</h3>
            {academics.latest ? (
                <div className="space-y-4 relative z-10">
                    <div>
                        <span className="text-[9px] uppercase tracking-wider text-amber-400 bg-amber-500/10 border border-amber-900/50 px-2 py-1 rounded-md">{academics.latest.assessment_type}</span>
                    </div>
                    <div className="text-sm font-medium text-white leading-tight">{academics.latest.title}</div>
                    <div className="bg-[#050505] rounded-xl p-3 border border-neutral-800/80 flex justify-between items-center">
                        <span className="text-xs text-neutral-500">Score Achieved:</span>
                        <span className="text-sm font-mono text-white bg-neutral-900 px-2 py-1 rounded">{academics.latest.score_obtained} / {academics.latest.total_score}</span>
                    </div>
                </div>
            ) : (
                <div className="flex-1 flex flex-col items-center justify-center text-center opacity-60">
                    <FiAlertCircle className="w-8 h-8 text-neutral-600 mb-2" />
                    <p className="text-xs text-neutral-400">No recent assessments logged.</p>
                </div>
            )}
        </motion.div>

      </motion.div>
    </motion.div>
  );
};

export default ParentDashboard;