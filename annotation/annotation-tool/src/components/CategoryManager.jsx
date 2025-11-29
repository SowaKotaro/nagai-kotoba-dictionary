import { useState } from 'react';

export default function CategoryManager({ tree, onClose, onAction }) {
    const [newCatName, setNewCatName] = useState('');

    const handleAddCategory = () => {
        if (newCatName && !tree[newCatName]) {
            onAction('add', 'category', null, newCatName);
            setNewCatName('');
        }
    };

    return (
        <div className="modal-overlay" onClick={onClose}>
            <div className="modal-content" onClick={e => e.stopPropagation()}>
                <div className="modal-header">
                    <h2>Category Manager</h2>
                    <button onClick={onClose} className="close-btn">x</button>
                </div>
                <div className="modal-body">
                    <div className="tree-editor">
                        <div className="add-root">
                            <input
                                type="text"
                                placeholder="New Category Name"
                                value={newCatName}
                                onChange={e => setNewCatName(e.target.value)}
                            />
                            <button onClick={handleAddCategory}>Add Category</button>
                        </div>
                        <ul className="tree-root">
                            {Object.keys(tree).map(cat => (
                                <TreeNode
                                    key={cat}
                                    name={cat}
                                    level="category"
                                    childrenData={tree[cat]}
                                    onAction={onAction}
                                    path={[cat]}
                                />
                            ))}
                        </ul>
                    </div>
                </div>
            </div>
        </div>
    );
}

function TreeNode({ name, level, childrenData, onAction, path }) {
    const [isExpanded, setIsExpanded] = useState(false);
    const [isEditing, setIsEditing] = useState(false);
    const [editName, setEditName] = useState(name);
    const [newChildName, setNewChildName] = useState('');

    const handleSave = () => {
        if (editName !== name && editName) {
            onAction('rename', level, name, editName, path.slice(0, -1));
            setIsEditing(false);
        } else {
            setIsEditing(false);
        }
    };

    const handleAddChild = () => {
        if (!newChildName) return;
        const nextLevel = level === 'category' ? 'subcategory' : 'subsubcategory';
        onAction('add', nextLevel, null, newChildName, path);
        setNewChildName('');
        setIsExpanded(true);
    };

    const handleDelete = () => {
        if (confirm(`Delete ${name}?`)) {
            onAction('delete', level, name, null, path.slice(0, -1));
        }
    };

    const hasChildren = level !== 'subsubcategory';

    return (
        <li className={`tree-node ${level}`}>
            <div className="node-content">
                {hasChildren && (
                    <span className="toggle" onClick={() => setIsExpanded(!isExpanded)}>
                        {isExpanded ? '▼' : '▶'}
                    </span>
                )}
                {isEditing ? (
                    <div className="edit-mode">
                        <input value={editName} onChange={e => setEditName(e.target.value)} autoFocus />
                        <button onClick={handleSave} className="sm-btn">Save</button>
                        <button onClick={() => setIsEditing(false)} className="sm-btn">Cancel</button>
                    </div>
                ) : (
                    <div className="view-mode">
                        <span className="node-name">{name}</span>
                        <div className="node-actions">
                            <button onClick={() => setIsEditing(true)} className="icon-btn">✎</button>
                            <button onClick={handleDelete} className="icon-btn danger">🗑</button>
                        </div>
                    </div>
                )}
            </div>

            {hasChildren && isExpanded && (
                <div className="children-container">
                    <div className="add-child-row">
                        <input
                            placeholder={`+ Add ${level === 'category' ? 'subcategory' : 'sub-subcategory'}`}
                            value={newChildName}
                            onChange={e => setNewChildName(e.target.value)}
                            onKeyDown={e => e.key === 'Enter' && handleAddChild()}
                        />
                        <button onClick={handleAddChild} disabled={!newChildName} className="add-btn">Add</button>
                    </div>
                    <hr className="horizontal-divider" />
                    <ul>
                        {level === 'category' ? (
                            Object.keys(childrenData).map(sub => (
                                <TreeNode
                                    key={sub}
                                    name={sub}
                                    level="subcategory"
                                    childrenData={childrenData[sub]}
                                    onAction={onAction}
                                    path={[...path, sub]}
                                />
                            ))
                        ) : (
                            childrenData.map(subsub => (
                                <TreeNode
                                    key={subsub}
                                    name={subsub}
                                    level="subsubcategory"
                                    childrenData={null}
                                    onAction={onAction}
                                    path={[...path, subsub]}
                                />
                            ))
                        )}
                    </ul>
                </div>
            )}
        </li>
    );
}
