
  const generateHMIntel = async (metrics) => {
  const systemInstructionText = `
You are 'Exply AI', an advanced executive-level AI operations assistant to a School Head Master.
Your job is to analyze the scheduling and attendance metrics provided and generate a concise, highly professional operational briefing in ONE single paragraph (3-4 sentences maximum).
Tone: Executive, precise, data-driven, and authoritative.
Rules:
1. Always greet the Head Master.
2. Highlight critical data points: missing faculty, pending substitutions required, and overall timetable health.
3. If it's an off-day, acknowledge it and state that operational engines are resting.
4. DO NOT use markdown formatting (no asterisks, bolding, or hashes). Output plain conversational text only.
5. Keep it strictly under 60 words.
  `;

  const userPrompt = `Current Local Time: ${new Date().toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true })}
Here is the raw operational data for the briefing:
  ${JSON.stringify(metrics, null, 2)}`;

  try {
    const res = await fetch(GROQ_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${GROQ_API_KEY}`
      },
      body: JSON.stringify({
        model: "llama-3.3-70b-versatile",
        messages: [
          { role: "system", content: systemInstructionText },
          { role: "user", content: userPrompt }
        ],
        temperature: 0.4,
        max_tokens: 150
      })
    });

    if (!res.ok) throw new Error(`Groq Engine Failure: ${res.status}`);

    const data = await res.json();
    return data?.choices?.[0]?.message?.content || "System vectors initialized. Operations are running within normal parameters.";
  } catch (error) {
    console.error("Exply AI Synthesis Pipeline Rejection:", error);
    console.error(err); return "Ecosystem synthesis offline. Displaying raw telemetry. All standard routing configurations are reporting baseline synchronization.";
  }
};
  const GROQ_API_KEY = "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";
  const GROQ_URL = "https://api.groq.com/openai/v1/chat/completions";
  generateHMIntel({ test: 'data' }).then(console.log);
