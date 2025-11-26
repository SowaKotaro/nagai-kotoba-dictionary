import { Link } from 'react-router-dom';

export default function ListView({ data }) {
    return (
        <div className="card-list">
            {data.map(item => (
                <Link key={item.id} to={`/item/${item.id}`} className="card-link">
                    <div className="card">
                        <div className="card-content">
                            <div className="text-info">
                                <div className="original-text">{item.original_text}</div>
                                <div className="furigana">{item.furigana_text}</div>
                            </div>
                            <div className="status-badges">
                                {item.category && <span className="badge">{item.category}</span>}
                            </div>
                        </div>
                    </div>
                </Link>
            ))}
        </div>
    );
}
