import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../context/AuthContext';
import { FiX, FiBell, FiMessageSquare, FiAlertTriangle, FiCheckCircle, FiInfo, FiClock, FiUser } from 'react-icons/fi';

const NotificationSlider = ({ isOpen, onClose, contextClassId, contextStudentId }) => {
    const { currentUser } = useAuth();
    const [notifications, setNotifications] = useState([]);
    const [isLoading, setIsLoading] = useState(false);

    useEffect(() => {
        if (isOpen && currentUser?.school_id) {
            fetchNotifications();
        }
    }, [isOpen, currentUser]);

    const fetchNotifications = async () => {
        setIsLoading(true);
        // Fetch recent notifications for the school
        const { data, error } = await supabase
            .from('system_notifications')
            .select('*')
            .eq('school_id', currentUser.school_id)
            .order('created_at', { ascending: false })
            .limit(100);

        if (!error && data) {
            // Determine the user's plural role for matching
            const myRole = currentUser.role;
            const myRolePlural = myRole + 's';

            const filtered = data.filter(n => {
                const roles = n.target_roles || [];
                const roleMatches = roles.includes('All') || roles.includes(myRole) || roles.includes(myRolePlural);
                
                // If the notification doesn't target our role, we shouldn't see it (even if it's about our child)
                if (!roleMatches) return false;

                // 1. User Match (Highest priority)
                if (n.target_user_id) {
                    if (n.target_user_id === currentUser.id || n.target_user_id === contextStudentId) {
                        return true; // Explicitly targeted to this user/child
                    }
                    return false; // Targeted to someone else
                }

                // 2. Class Match
                const effectiveClassId = contextClassId || currentUser.class_id;
                if (n.target_class_id) {
                    if (n.target_class_id === effectiveClassId) {
                        return true;
                    }
                    return false; // Targeted to a different class
                }

                // 3. Global Role Match
                return true;
            });

            setNotifications(filtered);
        }
        setIsLoading(false);
    };

    const getIconForType = (type) => {
        switch (type) {
            case 'Alert': return <FiAlertTriangle className="text-rose-400" />;
            case 'Warning': return <FiAlertTriangle className="text-amber-400" />;
            case 'Appreciation': return <FiCheckCircle className="text-emerald-400" />;
            default: return <FiInfo className="text-indigo-400" />;
        }
    };

    const getBgClassForType = (type) => {
        switch (type) {
            case 'Alert': return 'bg-rose-500/10 border-rose-900/50';
            case 'Warning': return 'bg-amber-500/10 border-amber-900/50';
            case 'Appreciation': return 'bg-emerald-500/10 border-emerald-900/50';
            default: return 'bg-indigo-500/10 border-indigo-900/50';
        }
    };

    return (
        <AnimatePresence>
            {isOpen && (
                <>
                    {/* Backdrop */}
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        onClick={onClose}
                        className="fixed inset-0 bg-black/40 backdrop-blur-sm z-[90]"
                    />

                    {/* Slider */}
                    <motion.div
                        initial={{ x: '100%' }}
                        animate={{ x: 0 }}
                        exit={{ x: '100%' }}
                        transition={{ type: 'spring', stiffness: 300, damping: 30 }}
                        className="fixed top-0 right-0 h-full w-full max-w-md bg-[#0a0a0a] border-l border-neutral-800 shadow-2xl z-[100] flex flex-col"
                    >
                        {/* Header */}
                        <div className="px-6 py-5 border-b border-neutral-800 flex items-center justify-between bg-neutral-900/30">
                            <h2 className="text-lg font-medium text-white flex items-center gap-2">
                                <FiBell className="text-indigo-400" />
                                Notifications
                            </h2>
                            <button onClick={onClose} className="p-2 text-neutral-500 hover:text-white hover:bg-neutral-800 rounded-lg transition-colors">
                                <FiX className="w-5 h-5" />
                            </button>
                        </div>

                        {/* Content */}
                        <div className="flex-1 overflow-y-auto p-6 space-y-4">
                            {isLoading ? (
                                <div className="text-center py-10">
                                    <div className="w-8 h-8 border-2 border-indigo-500/30 border-t-indigo-500 rounded-full animate-spin mx-auto mb-4"></div>
                                    <p className="text-sm text-neutral-500">Checking for updates...</p>
                                </div>
                            ) : notifications.length === 0 ? (
                                <div className="text-center py-12 flex flex-col items-center">
                                    <div className="w-16 h-16 bg-neutral-900 rounded-full flex items-center justify-center mb-4 border border-neutral-800">
                                        <FiMessageSquare className="w-6 h-6 text-neutral-600" />
                                    </div>
                                    <p className="text-neutral-400 text-sm">You're all caught up!</p>
                                    <p className="text-neutral-600 text-xs mt-1">No new notifications at this time.</p>
                                </div>
                            ) : (
                                notifications.map((notif) => (
                                    <motion.div
                                        key={notif.id}
                                        initial={{ opacity: 0, y: 10 }}
                                        animate={{ opacity: 1, y: 0 }}
                                        className={`p-4 rounded-xl border flex items-start gap-4 ${getBgClassForType(notif.message_type)}`}
                                    >
                                        <div className="shrink-0 mt-0.5 bg-black/40 p-2.5 rounded-full border border-white/10 shadow-inner">
                                            {getIconForType(notif.message_type)}
                                        </div>
                                        <div className="flex-1 min-w-0">
                                            <div className="flex justify-between items-start mb-1 gap-2">
                                                <span className="text-xs font-bold text-white uppercase tracking-wider">{notif.message_type}</span>
                                                <span className="text-[10px] text-neutral-500 font-mono whitespace-nowrap">
                                                    {new Date(notif.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                                                </span>
                                            </div>
                                            
                                            <p className="text-sm text-neutral-200 leading-relaxed font-light mb-3 whitespace-pre-wrap break-words">
                                                {notif.message}
                                            </p>

                                            <div className="flex items-center gap-2 pt-3 border-t border-white/5">
                                                <div className="w-5 h-5 rounded-full bg-neutral-900 border border-neutral-700 flex items-center justify-center shrink-0">
                                                    <FiUser className="w-3 h-3 text-neutral-400" />
                                                </div>
                                                <span className="text-xs text-neutral-400 truncate">
                                                    <span className="text-neutral-500">From:</span> {notif.sender_name} <span className="text-neutral-600">({notif.sender_role})</span>
                                                </span>
                                            </div>
                                        </div>
                                    </motion.div>
                                ))
                            )}
                        </div>
                    </motion.div>
                </>
            )}
        </AnimatePresence>
    );
};

export default NotificationSlider;
