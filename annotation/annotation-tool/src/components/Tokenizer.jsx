import React from 'react';
import './Tokenizer.css';

const TypeIcon = () => (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <polyline points="4 7 4 4 20 4 20 7"></polyline>
        <line x1="9" y1="20" x2="15" y2="20"></line>
        <line x1="12" y1="4" x2="12" y2="20"></line>
    </svg>
);

export default function Tokenizer({ label, text, splits, onToggleSplit, icon: Icon }) {
    if (!text) return null;

    const DisplayIcon = Icon || TypeIcon;

    return (
        <div className="tokenizer-row">
            <div className="tokenizer-label">
                <DisplayIcon size={14} />
                {label}
            </div>
            <div className="tokenizer-container">
                {text.split('').map((char, index) => (
                    <React.Fragment key={index}>
                        <div className="char-box">
                            <span className="char-text">{char}</span>
                            <span className="char-index">{index}</span>
                        </div>
                        {index < text.length - 1 && (
                            <div
                                className={`splitter ${splits[index] ? 'active' : ''}`}
                                onClick={() => onToggleSplit(index)}
                            >
                                <div className="splitter-line" />
                            </div>
                        )}
                    </React.Fragment>
                ))}
            </div>
        </div>
    );
}
