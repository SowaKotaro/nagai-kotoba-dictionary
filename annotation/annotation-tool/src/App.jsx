import { useState, useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, Link } from 'react-router-dom';
import initialData from './data/src_sample.json';
import categories from './categories.yaml';
import tags from './tags.yaml';
import CategoryManager from './components/CategoryManager';
import ListView from './components/ListView';
import DetailView from './components/DetailView';
import './App.css';

function App() {
  const [data, setData] = useState([]);
  const [originalData, setOriginalData] = useState([]);
  const [categoryTree, setCategoryTree] = useState({});
  const [showCategoryManager, setShowCategoryManager] = useState(false);

  useEffect(() => {
    // Initialize original data (read-only reference)
    setOriginalData(initialData);

    // Fetch staging data
    fetch('/api/staging-data')
      .then(res => res.json())
      .then(stagingData => {
        // Ensure staging data has all fields
        const processedData = stagingData.map(item => ({
          ...item,
          category: item.category || '',
          subcategory: item.subcategory || '',
          subsubcategory: item.subsubcategory || ''
        }));
        setData(processedData);
      })
      .catch(err => {
        console.error('Failed to load staging data:', err);
        // Fallback to initial data if staging fails (e.g. first run?)
        // But user said staging_sample.json exists.
        // Let's just alert or log.
        alert('Failed to load staging data. Please ensure the server is running and staging_sample.json exists.');
      });

    // Build initial tree from YAML
    const tree = JSON.parse(JSON.stringify(categories));

    // Merge any extra categories found in the data (legacy support)
    // We should probably use the staging data for this, but initialData is safer for "known" categories?
    // Let's use initialData for legacy support to avoid circular dependency if staging is empty.
    initialData.forEach(item => {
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
    setData(prevData => {
      const newData = prevData.map(item => {
        if (item.id !== id) return item;

        const newItem = { ...item, [field]: value };

        // Reset children if parent changes
        if (field === 'category') {
          newItem.subcategory = '';
          newItem.subsubcategory = '';
        } else if (field === 'subcategory') {
          newItem.subsubcategory = '';
        }

        // Save to server
        saveAnnotation(newItem);

        return newItem;
      });
      return newData;
    });
  };

  const saveAnnotation = async (item) => {
    try {
      await fetch('/api/save-annotation', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(item)
      });
    } catch (err) {
      console.error('Failed to save annotation:', err);
    }
  };

  const handleUpdateTree = (newTree) => {
    setCategoryTree(newTree);
  };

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
    saveCategories(newTree);
  };

  const saveCategories = async (tree) => {
    try {
      const response = await fetch('/api/save-categories', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(tree),
      });
      if (!response.ok) {
        console.error('Failed to save categories');
        alert('Failed to save categories to server');
      }
    } catch (error) {
      console.error('Error saving categories:', error);
      alert('Error saving categories to server');
    }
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
              originalData={originalData}
              tree={categoryTree}
              onAnnotationChange={handleAnnotationChange}
            />
          } />
        </Routes>
      </div>
    </Router>
  );
}

export default App;
