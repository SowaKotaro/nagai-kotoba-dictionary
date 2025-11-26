export default function SelectionGroup({ label, options, selectedValue, onChange }) {
    if (!options || options.length === 0) return null;

    return (
        <div className="input-group">
            <label>{label}</label>
            <div className="radio-group">
                {options.map(opt => (
                    <button
                        key={opt}
                        className={`radio-btn ${selectedValue === opt ? 'selected' : ''}`}
                        onClick={() => onChange(opt)}
                    >
                        {opt}
                    </button>
                ))}
            </div>
        </div>
    );
}
