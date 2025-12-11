import React from 'react';

export default function MultiSelectionGroup({ options, selectedValues = [], onChange }) {
    const toggle = (value) => {
        const newValues = selectedValues.includes(value)
            ? selectedValues.filter(v => v !== value)
            : [...selectedValues, value];
        onChange(newValues);
    };

    return (
        <div className="multi-selection-group flex flex-col gap-2">
            {options.map((option, index) => (
                <div key={index} className="flex flex-col">
                    <div 
                        className={`
                            cursor-pointer px-3 py-2 rounded border text-sm font-medium transition-colors
                            ${selectedValues.includes(option.name) 
                                ? 'bg-blue-100 border-blue-300 text-blue-800' 
                                : 'bg-white border-gray-200 text-gray-700 hover:bg-gray-50'}
                        `}
                        onClick={() => toggle(option.name)}
                    >
                        {option.name}
                    </div>
                    {option.children && (
                        <div className="ml-4 mt-2 grid grid-cols-2 gap-2 border-l-2 border-gray-100 pl-2">
                            {option.children.map(child => (
                                <div 
                                    key={child}
                                    className={`
                                        cursor-pointer px-2 py-1.5 text-xs rounded border transition-colors
                                        ${selectedValues.includes(child) 
                                            ? 'bg-blue-50 border-blue-200 text-blue-700' 
                                            : 'bg-white border-gray-200 text-gray-600 hover:bg-gray-50'}
                                    `}
                                    onClick={() => toggle(child)}
                                >
                                    {child}
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            ))}
        </div>
    );
}
