import { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { Prism as SyntaxHighlighter } from 'react-syntax-highlighter';
import { vscDarkPlus } from 'react-syntax-highlighter/dist/esm/styles/prism';
import SelectionGroup from './SelectionGroup';

export default function DetailView({ data, originalData, tree, tagTypes, onAnnotationChange }) {
    const { id } = useParams();
    const navigate = useNavigate();
    const itemId = parseInt(id, 10);
    const itemIndex = data.findIndex(d => d.id === itemId);
    const item = data[itemIndex];

    // Find original item
    const originalItem = originalData.find(d => d.id === itemId);

    // Resizable Split View Logic
    const [leftPanelWidth, setLeftPanelWidth] = useState(40); // Initial width in percentage
    const isResizing = useRef(false);

    const startResizing = (e) => {
        isResizing.current = true;
        document.addEventListener('mousemove', resize);
        document.addEventListener('mouseup', stopResizing);
        document.body.style.cursor = 'col-resize';
        document.body.style.userSelect = 'none'; // Prevent text selection while dragging
    };

    const stopResizing = () => {
        isResizing.current = false;
        document.removeEventListener('mousemove', resize);
        document.removeEventListener('mouseup', stopResizing);
        document.body.style.cursor = 'default';
        document.body.style.userSelect = 'auto';
    };

    const resize = (e) => {
        if (isResizing.current) {
            const container = document.querySelector('.split-view');
            if (container) {
                const containerRect = container.getBoundingClientRect();
                const newLeftWidth = ((e.clientX - containerRect.left) / containerRect.width) * 100;

                // Limit the width between 20% and 80%
                if (newLeftWidth > 20 && newLeftWidth < 80) {
                    setLeftPanelWidth(newLeftWidth);
                }
            }
        }
    };

    // Cleanup event listeners on unmount
    useEffect(() => {
        return () => {
            document.removeEventListener('mousemove', resize);
            document.removeEventListener('mouseup', stopResizing);
        };
    }, []);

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

    // orderKeysで定義した順番でJSONを並び替える
    function reorderJson(json) {
        const jsonCopy = {};
        const orderKeys = [
            'id',
            'original_text',
            'furigana_text',
            'head',
            'tail',
            'length',
            'noun_type',
            'category',
            'subcategory',
            'subsubcategory',
            'entity_type',
            'created_at',
        ];
        for (const key of orderKeys) {
            jsonCopy[key] = json[key];
        }
        return jsonCopy;
    }

    // Helper component for JSON diff visualization
    function JsonDiffViewer({ json, compareJson }) {
        if (!json) return null;

        const jsonString = JSON.stringify(reorderJson(json), null, 4);
        const lines = jsonString.split('\n');

        // 差分のあるキーのセットを作成
        const diffKeys = new Set();
        const allKeys = new Set([...Object.keys(json), ...Object.keys(compareJson || {})]);

        allKeys.forEach(key => {
            if (!compareJson || !(key in compareJson)) {
                // キーが compareJson に存在しない（追加）
                diffKeys.add(key);
            } else if (!(key in json)) {
                // キーが json に存在しない（削除）
                diffKeys.add(key);
            } else if (JSON.stringify(json[key]) !== JSON.stringify(compareJson[key])) {
                // 値が異なる
                diffKeys.add(key);
            }
        });

        return (
            <SyntaxHighlighter
                language="json"
                style={vscDarkPlus}
                customStyle={{ margin: 0, background: '#1e1e1e', padding: '15px', borderRadius: '8px' }}
                wrapLines={true}
                showLineNumbers={true}
                lineProps={(lineNumber) => {
                    const line = lines[lineNumber - 1] ?? '';

                    // 行からキーを抽出
                    const keyMatch = line.match(/^\s*"([^"]+)":/);
                    const isDiff = keyMatch && diffKeys.has(keyMatch[1]);

                    const style = {
                        display: 'block',
                        backgroundColor: isDiff ? 'rgba(46, 160, 67, 0.2)' : 'transparent',
                        borderLeft: isDiff ? '3px solid #2ea043' : 'none',
                        paddingLeft: isDiff ? '8px' : '0',
                        marginLeft: isDiff ? '-8px' : '0',
                    };
                    return { style };
                }}
            >
                {jsonString}
            </SyntaxHighlighter>
        );
    }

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
                <div className="left-panel" style={{ flex: `0 0 ${leftPanelWidth}%` }}>
                    <div className="panel-content">
                        <h1 className="detail-title">{item.original_text}</h1>
                        <p className="detail-furigana">{item.furigana_text}</p>

                        <div className="annotation-section">
                            {tagTypes && tagTypes.noun_types && (
                                <SelectionGroup
                                    label="Noun Type"
                                    options={tagTypes.noun_types}
                                    selectedValue={item.noun_type}
                                    onChange={(val) => onAnnotationChange(item.id, 'noun_type', val)}
                                />
                            )}
                            <hr style={{ margin: '0' }} />
                            <SelectionGroup
                                label="Category"
                                options={categoryOptions}
                                selectedValue={item.category}
                                onChange={(val) => onAnnotationChange(item.id, 'category', val)}
                            />

                            {item.category && (
                                <SelectionGroup
                                    label="Subcategory"
                                    options={subcategoryOptions}
                                    selectedValue={item.subcategory}
                                    onChange={(val) => onAnnotationChange(item.id, 'subcategory', val)}
                                />
                            )}

                            {item.subcategory && (
                                <SelectionGroup
                                    label="Sub-subcategory"
                                    options={subsubcategoryOptions}
                                    selectedValue={item.subsubcategory}
                                    onChange={(val) => onAnnotationChange(item.id, 'subsubcategory', val)}
                                />
                            )}
                            <hr style={{ margin: '0' }} />
                            {tagTypes && tagTypes.entity_types && (
                                <SelectionGroup
                                    label="Entity Type"
                                    options={tagTypes.entity_types}
                                    selectedValue={item.entity_type}
                                    onChange={(val) => onAnnotationChange(item.id, 'entity_type', val)}
                                />
                            )}

                        </div>
                    </div>
                </div>

                <div
                    className="resizer"
                    onMouseDown={startResizing}
                ></div>

                <div className="right-panel" style={{ flex: 1 }}>
                    <div className="json-preview-container">
                        <div className="json-preview-pane">
                            <h3>Original (src_sample.json)</h3>
                            <JsonDiffViewer json={originalItem} compareJson={item} />
                        </div>
                        <div className="json-preview-pane">
                            <h3>Current (staging_sample.json)</h3>
                            <JsonDiffViewer json={item} compareJson={originalItem} />
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
