import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../context/AuthContext';
import { FiX, FiSend, FiMessageSquare } from 'react-icons/fi';

const SendNotificationModal = ({ 
    isOpen, 
    onClose, 
    targetClassId = null, 
    targetUserId = null, 
    contextName = "Global Broadcast" 
}) => {
    const { currentUser } = useAuth();
    const [isSubmitting, setIsSubmitting] = useState(false);
    
    const [formData, setFormData] = useState({
        message_type: 'Info',
        message: '',
        roles: {
            Students: false,
            Parents: false,
            Teachers: false
        }
    });

    useEffect(() => {
        if (isOpen) {
            // Reset form when modal opens
            setFormData({
                message_type: 'Info',
                message: '',
                roles: {
                    Students: true,
                    Parents: true,
                    Teachers: false
                }
            });
        }
    }, [isOpen]);

    const handleRoleChange = (role) => {
        setFormData(prev => ({
            ...prev,
            roles: {
                ...prev.roles,
                [role]: !prev.roles[role]
            }
        }));
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        
        const selectedRoles = Object.keys(formData.roles).filter(role => formData.roles[role]);
        if (selectedRoles.length === 0) {
            alert("Please select at least one target audience.");
            return;
        }
        if (!formData.message.trim()) {
            alert("Message cannot be empty.");
            return;
        }

        setIsSubmitting(true);

        const { error } = await supabase
            .from('system_notifications')
            .insert([{
                school_id: currentUser.school_id,
                sender_id: currentUser.id,
                sender_role: currentUser.role,
                sender_name: currentUser.full_name || currentUser.username || "System Administrator",
                target_roles: selectedRoles,
                target_class_id: targetClassId,
                target_user_id: targetUserId,
                message_type: formData.message_type,
                message: formData.message
            }]);

        setIsSubmitting(false);

        if (error) {
            alert(`Failed to send notification: ${error.message}`);
        } else {
            onClose();
        }
    };

    return (
        <AnimatePresence>
            {isOpen && (
                <motion.div 
                    initial={{ opacity: 0 }} 
                    animate={{ opacity: 1 }} 
                    exit={{ opacity: 0 }} 
                    className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm"
                >
                    <motion.div 
                        initial={{ y: 20, scale: 0.95 }} 
                        animate={{ y: 0, scale: 1 }} 
                        exit={{ y: 20, scale: 0.95 }} 
                        className="bg-[#0a0a0a] border border-neutral-800 rounded-2xl w-full max-w-lg shadow-2xl overflow-hidden"
                    >
                        <div className="px-6 py-4 border-b border-neutral-800 flex justify-between items-center bg-indigo-950/20">
                            <div>
                                <h2 className="text-lg font-medium text-indigo-400 flex items-center gap-2">
                                    <FiMessageSquare className="w-5 h-5" />
                                    Send Notification
                                </h2>
                                <p className="text-xs text-neutral-400 mt-1 uppercase tracking-widest">
                                    Target: <span className="text-white font-semibold">{contextName}</span>
                                </p>
                            </div>
                            <button onClick={onClose} className="text-neutral-500 hover:text-white transition-colors">
                                <FiX className="w-5 h-5" />
                            </button>
                        </div>
                        
                        <form onSubmit={handleSubmit} className="p-6 space-y-5">
                            <div className="space-y-2">
                                <label className="text-[10px] font-bold text-neutral-500 uppercase tracking-widest">Select Audience</label>
                                <div className="flex flex-wrap gap-4 bg-neutral-900/40 p-3 rounded-xl border border-neutral-800/60">
                                    {['Students', 'Parents', 'Teachers'].map(role => {
                                        if (role === 'Teachers' && currentUser.role?.toLowerCase() === 'teacher') return null;
                                        return (
                                            <label key={role} className="flex items-center gap-2 cursor-pointer group">
                                                <div className={`w-4 h-4 rounded border flex items-center justify-center transition-colors ${formData.roles[role] ? 'bg-indigo-600 border-indigo-500' : 'bg-neutral-800 border-neutral-700 group-hover:border-neutral-500'}`}>
                                                    {formData.roles[role] && <svg className="w-3 h-3 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M5 13l4 4L19 7"></path></svg>}
                                                </div>
                                                <span className={`text-sm ${formData.roles[role] ? 'text-white font-medium' : 'text-neutral-400 group-hover:text-neutral-300'}`}>{role}</span>
                                                <input type="checkbox" className="hidden" checked={formData.roles[role]} onChange={() => handleRoleChange(role)} />
                                            </label>
                                        );
                                    })}
                                </div>
                            </div>

                            <div className="space-y-2">
                                <label className="text-[10px] font-bold text-neutral-500 uppercase tracking-widest">Protocol / Type</label>
                                <select 
                                    value={formData.message_type} 
                                    onChange={e => setFormData(prev => ({ ...prev, message_type: e.target.value }))}
                                    className="w-full bg-[#050505] border border-neutral-800 rounded-xl px-4 py-3 text-sm text-white focus:outline-none focus:border-indigo-500 transition-colors appearance-none"
                                >
                                    <option value="Info">General Info</option>
                                    <option value="Appreciation">Appreciation</option>
                                    <option value="Warning">Warning</option>
                                    <option value="Alert">Critical Alert</option>
                                </select>
                            </div>

                            <div className="space-y-2">
                                <label className="text-[10px] font-bold text-neutral-500 uppercase tracking-widest">Message Payload</label>
                                <textarea 
                                    required 
                                    value={formData.message} 
                                    onChange={e => setFormData(prev => ({ ...prev, message: e.target.value }))}
                                    placeholder="Enter your message here..." 
                                    rows="5" 
                                    className="w-full bg-[#050505] border border-neutral-800 rounded-xl px-4 py-3 text-sm text-white focus:outline-none focus:border-indigo-500 transition-colors resize-none placeholder:text-neutral-700" 
                                />
                            </div>

                            <div className="pt-2 flex justify-end gap-3">
                                <button type="button" onClick={onClose} className="px-5 py-2 text-sm text-neutral-400 hover:text-white transition-colors">
                                    Cancel
                                </button>
                                <button 
                                    type="submit" 
                                    disabled={isSubmitting || !formData.message.trim()} 
                                    className="bg-indigo-600 hover:bg-indigo-500 text-white px-6 py-2.5 rounded-xl text-sm font-medium transition-all shadow-[0_0_15px_rgba(79,70,229,0.3)] disabled:opacity-50 flex items-center justify-center gap-2"
                                >
                                    {isSubmitting ? 'Sending...' : <><FiSend className="w-4 h-4" /> Transmit</>}
                                </button>
                            </div>
                        </form>
                    </motion.div>
                </motion.div>
            )}
        </AnimatePresence>
    );
};

export default SendNotificationModal;
