import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { useOutletContext } from 'react-router-dom';
import { supabase } from '../../lib/supabase';
import { FiTrendingUp, FiTarget, FiAward, FiBookOpen, FiAlertCircle } from 'react-icons/fi';

const ParentAcademics = () => {
  // Grab the globally active child from the ParentLayout
  const { selectedChild } = useOutletContext();
  
  const [isLoading, setIsLoading] = useState(true);
  const [academicRecords, setAcademicRecords] = useState([]);
  
  // Computed Metrics
  const [aggregateScore, setAggregateScore] = useState(0);
  const [totalAssessments, setTotalAssessments] = useState(0);
  
  // Filtering
  const [filterType, setFilterType] = useState('All');

  useEffect(() => {
    if (selectedChild) fetchAcademicData();
  }, [selectedChild]);

  const fetchAcademicData = async () => {
    setIsLoading(true);

    try {
        const { data, error } = await supabase
            .from('academic_records')
            .select('*, teachers(full_name, subject)')
            .eq('student_id', selectedChild.id)
            .order('created_at', { ascending: false });

        if (!error && data) {
            const standardRecords = data.filter(r => r.remarks !== 'Term Evaluation via System');
            setAcademicRecords(standardRecords);
            setTotalAssessments(standardRecords.length);
            
            // Calculate dynamic aggregate percentage
            if (standardRecords.length > 0) {
                let earned = 0;
                let possible = 0;
                standardRecords.forEach(record => {
                    earned += parseFloat(record.score_obtained || 0);
                    possible += parseFloat(record.total_score || 0);
                });
                const percent = possible > 0 ? ((earned / possible) * 100).toFixed(1) : 0;
                setAggregateScore(percent);
            } else {
                setAggregateScore(0);
            }
        }
    } catch (err) {
        console.error("Error fetching academic data:", err);
    }
    
    setIsLoading(false);
  };

  // Extract unique assessment types for the filter buttons dynamically
  const availableTypes = ['All', ...new Set(academicRecords.map(r => r.assessment_type))];

  const filteredRecords = filterType === 'All' 
    ? academicRecords 
    : academicRecords.filter(r => r.assessment_type === filterType);

  const containerVariants = { hidden: { opacity: 0 }, show: { opacity: 1, transition: { staggerChildren: 0.1 } } };
  const itemVariants = { hidden: { opacity: 0, y: 20 }, show: { opacity: 1, y: 0 } };

  if (isLoading) return <div className="p-12 text-center text-neutral-500 animate-pulse">Compiling academic portfolio for {selectedChild?.full_name}...</div>;

  return (
    <motion.div variants={containerVariants} initial="hidden" animate="show" className="max-w-6xl mx-auto space-y-8 pb-12">
      
      {/* 1. ACADEMIC SYNOPSIS HERO */}
      <motion.div variants={itemVariants} className="grid grid-cols-1 md:grid-cols-3 gap-6">
        
        <div className="md:col-span-2 bg-gradient-to-br from-indigo-900/40 to-[#0a0a0a] border border-indigo-500/20 rounded-3xl p-8 relative overflow-hidden flex flex-col justify-center shadow-xl">
            <div className="absolute right-0 bottom-0 opacity-10 pointer-events-none">
                <FiTrendingUp className="w-64 h-64 text-indigo-500 translate-x-12 translate-y-12" />
            </div>
            <div className="relative z-10">
                <div className="flex items-center gap-3 mb-3">
                    <span className="bg-indigo-500/20 text-indigo-400 text-[10px] font-bold uppercase tracking-widest px-3 py-1 rounded-full border border-indigo-500/30">
                        {selectedChild.full_name}'s Profile
                    </span>
                </div>
                <h2 className="text-3xl font-light text-white mb-2">Academic Portfolio</h2>
                <p className="text-sm text-indigo-200/70 max-w-md leading-relaxed">
                    Track graded assessments, module tests, and assignments. Review faculty feedback to guide and support your child's study parameters at home.
                </p>
            </div>
        </div>

        <div className="bg-[#0a0a0a] border border-neutral-800 rounded-3xl p-8 flex flex-col items-center justify-center text-center shadow-xl relative overflow-hidden group">
            <div className="absolute -right-4 -top-4 text-neutral-900 opacity-20 group-hover:scale-110 transition-transform"><FiAward size={100} /></div>
            <p className="text-xs uppercase tracking-widest text-neutral-500 font-semibold mb-3 relative z-10">Aggregate Performance</p>
            <div className="relative w-32 h-32 flex items-center justify-center z-10">
                {/* SVG Circular Progress Bar */}
                <svg className="w-full h-full transform -rotate-90">
                    <circle cx="64" cy="64" r="56" fill="transparent" stroke="#171717" strokeWidth="8" />
                    <circle 
                        cx="64" cy="64" r="56" fill="transparent" 
                        stroke={aggregateScore >= 80 ? '#10b981' : aggregateScore >= 50 ? '#f59e0b' : '#f43f5e'} 
                        strokeWidth="8" 
                        strokeDasharray="351.8" 
                        strokeDashoffset={351.8 - (351.8 * aggregateScore) / 100}
                        strokeLinecap="round"
                        className="transition-all duration-1000 ease-out"
                    />
                </svg>
                <div className="absolute flex flex-col items-center">
                    <span className="text-3xl font-light text-white">{aggregateScore}%</span>
                </div>
            </div>
            <p className="text-[10px] text-neutral-500 mt-4 font-mono relative z-10">{totalAssessments} Graded Units</p>
        </div>
      </motion.div>

      {/* 2. FILTER CONTROLS */}
      <motion.div variants={itemVariants} className="flex gap-2 overflow-x-auto scrollbar-none pb-2 border-b border-neutral-800/60">
        {availableTypes.map(type => (
            <button 
                key={type}
                onClick={() => setFilterType(type)}
                className={`px-5 py-2 rounded-t-lg text-xs font-medium transition-all ${
                    filterType === type 
                        ? 'bg-indigo-600/10 text-indigo-400 border-b-2 border-indigo-500' 
                        : 'text-neutral-500 hover:text-neutral-300 border-b-2 border-transparent hover:border-neutral-700'
                }`}
            >
                {type}
            </button>
        ))}
      </motion.div>

      {/* 3. ASSESSMENTS FEED */}
      <motion.div variants={itemVariants} className="space-y-4">
        {filteredRecords.length === 0 ? (
            <div className="text-center py-16 bg-[#0a0a0a] border border-neutral-800/50 rounded-3xl shadow-xl">
                <FiTarget className="w-12 h-12 text-neutral-700 mx-auto mb-4" />
                <h3 className="text-white font-medium mb-1">No Records Found</h3>
                <p className="text-sm text-neutral-500">No {filterType !== 'All' ? filterType : 'academic'} assessments have been logged for {selectedChild.full_name.split(' ')[0]} yet.</p>
            </div>
        ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                {filteredRecords.map(record => {
                    // Logic to color code the score
                    const percent = (parseFloat(record.score_obtained) / parseFloat(record.total_score)) * 100;
                    let scoreColor = 'text-emerald-400 bg-emerald-500/10 border-emerald-900/50';
                    let barColor = 'bg-emerald-500';
                    let Icon = FiTarget;
                    
                    if (percent < 50) { 
                        scoreColor = 'text-rose-400 bg-rose-500/10 border-rose-900/50'; 
                        barColor = 'bg-rose-500'; 
                        Icon = FiAlertCircle;
                    } else if (percent < 75) { 
                        scoreColor = 'text-amber-400 bg-amber-500/10 border-amber-900/50'; 
                        barColor = 'bg-amber-500'; 
                    }

                    return (
                        <div key={record.id} className="bg-[#0a0a0a] border border-neutral-800 rounded-3xl p-6 hover:border-neutral-700 transition-colors group relative overflow-hidden shadow-lg">
                            
                            {/* Score Display Overlay */}
                            <div className={`absolute top-6 right-6 px-3 py-1.5 rounded-lg border font-mono font-medium text-sm flex items-end gap-1 shadow-inner ${scoreColor}`}>
                                {record.score_obtained} <span className="text-[10px] opacity-60 mb-0.5">/ {record.total_score}</span>
                            </div>

                            <div className="pr-24">
                                <span className="text-[9px] uppercase tracking-wider font-semibold text-indigo-400 mb-2 block">
                                    {record.assessment_type}
                                </span>
                                <h3 className="text-base font-medium text-white mb-1 leading-snug">{record.title}</h3>
                                <div className="text-xs text-neutral-500 flex items-center gap-2 mb-5">
                                    <FiBookOpen className="text-neutral-400" /> {record.teachers?.subject || 'General Curriculum'}
                                    <span>•</span>
                                    <span>{new Date(record.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}</span>
                                </div>
                            </div>

                            {/* Progress Bar */}
                            <div className="w-full h-1.5 bg-neutral-900 rounded-full overflow-hidden mb-5 shadow-inner">
                                <motion.div 
                                    initial={{ width: 0 }} 
                                    animate={{ width: `${percent}%` }} 
                                    transition={{ duration: 1, delay: 0.2, ease: "easeOut" }}
                                    className={`h-full ${barColor}`} 
                                />
                            </div>

                            <div className="bg-[#050505] rounded-xl p-4 border border-neutral-800/60 flex items-start gap-3">
                                <div className="w-8 h-8 rounded-full bg-neutral-900 flex shrink-0 items-center justify-center text-xs text-neutral-400 font-medium border border-neutral-800">
                                    {record.teachers?.full_name?.charAt(0) || 'F'}
                                </div>
                                <div>
                                    <p className="text-[10px] text-neutral-500 uppercase tracking-wider mb-1 flex items-center gap-1">
                                        Faculty Remarks
                                    </p>
                                    <p className="text-xs text-neutral-300 italic leading-relaxed">
                                        {record.remarks ? `"${record.remarks}"` : "No specific remarks provided for this assessment."}
                                    </p>
                                </div>
                            </div>

                        </div>
                    );
                })}
            </div>
        )}
      </motion.div>

    </motion.div>
  );
};

export default ParentAcademics;