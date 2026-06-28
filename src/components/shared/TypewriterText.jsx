import React, { useState, useEffect } from 'react';

const TypewriterText = ({ text = "", speed = 15, className = "" }) => {
    const [displayedText, setDisplayedText] = useState("");

    useEffect(() => {
        setDisplayedText("");
        if (!text) return;

        let currentIndex = 0;
        let currentText = "";
        
        const intervalId = setInterval(() => {
            if (currentIndex < text.length) {
                currentText += text[currentIndex];
                setDisplayedText(currentText);
                currentIndex++;
            } else {
                clearInterval(intervalId);
            }
        }, speed);

        return () => clearInterval(intervalId);
    }, [text, speed]);

    return (
        <span className={className}>
            {displayedText}
        </span>
    );
};

export default TypewriterText;
