import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { useOutletContext } from 'react-router-dom';
import { supabase } from '../../lib/supabase';
import { FiActivity, FiAward, FiAlertCircle, FiInfo } from 'react-icons/fi';

const ParentBehavior = () => {
  const { selectedChild } = useOutletContext();
  const [isLoading, setIsLoading] = useState(true);
  const [remarks, setRemarks] = useState([]);
  const [filterSentiment, setFilterSentiment] = useState('All');

  useEffect(() => {
    if (selectedChild) fetchRemarks();
  }, [selectedChild]);

  const fetchRemarks = async () => {
    setIsLoading(true);
    const { data, error } = await supabase
      .from('student_remarks')
      .select('*, teachers(full_name, subject)')
      .eq('student_id', selectedChild.id)
      .order('created_at', { ascending: false });

    if (!error && data) setRemarks(data);
    setIsLoading(false);
  };

  const filteredRemarks = filterSentiment === 'All' ? remarks : remarks.filter(r => r.sentiment === filterSentiment);
  const positiveCount = remarks.filter(r => r.sentiment === 'Positive').length;
  const negativeCount = remarks.filter(r => r.sentiment === 'Negative').length;

  const containerVariants = { hidden: { opacity: 0 }, show: { opacity: 1, transition: { staggerChildren: 0.1 } } };
  const itemVariants = { hidden: { opacity: 0, y: 20 }, show: { opacity: 1, y: 0 } };

  if (isLoading) return <div className="p-12 text-center text-neutral-500 animate-pulse">Synchronizing behavioral logs...</div>;

  return (
    <motion.div variants={containerVariants} initial="hidden" animate="show" className="max-w-4xl mx-auto space-y-8 pb-12">
      
      {/* 1. HERO HEADER */}
      <motion.div variants={itemVariants} className="bg-[#0a0a0a] border border-neutral-800 rounded-3xl p-8 shadow-xl flex flex-col md:flex-row md:items-center justify-between gap-6 relative overflow-hidden">
        <div className="absolute right-0 top-0 w-64 h-64 bg-amber-500/5 rounded-full blur-3xl pointer-events-none"></div>
        <div className="relative z-10">
          <div className="flex items-center gap-3 mb-3">
              <span className="bg-amber-500/10 text-amber-500 border border-amber-500/20 text-[10px] font-bold uppercase tracking-widest px-3 py-1 rounded-full">
                  {selectedChild.full_name}'s Profile
              </span>
          </div>
          <h2 className="text-2xl font-light text-white mb-2 flex items-center gap-3"><FiActivity className="text-amber-500" /> Behavioral Timeline</h2>
          <p className="text-sm text-neutral-400 max-w-md">A transparent log of observations recorded by faculty. Review these to guide your child's growth.</p>
        </div>

        <div className="flex gap-4 relative z-10">
            <div className="bg-[#050505] border border-neutral-800 rounded-xl p-4 text-center min-w-[100px] shadow-inner">
                <div className="text-2xl font-light text-emerald-400">{positiveCount}</div>
                <div className="text-[9px] uppercase tracking-widest text-neutral-500 mt-1">Positive</div>
            </div>
            <div className="bg-[#050505] border border-neutral-800 rounded-xl p-4 text-center min-w-[100px] shadow-inner">
                <div className="text-2xl font-light text-rose-400">{negativeCount}</div>
                <div className="text-[9px] uppercase tracking-widest text-neutral-500 mt-1">Flags</div>
            </div>
        </div>
      </motion.div>

      {/* 2. FILTER CONTROLS */}
      <motion.div variants={itemVariants} className="flex gap-2">
        {['All', 'Positive', 'Neutral', 'Negative'].map(type => (
            <button key={type} onClick={() => setFilterSentiment(type)} className={`px-5 py-2 rounded-lg text-xs font-medium transition-all ${filterSentiment === type ? 'bg-neutral-800 text-white shadow-md' : 'bg-transparent text-neutral-500 hover:text-white border border-neutral-800'}`}>
                {type}
            </button>
        ))}
      </motion.div>

      {/* 3. TIMELINE FEED */}
      <motion.div variants={itemVariants} className="bg-[#050505] border border-neutral-800/60 rounded-3xl p-6 md:p-10 shadow-2xl">
        {filteredRemarks.length === 0 ? (
            <div className="text-center py-16">
                <FiInfo className="w-12 h-12 text-neutral-700 mx-auto mb-4" />
                <h3 className="text-white font-medium mb-1">Timeline Clear</h3>
                <p className="text-sm text-neutral-500">No behavioral observations match this view.</p>
            </div>
        ) : (
            <div className="space-y-8 relative before:absolute before:inset-0 before:ml-4 md:before:ml-6 before:w-0.5 before:bg-neutral-800/80">
                {filteredRemarks.map((remark) => {
                    let iconBg = 'bg-blue-500 border-blue-900 text-blue-400';
                    let Icon = FiInfo;
                    if (remark.sentiment === 'Positive') { iconBg = 'bg-emerald-500 border-emerald-900 text-emerald-400'; Icon = FiAward; } 
                    else if (remark.sentiment === 'Negative') { iconBg = 'bg-rose-500 border-rose-900 text-rose-400'; Icon = FiAlertCircle; }

                    return (
                        <div key={remark.id} className="relative flex items-start gap-6">
                            <div className={`mt-1.5 w-8 h-8 rounded-full flex shrink-0 items-center justify-center z-10 border-4 border-[#050505] shadow-lg ${iconBg} bg-opacity-20`}>
                                <div className={`w-3 h-3 rounded-full ${iconBg.split(' ')[0]}`}></div>
                            </div>
                            <div className="flex-1 bg-[#0a0a0a] border border-neutral-800 rounded-2xl p-5 hover:border-neutral-700 transition-colors group shadow-lg">
                                <div className="flex flex-col sm:flex-row sm:justify-between sm:items-start gap-2 mb-3">
                                    <div><span className="text-[10px] uppercase tracking-widest font-bold text-neutral-400 bg-neutral-900 px-2.5 py-1 rounded-md border border-neutral-800">{remark.category}</span></div>
                                    <span className="text-[10px] text-neutral-500 font-mono">{new Date(remark.created_at).toLocaleDateString('en-US', { weekday: 'short', year: 'numeric', month: 'short', day: 'numeric' })}</span>
                                </div>
                                <p className="text-sm text-neutral-200 leading-relaxed mb-4">"{remark.remark_text}"</p>
                                <div className="bg-neutral-900/50 p-3 rounded-xl border border-neutral-800/50 flex items-center gap-3">
                                    <div className="w-8 h-8 rounded-full bg-neutral-800 flex items-center justify-center text-[10px] font-bold text-neutral-400 border border-neutral-700">{remark.teachers?.full_name?.charAt(0) || 'F'}</div>
                                    <div>
                                        <p className="text-xs font-medium text-white">{remark.teachers?.full_name || 'Faculty Member'}</p>
                                        <p className="text-[10px] text-neutral-500 uppercase tracking-wider">{remark.teachers?.subject || 'Educator'}</p>
                                    </div>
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
export default ParentBehavior;