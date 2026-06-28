import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../context/AuthContext';
import {
  FiSend, FiMessageSquare, FiAlertTriangle, FiInfo, FiCheckCircle, FiClock,
  FiEdit2, FiTrash2, FiX
} from 'react-icons/fi';

const NotificationsTab = () => {
  const { currentUser } = useAuth();
  const [notifications, setNotifications] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [editingId, setEditingId] = useState(null);

  const [formData, setFormData] = useState({
    target_audience: 'All',
    message_type: 'Info',
    message: ''
  });

  useEffect(() => {
    if (currentUser?.school_id) {
      fetchNotifications();
    }
  }, [currentUser]);

  const fetchNotifications = async () => {
    setIsLoading(true);
    const { data, error } = await supabase
      .from('system_notifications')
      .select('*')
      .eq('school_id', currentUser.school_id)
      .eq('sender_id', currentUser.id)
      .order('created_at', { ascending: false });

    if (error) {
      console.error('Error fetching notifications:', error);
    } else {
      setNotifications(data || []);
    }
    setIsLoading(false);
  };

  const handleInputChange = (e) => {
    setFormData(prev => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.message.trim()) return;

    setIsSubmitting(true);
    let error;

    if (editingId) {
      const response = await supabase
        .from('system_notifications')
        .update({
          target_roles: [formData.target_audience], // JSON array
          message_type: formData.message_type,
          message: formData.message
        })
        .eq('id', editingId);
      error = response.error;
    } else {
      const response = await supabase
        .from('system_notifications')
        .insert([{
          school_id: currentUser.school_id,
          sender_id: currentUser.id,
          sender_role: currentUser.role,
          sender_name: currentUser.username,
          target_roles: [formData.target_audience], // JSON array
          message_type: formData.message_type,
          message: formData.message
        }]);
      error = response.error;
    }

    if (error) {
      alert(`Failed to ${editingId ? 'update' : 'broadcast'}: ${error.message}`);
    } else {
      cancelEdit();
      fetchNotifications();
    }
    setIsSubmitting(false);
  };

  const handleEdit = (notification) => {
    setEditingId(notification.id);
    setFormData({
      target_audience: (notification.target_roles && notification.target_roles.length > 0) ? notification.target_roles[0] : 'All',
      message_type: notification.message_type,
      message: notification.message
    });
    // scroll to top smoothly
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const cancelEdit = () => {
    setEditingId(null);
    setFormData({ target_audience: 'All', message_type: 'Info', message: '' });
  };

  const handleDelete = async (id) => {
    if (!window.confirm("Are you sure you want to delete this broadcast?")) return;
    const { error } = await supabase.from('system_notifications').delete().eq('id', id);
    if (error) {
      alert(`Failed to delete: ${error.message}`);
    } else {
      fetchNotifications();
    }
  };

  const containerVariants = { hidden: { opacity: 0 }, show: { opacity: 1, transition: { staggerChildren: 0.1 } } };
  const itemVariants = { hidden: { opacity: 0, y: 15 }, show: { opacity: 1, y: 0 } };

  const getIconForType = (type) => {
    switch (type) {
      case 'Alert': return <FiAlertTriangle className="text-rose-400" />;
      case 'Warning': return <FiAlertTriangle className="text-amber-400" />;
      case 'Appreciation': return <FiCheckCircle className="text-emerald-400" />;
      default: return <FiInfo className="text-blue-400" />;
    }
  };

  const getBgClassForType = (type) => {
    switch (type) {
      case 'Alert': return 'bg-rose-500/10 border-rose-900/50';
      case 'Warning': return 'bg-amber-500/10 border-amber-900/50';
      case 'Appreciation': return 'bg-emerald-500/10 border-emerald-900/50';
      default: return 'bg-blue-500/10 border-blue-900/50';
    }
  };

  if (isLoading) return <div className="p-12 text-center text-neutral-500 font-mono animate-pulse">Establishing broadcast telemetry...</div>;

  return (
    <motion.div variants={containerVariants} initial="hidden" animate="show" className="max-w-5xl mx-auto space-y-8 pb-12 font-sans relative">

      {/* 1. Header */}
      <motion.div variants={itemVariants} className="flex flex-col gap-2">
        <h2 className="text-2xl font-light text-white tracking-tight flex items-center gap-3">
          <FiMessageSquare className="text-indigo-400" />
          Global Broadcast Station
        </h2>
        <p className="text-sm text-neutral-500 max-w-2xl">
          Transmit system-wide alerts, operational warnings, and commendations directly to specific ecosystem categories (Teachers, Students, Parents).
        </p>
      </motion.div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">

        {/* 2. Broadcast Form */}
        <motion.div variants={itemVariants} className="lg:col-span-1">
          <div className="bg-neutral-900/40 border border-neutral-800/60 rounded-3xl p-6 backdrop-blur-xl shadow-xl sticky top-24">
            <div className="flex justify-between items-center mb-6">
              <h3 className="text-sm font-medium text-white flex items-center gap-2">
                <span className={`w-2 h-2 rounded-full animate-pulse ${editingId ? 'bg-amber-500' : 'bg-indigo-500'}`}></span>
                {editingId ? 'Edit Transmission' : 'New Transmission'}
              </h3>
              {editingId && (
                <button onClick={cancelEdit} className="text-xs text-neutral-400 hover:text-white flex items-center gap-1 transition-colors">
                  <FiX /> Cancel
                </button>
              )}
            </div>

            <form onSubmit={handleSubmit} className="space-y-5">
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-neutral-500 uppercase tracking-widest">Target Audience</label>
                <select
                  name="target_audience"
                  value={formData.target_audience}
                  onChange={handleInputChange}
                  className="w-full bg-[#050505] border border-neutral-800 rounded-xl px-4 py-3 text-sm text-white focus:outline-none focus:border-indigo-500 transition-colors"
                >
                  <option value="All">All Categories</option>
                  <option value="Teachers">Faculty / Teachers</option>
                  <option value="Students">Students</option>
                  <option value="Parents">Parents</option>
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-bold text-neutral-500 uppercase tracking-widest">Protocol / Type</label>
                <select
                  name="message_type"
                  value={formData.message_type}
                  onChange={handleInputChange}
                  className="w-full bg-[#050505] border border-neutral-800 rounded-xl px-4 py-3 text-sm text-white focus:outline-none focus:border-indigo-500 transition-colors"
                >
                  <option value="Info">General Info</option>
                  <option value="Appreciation">Appreciation</option>
                  <option value="Warning">Warning</option>
                  <option value="Alert">Critical Alert</option>
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-bold text-neutral-500 uppercase tracking-widest">Transmission Payload</label>
                <textarea
                  required
                  name="message"
                  value={formData.message}
                  onChange={handleInputChange}
                  placeholder="Enter broadcast message..."
                  rows="5"
                  className="w-full bg-[#050505] border border-neutral-800 rounded-xl px-4 py-3 text-sm text-white focus:outline-none focus:border-indigo-500 transition-colors resize-none placeholder:text-neutral-700"
                />
              </div>

              <button
                type="submit"
                disabled={isSubmitting || !formData.message.trim()}
                className={`w-full text-white py-3 rounded-xl text-sm font-medium transition-all shadow-[0_0_15px_rgba(79,70,229,0.3)] disabled:opacity-50 flex items-center justify-center gap-2 ${editingId ? 'bg-amber-600 hover:bg-amber-500 shadow-[0_0_15px_rgba(217,119,6,0.3)]' : 'bg-indigo-600 hover:bg-indigo-500'
                  }`}
              >
                {isSubmitting ? (editingId ? 'Updating...' : 'Transmitting...') : (editingId ? <><FiEdit2 /> Update Broadcast</> : <><FiSend /> Initiate Broadcast</>)}
              </button>
            </form>
          </div>
        </motion.div>

        {/* 3. Broadcast History */}
        <motion.div variants={itemVariants} className="lg:col-span-2 space-y-4">
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-sm font-medium text-white">Transmission Log</h3>
            <span className="text-[10px] text-neutral-500 font-mono uppercase tracking-widest">{notifications.length} Records</span>
          </div>

          {notifications.length === 0 ? (
            <div className="bg-[#0a0a0a] border border-dashed border-neutral-800 rounded-3xl p-12 text-center flex flex-col items-center justify-center min-h-[300px]">
              <FiMessageSquare className="text-neutral-700 w-10 h-10 mb-4" />
              <p className="text-neutral-500 text-sm">No historical broadcasts found in the telemetry logs.</p>
            </div>
          ) : (
            <div className="space-y-4">
              {notifications.map((notif) => (
                <motion.div
                  key={notif.id}
                  variants={itemVariants}
                  className={`border rounded-2xl p-5 flex gap-4 transition-colors ${getBgClassForType(notif.message_type)}`}
                >
                  <div className="shrink-0 mt-1 bg-black/40 p-2.5 rounded-full border border-white/5 shadow-inner">
                    {getIconForType(notif.message_type)}
                  </div>
                  <div className="flex-1">
                    <div className="flex flex-wrap items-start justify-between gap-2 mb-2">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-white uppercase tracking-wider">{notif.message_type}</span>
                        <span className="text-[10px] font-mono text-neutral-400 bg-black/40 px-2 py-0.5 rounded border border-white/5 flex items-center gap-1.5">
                          TARGET: {notif.target_audience}
                        </span>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="text-[10px] text-neutral-500 font-mono flex items-center gap-1.5 bg-black/20 px-2.5 py-1 rounded-md border border-white/5">
                          <FiClock /> {new Date(notif.created_at).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                        </span>
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => handleEdit(notif)}
                            className="p-1.5 text-neutral-500 hover:text-amber-400 hover:bg-amber-500/10 rounded-lg transition-colors"
                            title="Edit"
                          >
                            <FiEdit2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => handleDelete(notif.id)}
                            className="p-1.5 text-neutral-500 hover:text-rose-400 hover:bg-rose-500/10 rounded-lg transition-colors"
                            title="Delete"
                          >
                            <FiTrash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                    <p className="text-sm text-neutral-200 leading-relaxed font-light whitespace-pre-wrap">
                      {notif.message}
                    </p>
                  </div>
                </motion.div>
              ))}
            </div>
          )}
        </motion.div>

      </div>
    </motion.div>
  );
};

export default NotificationsTab;