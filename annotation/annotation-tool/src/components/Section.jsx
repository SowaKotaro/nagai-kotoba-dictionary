import React from 'react';
import './Section.css';

export default function Section({ title, icon: Icon, children, className = '' }) {
    return (
        <div className={`annotation-section-container ${className}`}>
            <div className="section-header">
                {Icon && <div className="section-icon"><Icon size={16} /></div>}
                <span className="section-title">{title}</span>
            </div>
            <div className="section-content">
                {children}
            </div>
        </div>
    );
}
