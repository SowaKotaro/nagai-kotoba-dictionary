import { useState, useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, Link } from 'react-router-dom';
import initialData from './data/src_sample.json';
import categories from './categories.yaml';
import tags from './tags.yaml';
import linguistics from './linguistics.yaml';
import CategoryManager from './components/CategoryManager';
import TagManager from './components/TagManager';
import ListView from './components/ListView';
import DetailView from './components/DetailView';
import './App.css';

function App() {
  // define useState
  const [data, setData] = useState([]);
  const [originalData, setOriginalData] = useState([]);
  const [categoryTree, setCategoryTree] = useState({});
  const [tagTypes, setTagTree] = useState({});
  const [showCategoryManager, setShowCategoryManager] = useState(false);
  const [showTagManager, setShowTagManager] = useState(false);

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
    const categoryTree = JSON.parse(JSON.stringify(categories));
    const tagTypes = JSON.parse(JSON.stringify(tags));

    // Merge any extra categories found in the data (legacy support)
    // We should probably use the staging data for this, but initialData is safer for "known" categories?
    // Let's use initialData for legacy support to avoid circular dependency if staging is empty.
    initialData.forEach(item => {
      if (!item.category) return;
      if (!categoryTree[item.category]) categoryTree[item.category] = {};

      if (!item.subcategory) return;
      if (!categoryTree[item.category][item.subcategory]) categoryTree[item.category][item.subcategory] = [];

      if (!item.subsubcategory) return;
      if (!categoryTree[item.category][item.subcategory].includes(item.subsubcategory)) {
        categoryTree[item.category][item.subcategory].push(item.subsubcategory);
      }

      if (!item.entity_type) return;
      if (!tagTypes[item.entity_type]) tagTypes[item.entity_type] = [];
      if (!tagTypes[item.entity_type].includes(item.entity_type)) {
        tagTypes[item.entity_type].push(item.entity_type);
      }
    });

    setCategoryTree(categoryTree);
    setTagTree(tagTypes);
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
        } else if (field === 'subsubcategory') {
          newItem.entity_type = '';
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

  const handleCategoryUpdateTree = (newTree) => {
    setCategoryTree(newTree);
  };

  const handleCategoryTreeAction = (action, level, oldName, newName, parentPath = []) => {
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

  const handleTagUpdateTree = (newTree) => {
    setTagTree(newTree);
  };

  const handleTagTreeAction = (action, level, oldName, newName, parentPath = []) => {
    const newTree = JSON.parse(JSON.stringify(tagTypes));

    if (action === 'rename') {
      if (level === 'type') {
        const content = newTree[oldName];
        delete newTree[oldName];
        newTree[newName] = content;
        // Note: Renaming a top-level type doesn't strictly require updating data items unless we store the type name in data.
        // Currently data items only store 'entity_type' which corresponds to the tag value, not the category key.
      } else if (level === 'tag') {
        const typeName = parentPath[0];
        const idx = newTree[typeName].indexOf(oldName);
        if (idx !== -1) {
          newTree[typeName][idx] = newName;
        }

        // Update Data
        setData(prev => prev.map(item => item.entity_type === oldName ? { ...item, entity_type: newName } : item));
      }
    } else if (action === 'delete') {
      if (level === 'type') {
        delete newTree[oldName];
        // If we delete a whole type category, should we clear tags in data?
        // Tags in data are just strings, they don't know which type they belong to.
        // So maybe we should check if the tag exists in the deleted category?
        // For simplicity, let's assume tags are unique enough or we just leave them.
        // Actually, let's iterate and clear tags that were in this category.
        const tagsToRemove = tagTypes[oldName] || [];
        setData(prev => prev.map(item => tagsToRemove.includes(item.entity_type) ? { ...item, entity_type: '' } : item));
      } else if (level === 'tag') {
        const typeName = parentPath[0];
        newTree[typeName] = newTree[typeName].filter(t => t !== oldName);
        setData(prev => prev.map(item => item.entity_type === oldName ? { ...item, entity_type: '' } : item));
      }
    } else if (action === 'add') {
      if (level === 'type') {
        if (!newTree[newName]) newTree[newName] = [];
      } else if (level === 'tag') {
        const typeName = parentPath[0];
        if (!newTree[typeName].includes(newName)) newTree[typeName].push(newName);
      }
    }

    setTagTree(newTree);
    saveTags(newTree);
  };

  const saveTags = async (tree) => {
    try {
      const response = await fetch('/api/save-tags', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(tree),
      });
      if (!response.ok) {
        console.error('Failed to save tags');
        alert('Failed to save tags to server');
      }
    } catch (error) {
      console.error('Error saving tags:', error);
      alert('Error saving tags to server');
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
            <button onClick={() => setShowCategoryManager(true)} className="secondary-btn">Category Manager</button>
            <button onClick={() => setShowTagManager(true)} className="secondary-btn">Tag Manager</button>
            <button onClick={handleDownload} className="download-btn">Download JSON</button>
          </div>
        </header>

        {showCategoryManager && (
          <CategoryManager
            tree={categoryTree}
            onClose={() => setShowCategoryManager(false)}
            onAction={handleCategoryTreeAction}
          />
        )}

        {showTagManager && (
          <TagManager
            tagTypes={tagTypes}
            onClose={() => setShowTagManager(false)}
            onAction={handleTagTreeAction}
          />
        )}

        <Routes>
          <Route path="/" element={<ListView data={data} />} />
          <Route path="/item/:id" element={
            <DetailView
              data={data}
              originalData={originalData}
              tree={categoryTree}
              tagTypes={tagTypes}
              linguistics={linguistics}
              onAnnotationChange={handleAnnotationChange}
            />
          } />
        </Routes>
      </div>
    </Router>
  );
}

export default App;
