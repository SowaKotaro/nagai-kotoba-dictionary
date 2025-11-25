import { useState, useEffect, useMemo } from 'react';
import { BrowserRouter as Router, Routes, Route, Link, useNavigate, useParams } from 'react-router-dom';
import { Prism as SyntaxHighlighter } from 'react-syntax-highlighter';
import { vscDarkPlus } from 'react-syntax-highlighter/dist/esm/styles/prism';
import initialData from './data/src_sample.json';
import annotationContents from '../annotation_contents.md?raw';
import './App.css';

function parseMarkdownCategories(markdown) {
  const tree = {};
  let currentCategory = null;

  const lines = markdown.split('\n');
  for (const line of lines) {
    const trimmed = line.trim();
    if (trimmed.startsWith('# ')) {
      currentCategory = trimmed.substring(2).trim();
      if (currentCategory && !tree[currentCategory]) {
        tree[currentCategory] = {};
      }
    } else if (trimmed.startsWith('- ') && currentCategory) {
      const subcategory = trimmed.substring(2).trim();
      if (subcategory) {
        if (!tree[currentCategory][subcategory]) {
          tree[currentCategory][subcategory] = [];
        }
      }
    }
  }
  return tree;
}

function App() {
  const [data, setData] = useState([]);
  const [categoryTree, setCategoryTree] = useState({});
  const [showCategoryManager, setShowCategoryManager] = useState(false);

  useEffect(() => {
    // Initialize data
    const processedData = initialData.map(item => ({
      ...item,
      category: item.category || '',
      subcategory: item.subcategory || '',
      subsubcategory: item.subsubcategory || ''
    }));
    setData(processedData);

    // Build initial tree from Markdown AND data
    const tree = parseMarkdownCategories(annotationContents);

    // Merge any extra categories found in the data (legacy support)
    processedData.forEach(item => {
      if (!item.category) return;
      if (!tree[item.category]) tree[item.category] = {};

      if (!item.subcategory) return;
      if (!tree[item.category][item.subcategory]) tree[item.category][item.subcategory] = [];

      if (!item.subsubcategory) return;
      if (!tree[item.category][item.subcategory].includes(item.subsubcategory)) {
        tree[item.category][item.subcategory].push(item.subsubcategory);
      }
    });
    setCategoryTree(tree);
  }, []);

  const handleAnnotationChange = (id, field, value) => {
    setData(prevData => prevData.map(item => {
      if (item.id !== id) return item;

      const newItem = { ...item, [field]: value };

      // Reset children if parent changes
      if (field === 'category') {
        newItem.subcategory = '';
        newItem.subsubcategory = '';
      } else if (field === 'subcategory') {
        newItem.subsubcategory = '';
      }

      return newItem;
    }));
  };

  const handleUpdateTree = (newTree) => {
    setCategoryTree(newTree);
  };

  // When a category is renamed/deleted in the tree, we need to update the data to reflect that.
  // However, for simplicity in this version, we will assume the user manages the tree structure 
  // and the data simply holds references. 
  // If we want to strictly enforce consistency, we would need to traverse the data and update it 
  // whenever the tree changes (e.g. rename key).
  // Let's implement basic consistency: if a node is renamed, update data. If deleted, clear data.

  const handleTreeAction = (action, level, oldName, newName, parentPath = []) => {
    const newTree = JSON.parse(JSON.stringify(categoryTree));

    if (action === 'rename') {
      if (level === 'category') {
        const content = newTree[oldName];
        delete newTree[oldName];
        newTree[newName] = content;

        // Update Data
        setData(prev => prev.map(item => item.category === oldName ? { ...item, category: newName } : item));
      } else if (level === 'subcategory') {
        const cat = parentPath[0];
        const content = newTree[cat][oldName];
        delete newTree[cat][oldName];
        newTree[cat][newName] = content;

        // Update Data
        setData(prev => prev.map(item =>
          (item.category === cat && item.subcategory === oldName)
            ? { ...item, subcategory: newName } : item
        ));
      } else if (level === 'subsubcategory') {
        const cat = parentPath[0];
        const sub = parentPath[1];
        const idx = newTree[cat][sub].indexOf(oldName);
        if (idx !== -1) newTree[cat][sub][idx] = newName;

        // Update Data
        setData(prev => prev.map(item =>
          (item.category === cat && item.subcategory === sub && item.subsubcategory === oldName)
            ? { ...item, subsubcategory: newName } : item
        ));
      }
    } else if (action === 'delete') {
      if (level === 'category') {
        delete newTree[oldName];
        setData(prev => prev.map(item => item.category === oldName ? { ...item, category: '', subcategory: '', subsubcategory: '' } : item));
      } else if (level === 'subcategory') {
        const cat = parentPath[0];
        delete newTree[cat][oldName];
        setData(prev => prev.map(item =>
          (item.category === cat && item.subcategory === oldName)
            ? { ...item, subcategory: '', subsubcategory: '' } : item
        ));
      } else if (level === 'subsubcategory') {
        const cat = parentPath[0];
        const sub = parentPath[1];
        newTree[cat][sub] = newTree[cat][sub].filter(s => s !== oldName);
        setData(prev => prev.map(item =>
          (item.category === cat && item.subcategory === sub && item.subsubcategory === oldName)
            ? { ...item, subsubcategory: '' } : item
        ));
      }
    } else if (action === 'add') {
      if (level === 'category') {
        if (!newTree[newName]) newTree[newName] = {};
      } else if (level === 'subcategory') {
        const cat = parentPath[0];
        if (!newTree[cat][newName]) newTree[cat][newName] = [];
      } else if (level === 'subsubcategory') {
        const cat = parentPath[0];
        const sub = parentPath[1];
        if (!newTree[cat][sub].includes(newName)) newTree[cat][sub].push(newName);
      }
    }

    setCategoryTree(newTree);
  };

  const handleDownload = () => {
    const jsonString = JSON.stringify(data, null, 4);
    const blob = new Blob([jsonString], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'annotated_data.json';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <Router>
      <div className="container">
        <header>
          <h1><Link to="/" style={{ textDecoration: 'none', color: 'inherit' }}>Annotation Tool</Link></h1>
          <div className="header-actions">
            <button onClick={() => setShowCategoryManager(true)} className="secondary-btn">Manage Categories</button>
            <button onClick={handleDownload} className="download-btn">Download JSON</button>
          </div>
        </header>

        {showCategoryManager && (
          <CategoryManager
            tree={categoryTree}
            onClose={() => setShowCategoryManager(false)}
            onAction={handleTreeAction}
          />
        )}

        <Routes>
          <Route path="/" element={<ListView data={data} />} />
          <Route path="/item/:id" element={
            <DetailView
              data={data}
              tree={categoryTree}
              onAnnotationChange={handleAnnotationChange}
            />
          } />
        </Routes>
      </div>
    </Router>
  );
}

function CategoryManager({ tree, onClose, onAction }) {
  const [newCatName, setNewCatName] = useState('');

  const handleAddCategory = () => {
    if (newCatName && !tree[newCatName]) {
      onAction('add', 'category', null, newCatName);
      setNewCatName('');
    }
  };

  return (
    <div className="modal-overlay">
      <div className="modal-content">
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
              placeholder={`+ Add ${level === 'category' ? 'Subcategory' : 'Sub-sub'}`}
              value={newChildName}
              onChange={e => setNewChildName(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && handleAddChild()}
            />
            <button onClick={handleAddChild} disabled={!newChildName} className="add-btn">Add</button>
          </div>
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

function ListView({ data }) {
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

function DetailView({ data, tree, onAnnotationChange }) {
  const { id } = useParams();
  const navigate = useNavigate();
  const itemId = parseInt(id, 10);
  const itemIndex = data.findIndex(d => d.id === itemId);
  const item = data[itemIndex];

  if (!item) return <div>Item not found</div>;

  const handlePrev = () => {
    if (itemIndex > 0) {
      navigate(`/item/${data[itemIndex - 1].id}`);
    }
  };

  const handleNext = () => {
    if (itemIndex < data.length - 1) {
      navigate(`/item/${data[itemIndex + 1].id}`);
    }
  };

  // Calculate available options based on selection
  const categoryOptions = Object.keys(tree);
  const subcategoryOptions = item.category && tree[item.category]
    ? Object.keys(tree[item.category])
    : [];
  const subsubcategoryOptions = item.category && item.subcategory && tree[item.category][item.subcategory]
    ? tree[item.category][item.subcategory]
    : [];

  return (
    <div className="detail-view">
      <div className="navigation-bar">
        <Link to="/" className="nav-link">← Back to List</Link>
        <div className="item-nav">
          <button onClick={handlePrev} disabled={itemIndex === 0}>Previous</button>
          <span>{itemIndex + 1} / {data.length}</span>
          <button onClick={handleNext} disabled={itemIndex === data.length - 1}>Next</button>
        </div>
      </div>

      <div className="split-view">
        <div className="left-panel">
          <div className="panel-content">
            <h2 className="detail-title">{item.original_text}</h2>
            <p className="detail-furigana">{item.furigana_text}</p>

            <div className="annotation-section">
              <h3>Annotations</h3>
              <div className="input-group">
                <label>Category</label>
                <select
                  value={item.category}
                  onChange={(e) => onAnnotationChange(item.id, 'category', e.target.value)}
                >
                  <option value="">Select...</option>
                  {categoryOptions.map(opt => (
                    <option key={opt} value={opt}>{opt}</option>
                  ))}
                </select>
              </div>

              <div className="input-group">
                <label>Subcategory</label>
                <select
                  value={item.subcategory}
                  onChange={(e) => onAnnotationChange(item.id, 'subcategory', e.target.value)}
                  disabled={!item.category}
                >
                  <option value="">Select...</option>
                  {subcategoryOptions.map(opt => (
                    <option key={opt} value={opt}>{opt}</option>
                  ))}
                </select>
              </div>

              <div className="input-group">
                <label>Sub-subcategory</label>
                <select
                  value={item.subsubcategory}
                  onChange={(e) => onAnnotationChange(item.id, 'subsubcategory', e.target.value)}
                  disabled={!item.subcategory}
                >
                  <option value="">Select...</option>
                  {subsubcategoryOptions.map(opt => (
                    <option key={opt} value={opt}>{opt}</option>
                  ))}
                </select>
              </div>
            </div>
          </div>
        </div>

        <div className="right-panel">
          <div className="json-preview">
            <h3>JSON Preview</h3>
            <SyntaxHighlighter language="json" style={vscDarkPlus}>
              {JSON.stringify(item, null, 4)}
            </SyntaxHighlighter>
          </div>
        </div>
      </div>
    </div>
  );
}

export default App;
