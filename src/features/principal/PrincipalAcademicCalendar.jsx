import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../context/AuthContext';
import { FiCalendar, FiPlus, FiEdit2, FiTrash2, FiFlag, FiClock, FiX } from 'react-icons/fi';

const PrincipalAcademicCalendar = () => {
  const { currentUser } = useAuth();
  
  const [isLoading, setIsLoading] = useState(true);
  const [events, setEvents] = useState([]);
  
  // Month Selection State
  const [currentMonthDate, setCurrentMonthDate] = useState(new Date());

  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [editingEventId, setEditingEventId] = useState(null);
  
  const [form, setForm] = useState({
    event_date: '',
    title: '',
    event_type: 'Event'
  });

  useEffect(() => {
    if (currentUser) fetchEvents();
  }, [currentUser, currentMonthDate]);

  const fetchEvents = async () => {
    setIsLoading(true);
    
    // EXACT FIX: Calculate the 1st and last day of the currently viewed month
    const year = currentMonthDate.getFullYear();
    const month = currentMonthDate.getMonth();
    
    // First day of the month (e.g., 2026-06-01)
    const startOfMonth = new Date(year, month, 1).toISOString().split('T')[0];
    // Last day of the month (e.g., 2026-06-30) - day 0 of next month gives the last day of current month
    const endOfMonth = new Date(year, month + 1, 0).toISOString().split('T')[0];

    const { data, error } = await supabase
      .from('academic_calendar')
      .select('*')
      .eq('school_id', currentUser.school_id)
      .gte('event_date', startOfMonth) // Greater than or equal to 1st
      .lte('event_date', endOfMonth)   // Less than or equal to 30th/31st
      .order('event_date', { ascending: true });

    if (error) {
      console.error("DB Fetch Error:", error.message);
    } else if (data) {
      setEvents(data);
    }
    
    setIsLoading(false);
  };

  const handleOpenModal = (event = null) => {
    if (event) {
      setEditingEventId(event.id);
      setForm({
        event_date: event.event_date,
        title: event.title,
        event_type: event.event_type
      });
    } else {
      setEditingEventId(null);
      // Default to today if adding new
      setForm({
        event_date: new Date().toISOString().split('T')[0],
        title: '',
        event_type: 'Event'
      });
    }
    setIsModalOpen(true);
  };

  const handleCloseModal = () => {
    setIsModalOpen(false);
    setForm({ event_date: '', title: '', event_type: 'Event' });
    setEditingEventId(null);
  };

  const handleDeclareHoliday = () => {
    setEditingEventId(null);
    setForm({
      event_date: new Date().toISOString().split('T')[0],
      title: '',
      event_type: 'Holiday'
    });
    setIsModalOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.title.trim() || !form.event_date) return;
    
    setIsSubmitting(true);

    const payload = {
      school_id: currentUser.school_id,
      event_date: form.event_date,
      title: form.title,
      event_type: form.event_type
    };

    let error;

    if (editingEventId) {
      // Update existing
      const { error: updateError } = await supabase
        .from('academic_calendar')
        .update(payload)
        .eq('id', editingEventId);
      error = updateError;
    } else {
      // Insert new
      const { error: insertError } = await supabase
        .from('academic_calendar')
        .insert([payload]);
      error = insertError;
    }

    if (error) {
      alert("Error saving event: " + error.message);
    } else {
      await fetchEvents(); // Refresh list to instantly show the new event
      handleCloseModal();
    }
    
    setIsSubmitting(false);
  };

  const handleDelete = async (id) => {
    if (!window.confirm("Are you sure you want to delete this event from the academic calendar?")) return;
    
    const { error } = await supabase
      .from('academic_calendar')
      .delete()
      .eq('id', id);

    if (!error) {
      setEvents(events.filter(e => e.id !== id));
    }
  };

  const changeMonth = (offset) => {
    const newDate = new Date(currentMonthDate);
    newDate.setMonth(newDate.getMonth() + offset);
    setCurrentMonthDate(newDate);
  };

  const monthYearString = currentMonthDate.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });

  const containerVariants = { hidden: { opacity: 0 }, show: { opacity: 1, transition: { staggerChildren: 0.1 } } };
  const itemVariants = { hidden: { opacity: 0, y: 20 }, show: { opacity: 1, y: 0 } };

  return (
    <div className="max-w-7xl mx-auto space-y-6 pb-12 relative">
      
      {/* HEADER ACTION BAR */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-end mb-8 gap-4">
        <div>
          <h2 className="text-2xl font-light text-white mb-1">Academic Calendar Engine</h2>
          <p className="text-sm text-neutral-500">Manage school-wide events, holidays, and special reading days.</p>
        </div>
        <div className="flex items-center gap-3">
          <button 
            onClick={() => handleDeclareHoliday()} 
            className="flex items-center gap-2 bg-rose-600/20 hover:bg-rose-600/30 text-rose-400 px-5 py-2.5 rounded-xl font-medium transition-all shadow-lg border border-rose-600/30"
          >
            <FiFlag className="w-4 h-4" /> Declare Holiday
          </button>
          <button 
            onClick={() => handleOpenModal()} 
            className="flex items-center gap-2 bg-indigo-600 hover:bg-indigo-500 text-white px-5 py-2.5 rounded-xl font-medium transition-all shadow-lg shadow-indigo-900/20 border border-indigo-500/50"
          >
            <FiPlus className="w-4 h-4" /> Add Event
          </button>
        </div>
      </div>

      {/* MONTH NAVIGATION */}
      <div className="flex items-center justify-between bg-[#0a0a0a] border border-neutral-800 rounded-2xl p-4 shadow-lg mb-6">
        <button onClick={() => changeMonth(-1)} className="p-2 bg-neutral-900 hover:bg-neutral-800 border border-neutral-800 rounded-lg text-neutral-400 transition-colors">
          &larr; Previous
        </button>
        <h3 className="text-lg font-medium text-white tracking-wide">{monthYearString}</h3>
        <button onClick={() => changeMonth(1)} className="p-2 bg-neutral-900 hover:bg-neutral-800 border border-neutral-800 rounded-lg text-neutral-400 transition-colors">
          Next &rarr;
        </button>
      </div>

      {/* EVENTS FEED */}
      {isLoading ? (
        <div className="p-12 text-center text-neutral-500 animate-pulse">Syncing chronological parameters...</div>
      ) : events.length === 0 ? (
        <div className="bg-[#0a0a0a] border border-dashed border-neutral-800 rounded-2xl p-16 text-center flex flex-col items-center">
            <FiCalendar className="w-12 h-12 text-neutral-700 mb-4" />
            <h3 className="text-lg font-medium text-white mb-1">No Events Scheduled</h3>
            <p className="text-sm text-neutral-500">The calendar is empty for {monthYearString}. Click "Initialize Event" to add one.</p>
        </div>
      ) : (
        <motion.div variants={containerVariants} initial="hidden" animate="show" className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {events.map((event) => {
                const eventDate = new Date(event.event_date);
                const isHoliday = event.event_type === 'Holiday';
                const isExam = event.event_type === 'Exam';
                
                // Color coding logic based on type
                let typeColor = 'text-blue-400 bg-blue-500/10 border-blue-900/50';
                let iconColor = 'text-blue-500';
                if (isHoliday) {
                    typeColor = 'text-rose-400 bg-rose-500/10 border-rose-900/50';
                    iconColor = 'text-rose-500';
                } else if (isExam) {
                    typeColor = 'text-amber-400 bg-amber-500/10 border-amber-900/50';
                    iconColor = 'text-amber-500';
                } else if (event.event_type === 'Special Day') {
                    typeColor = 'text-emerald-400 bg-emerald-500/10 border-emerald-900/50';
                    iconColor = 'text-emerald-500';
                }

                return (
                    <motion.div key={event.id} variants={itemVariants} className="bg-[#0a0a0a] border border-neutral-800/80 hover:border-neutral-700 rounded-2xl p-5 transition-all group flex flex-col h-full shadow-lg">
                        <div className="flex justify-between items-start mb-4">
                            <span className={`text-[9px] uppercase tracking-widest font-semibold px-2.5 py-1 rounded border ${typeColor}`}>
                                {event.event_type}
                            </span>
                            <div className="flex gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                                <button onClick={() => handleOpenModal(event)} className="p-1.5 bg-neutral-900 border border-neutral-800 rounded text-blue-400 hover:bg-neutral-800 transition-colors"><FiEdit2 className="w-3.5 h-3.5" /></button>
                                <button onClick={() => handleDelete(event.id)} className="p-1.5 bg-neutral-900 border border-neutral-800 rounded text-rose-400 hover:bg-rose-950/50 transition-colors"><FiTrash2 className="w-3.5 h-3.5" /></button>
                            </div>
                        </div>

                        <div className="flex items-center gap-4 mb-4 flex-1">
                            <div className="w-14 h-14 shrink-0 rounded-xl bg-[#050505] border border-neutral-800 flex flex-col items-center justify-center text-center shadow-inner">
                                <span className={`text-[10px] uppercase font-bold ${iconColor}`}>{eventDate.toLocaleDateString('en-US', { month: 'short' })}</span>
                                <span className="text-xl font-light text-white leading-none mt-0.5">{eventDate.getDate()}</span>
                            </div>
                            <div>
                                <h3 className="text-base font-medium text-white leading-tight mb-1">{event.title}</h3>
                                <p className="text-[10px] text-neutral-500 font-mono flex items-center gap-1.5">
                                    <FiClock /> Active All Day
                                </p>
                            </div>
                        </div>
                    </motion.div>
                );
            })}
        </motion.div>
      )}

      {/* --- ADD/EDIT EVENT MODAL --- */}
      <AnimatePresence>
        {isModalOpen && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
            <motion.div initial={{ y: 20, scale: 0.95 }} animate={{ y: 0, scale: 1 }} exit={{ y: 20, scale: 0.95 }} className="bg-[#0a0a0a] border border-neutral-800 rounded-2xl w-full max-w-md shadow-2xl overflow-hidden">
              
              <div className="px-6 py-4 border-b border-neutral-800 flex justify-between items-center bg-neutral-900/30">
                <h2 className="text-lg font-medium text-white flex items-center gap-2">
                    <FiFlag className="text-emerald-500" />
                    {editingEventId ? 'Modify Calendar Event' : 'Deploy New Event'}
                </h2>
                <button onClick={handleCloseModal} className="text-neutral-500 hover:text-white bg-neutral-800/50 p-2 rounded-full"><FiX /></button>
              </div>

              <form onSubmit={handleSubmit} className="p-6 space-y-5">
                <div className="space-y-1">
                    <label className="text-[10px] font-medium text-neutral-400 uppercase tracking-wider">Event Title</label>
                    <input 
                        required 
                        type="text" 
                        value={form.title} 
                        onChange={e => setForm({...form, title: e.target.value})} 
                        placeholder="e.g., Reading Day, National Holiday..."
                        className="w-full bg-neutral-900/50 border border-neutral-800 rounded-lg px-4 py-2.5 text-sm text-white focus:outline-none focus:border-emerald-500 transition-colors" 
                    />
                </div>

                <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-1">
                        <label className="text-[10px] font-medium text-neutral-400 uppercase tracking-wider">Date</label>
                        <input 
                            required 
                            type="date" 
                            value={form.event_date} 
                            onChange={e => setForm({...form, event_date: e.target.value})} 
                            className="w-full bg-neutral-900/50 border border-neutral-800 rounded-lg px-4 py-2.5 text-sm text-white focus:outline-none focus:border-emerald-500 [color-scheme:dark]" 
                        />
                    </div>
                    <div className="space-y-1">
                        <label className="text-[10px] font-medium text-neutral-400 uppercase tracking-wider">Event Type</label>
                        <select 
                            value={form.event_type} 
                            onChange={e => setForm({...form, event_type: e.target.value})} 
                            className="w-full bg-neutral-900/50 border border-neutral-800 rounded-lg px-4 py-2.5 text-sm text-white focus:outline-none focus:border-emerald-500"
                        >
                            <option value="Event">General Event</option>
                            <option value="Holiday">Holiday</option>
                            <option value="Special Day">Special Day</option>
                            <option value="Exam">Exam / Assessment</option>
                        </select>
                    </div>
                </div>

                <div className="pt-4 border-t border-neutral-800 flex justify-end gap-3 mt-6">
                  <button type="button" onClick={handleCloseModal} className="px-5 py-2 text-sm text-neutral-400 hover:text-white transition-colors">Cancel</button>
                  <button type="submit" disabled={isSubmitting} className="bg-emerald-600 hover:bg-emerald-500 text-black px-6 py-2 rounded-md text-sm font-medium transition-colors shadow-[0_0_15px_rgba(16,185,129,0.3)] disabled:opacity-50">
                    {isSubmitting ? 'Syncing...' : 'Commit to Calendar'}
                  </button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default PrincipalAcademicCalendar;