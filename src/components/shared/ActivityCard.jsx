import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { FiChevronDown, FiChevronUp, FiCpu, FiEye } from 'react-icons/fi';
import TypewriterText from './TypewriterText';

// Exply AI config
const GROQ_API_KEY = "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";
const GROQ_URL = "https://api.groq.com/openai/v1/chat/completions";

const ActivityCard = ({ activity }) => {
    const [isExpanded, setIsExpanded] = useState(false);
    const [isSummarizing, setIsSummarizing] = useState(false);
    const [isSummarized, setIsSummarized] = useState(false);
    const [summaryText, setSummaryText] = useState("");

    const handleSummarize = async () => {
        setIsSummarizing(true);
        try {
            const systemInstructionText = `
You are 'Exply AI', an elite analytics engine.
Your task is to summarize the following club activity log into a single, punchy, exciting paragraph (max 40 words).
Focus on what was achieved and why it matters. Keep it extremely premium and engaging. Do NOT use markdown.
            `;
            
            const userPrompt = `Current Local Time: ${new Date().toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true })}
Activity Title: ${activity.title}\nDescription: ${activity.description}\nHighlights: ${activity.highlights || 'None'}\nNotable Students: ${activity.highlighted_students || 'None'}`;
            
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
                    temperature: 0.6,
                    max_tokens: 150
                })
            });

            if (!res.ok) throw new Error("Exply AI Failure");
            const data = await res.json();
            const aiText = data?.choices?.[0]?.message?.content || "Activity successfully logged and verified by Exply AI framework.";
            
            setSummaryText(aiText);
            setIsSummarized(true);
        } catch (error) {
            console.error("AI summarization failed:", error);
            setSummaryText("Exply AI synthesis temporarily offline. Please refer to raw data.");
            setIsSummarized(true);
        } finally {
            setIsSummarizing(false);
        }
    };

    const handleShowExact = () => {
        setIsSummarized(false);
        setSummaryText("");
    };

    return (
        <motion.div layout className="bg-neutral-900/50 p-5 rounded-xl border border-neutral-800/50 hover:border-neutral-700/50 transition-colors relative overflow-hidden group">
            {/* Ambient Background Glow for Exply AI state */}
            <AnimatePresence>
                {isSummarized && (
                    <motion.div 
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        className="absolute inset-0 bg-indigo-500/5 pointer-events-none"
                    />
                )}
            </AnimatePresence>

            <div className="flex justify-between items-center cursor-pointer relative z-10" onClick={() => setIsExpanded(!isExpanded)}>
                <h4 className="text-white font-medium text-lg flex-1">{activity.title}</h4>
                <div className="flex items-center gap-3">
                    <span className="text-xs text-neutral-500 bg-black px-2 py-1 rounded-md border border-neutral-800">{new Date(activity.created_at).toLocaleDateString()}</span>
                    <button className="text-neutral-500 hover:text-indigo-400 transition-colors">
                        {isExpanded ? <FiChevronUp /> : <FiChevronDown />}
                    </button>
                </div>
            </div>
            
            <AnimatePresence>
                {isExpanded && (
                    <motion.div 
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        exit={{ opacity: 0, height: 0 }}
                        className="overflow-hidden relative z-10"
                    >
                        <div className="pt-4 mt-4 border-t border-neutral-800/50">
                            
                            {/* Actions Header */}
                            <div className="flex justify-end mb-4">
                                {!isSummarized && !isSummarizing && (
                                    <button 
                                        onClick={handleSummarize}
                                        className="flex items-center gap-2 text-xs font-medium text-indigo-400 bg-indigo-500/10 hover:bg-indigo-500/20 px-3 py-1.5 rounded-full transition-colors border border-indigo-500/20"
                                    >
                                        <FiCpu className="animate-pulse" /> Summarize with Exply AI
                                    </button>
                                )}
                                {isSummarized && (
                                    <button 
                                        onClick={handleShowExact}
                                        className="flex items-center gap-2 text-xs font-medium text-emerald-400 bg-emerald-500/10 hover:bg-emerald-500/20 px-3 py-1.5 rounded-full transition-colors border border-emerald-500/20"
                                    >
                                        <FiEye /> Show exact data
                                    </button>
                                )}
                            </div>

                            {/* Content Area */}
                            <AnimatePresence mode="wait">
                                {isSummarizing ? (
                                    <motion.div 
                                        key="summarizing"
                                        initial={{ opacity: 0 }}
                                        animate={{ opacity: 1 }}
                                        exit={{ opacity: 0 }}
                                        className="flex flex-col items-center justify-center py-8"
                                    >
                                        <div className="flex gap-2 mb-3">
                                            {[0, 1, 2].map((i) => (
                                                <motion.div
                                                    key={i}
                                                    className="w-2 h-8 bg-indigo-500 rounded-full"
                                                    animate={{
                                                        scaleY: [1, 2, 1],
                                                        opacity: [0.5, 1, 0.5]
                                                    }}
                                                    transition={{
                                                        duration: 0.8,
                                                        repeat: Infinity,
                                                        delay: i * 0.15,
                                                        ease: "easeInOut"
                                                    }}
                                                />
                                            ))}
                                        </div>
                                        <span className="text-indigo-400/80 text-xs tracking-widest uppercase font-medium">Exply AI Synthesizing...</span>
                                    </motion.div>
                                ) : isSummarized ? (
                                    <motion.div 
                                        key="summarized"
                                        initial={{ opacity: 0, y: 10 }}
                                        animate={{ opacity: 1, y: 0 }}
                                        exit={{ opacity: 0 }}
                                        className="bg-[#050505] p-5 rounded-lg border border-indigo-500/20 relative overflow-hidden"
                                    >
                                        <div className="absolute top-0 right-0 w-32 h-32 bg-indigo-500/10 blur-[40px] pointer-events-none"></div>
                                        <h5 className="text-xs text-indigo-400 font-bold uppercase tracking-wider mb-2 flex items-center gap-2">
                                            <FiCpu /> Exply AI Summary
                                        </h5>
                                        <p className="text-indigo-100 text-sm leading-relaxed">
                                            <TypewriterText text={summaryText} speed={20} />
                                        </p>
                                    </motion.div>
                                ) : (
                                    <motion.div 
                                        key="raw"
                                        initial={{ opacity: 0 }}
                                        animate={{ opacity: 1 }}
                                        exit={{ opacity: 0 }}
                                    >
                                        <p className="text-neutral-400 text-sm mb-4 leading-relaxed whitespace-pre-wrap">{activity.description}</p>
                                        
                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                            {activity.highlights && (
                                                <div className="bg-emerald-900/10 border border-emerald-900/30 rounded-lg p-3">
                                                    <span className="text-xs text-emerald-500 font-semibold uppercase tracking-wider block mb-1">Highlights</span>
                                                    <p className="text-emerald-200/70 text-sm">{activity.highlights}</p>
                                                </div>
                                            )}
                                            {activity.highlighted_students && (
                                                <div className="bg-blue-900/10 border border-blue-900/30 rounded-lg p-3">
                                                    <span className="text-xs text-blue-500 font-semibold uppercase tracking-wider block mb-1">Notable Students</span>
                                                    <p className="text-blue-200/70 text-sm">{activity.highlighted_students}</p>
                                                </div>
                                            )}
                                        </div>
                                    </motion.div>
                                )}
                            </AnimatePresence>

                        </div>
                    </motion.div>
                )}
            </AnimatePresence>
        </motion.div>
    );
};

export default ActivityCard;
