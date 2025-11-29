import { useState } from 'react';

export default function TagManager({ tagTypes, onClose, onAction }) {
    const [newTypeName, setNewTypeName] = useState('');
    // editingState: { path: string[], level: string, oldName: string, value: string } | null
    const [editingState, setEditingState] = useState(null);

    const handleAddType = () => {
        if (newTypeName && !tagTypes[newTypeName]) {
            onAction('add', 'type', null, newTypeName);
            setNewTypeName('');
        }
    };

    const saveCurrentEdit = () => {
        if (!editingState) return;
        const { level, oldName, value, path } = editingState;
        if (value && value !== oldName) {
            onAction('rename', level, oldName, value, path.slice(0, -1));
        }
        setEditingState(null);
    };

    const startEditing = (path, level, name) => {
        if (editingState) {
            // Check if we are clicking the same node, if so do nothing or maybe toggle off?
            // User requirement: "newly edit other tag -> save previous".
            // If same tag, maybe just keep editing.
            if (editingState.path.join('::') === path.join('::')) return;
            saveCurrentEdit();
        }
        setEditingState({ path, level, oldName: name, value: name });
    };

    const cancelEdit = () => {
        setEditingState(null);
    };

    const updateEditValue = (val) => {
        setEditingState(prev => ({ ...prev, value: val }));
    };

    return (
        <div className="modal-overlay" onClick={() => { saveCurrentEdit(); onClose(); }}>
            <div className="modal-content" onClick={e => e.stopPropagation()}>
                <div className="modal-header">
                    <h2>Tag Manager</h2>
                    <button onClick={() => { saveCurrentEdit(); onClose(); }} className="close-btn">x</button>
                </div>
                <div className="modal-body">
                    <div className="tree-editor">
                        <div className="add-root">
                            <input
                                type="text"
                                placeholder="New Tag Type Name"
                                value={newTypeName}
                                onChange={e => setNewTypeName(e.target.value)}
                            />
                            <button onClick={handleAddType}>Add Type</button>
                        </div>
                        <ul className="tree-root">
                            {Object.keys(tagTypes).map(type => (
                                <TreeNode
                                    key={type}
                                    name={type}
                                    level="type"
                                    childrenData={tagTypes[type]}
                                    onAction={onAction}
                                    path={[type]}
                                    editingState={editingState}
                                    startEditing={startEditing}
                                    cancelEdit={cancelEdit}
                                    updateEditValue={updateEditValue}
                                    saveCurrentEdit={saveCurrentEdit}
                                />
                            ))}
                        </ul>
                    </div>
                </div>
            </div>
        </div>
    );
}

function TreeNode({ name, level, childrenData, onAction, path, editingState, startEditing, cancelEdit, updateEditValue, saveCurrentEdit }) {
    const [isExpanded, setIsExpanded] = useState(true); // Default expanded for types
    const [newChildName, setNewChildName] = useState('');

    const isEditing = editingState && editingState.path.join('::') === path.join('::');
    const editValue = isEditing ? editingState.value : '';

    const handleSave = () => {
        saveCurrentEdit();
    };

    const handleAddChild = () => {
        if (!newChildName) return;
        const nextLevel = 'tag';
        onAction('add', nextLevel, null, newChildName, path);
        setNewChildName('');
    };

    const handleDelete = () => {
        if (confirm(`Delete ${name}?`)) {
            onAction('delete', level, name, null, path.slice(0, -1));
        }
    };

    const isTag = level === 'tag';

    if (isTag) {
        return (
            <li className="tag-item">
                {isEditing ? (
                    <div className="edit-mode">
                        <input
                            value={editValue}
                            onChange={e => updateEditValue(e.target.value)}
                            autoFocus
                            className="sm-input"
                            onClick={e => e.stopPropagation()}
                            onKeyDown={e => e.key === 'Enter' && handleSave()}
                        />
                        <button onClick={(e) => { e.stopPropagation(); handleSave(); }} className="icon-btn">✓</button>
                        <button onClick={(e) => { e.stopPropagation(); cancelEdit(); }} className="icon-btn">✕</button>
                    </div>
                ) : (
                    <>
                        <span className="node-name">{name}</span>
                        <div className="node-actions">
                            <button onClick={(e) => { e.stopPropagation(); startEditing(path, level, name); }} className="icon-btn">✎</button>
                            <button onClick={(e) => { e.stopPropagation(); handleDelete(); }} className="icon-btn danger">×</button>
                        </div>
                    </>
                )}
            </li>
        );
    }

    // Level is 'type'
    return (
        <li className={`tree-node ${level}`}>
            <div className="node-content">
                <span className="toggle" onClick={() => setIsExpanded(!isExpanded)}>
                    {isExpanded ? '▼' : '▶'}
                </span>
                {isEditing ? (
                    <div className="edit-mode">
                        <input
                            value={editValue}
                            onChange={e => updateEditValue(e.target.value)}
                            autoFocus
                            onClick={e => e.stopPropagation()}
                            onKeyDown={e => e.key === 'Enter' && handleSave()}
                        />
                        <button onClick={(e) => { e.stopPropagation(); handleSave(); }} className="sm-btn">Save</button>
                        <button onClick={(e) => { e.stopPropagation(); cancelEdit(); }} className="sm-btn">Cancel</button>
                    </div>
                ) : (
                    <div className="view-mode">
                        <span className="node-name">{name}</span>
                        <div className="node-actions">
                            <button onClick={(e) => { e.stopPropagation(); startEditing(path, level, name); }} className="icon-btn">✎</button>
                            <button onClick={(e) => { e.stopPropagation(); handleDelete(); }} className="icon-btn danger">🗑</button>
                        </div>
                    </div>
                )}
            </div>

            {isExpanded && (
                <div className="children-container">
                    <div className="add-child-row">
                        <input
                            placeholder="+ Add Tag"
                            value={newChildName}
                            onChange={e => setNewChildName(e.target.value)}
                            onKeyDown={e => e.key === 'Enter' && handleAddChild()}
                        />
                        <button onClick={handleAddChild} disabled={!newChildName} className="add-btn">Add</button>
                    </div>
                    <hr className="horizontal-divider" />
                    <ul className="tag-list">
                        {childrenData.map(tag => (
                            <TreeNode
                                key={tag}
                                name={tag}
                                level="tag"
                                childrenData={null}
                                onAction={onAction}
                                path={[...path, tag]}
                                editingState={editingState}
                                startEditing={startEditing}
                                cancelEdit={cancelEdit}
                                updateEditValue={updateEditValue}
                                saveCurrentEdit={saveCurrentEdit}
                            />
                        ))}
                    </ul>
                </div>
            )}
        </li>
    );
}