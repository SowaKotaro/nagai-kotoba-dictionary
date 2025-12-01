import { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { Prism as SyntaxHighlighter } from 'react-syntax-highlighter';
import { vscDarkPlus } from 'react-syntax-highlighter/dist/esm/styles/prism';
import SelectionGroup from './SelectionGroup';
import Tokenizer from './Tokenizer';
import Section from './Section';
import { LayersIcon, HashIcon, TagIcon, FolderIcon, CornerDownRightIcon, TypeIcon, CaptionsIcon } from './Icons';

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

    // Tokenization Logic
    const [originalSplits, setOriginalSplits] = useState([]);
    const [furiganaSplits, setFuriganaSplits] = useState([]);

    // Helper to strip spaces
    const stripSpaces = (str) => (str || '').replace(/\s/g, '');

    // Helper to parse existing tokenized string into splits array
    // Now works against stripped original text
    const parseSplits = (stripped, tokenized) => {
        if (!stripped) return [];
        if (!tokenized) return Array(stripped.length - 1).fill(false);

        const splits = [];
        let tIndex = 0;
        for (let i = 0; i < stripped.length - 1; i++) {
            // stripped[i] corresponds to tokenized[tIndex]
            tIndex++; // Move to next potential slot

            if (tokenized[tIndex] === ' ') {
                splits.push(true);
                // Skip multiple spaces if any
                while (tokenized[tIndex] === ' ') tIndex++;
            } else {
                splits.push(false);
            }
        }
        return splits;
    };

    // Helper to generate tokenized string from splits
    // Uses stripped text as base
    const generateTokenizedString = (stripped, splits) => {
        if (!stripped) return '';
        return stripped.split('').reduce((acc, char, index) => {
            if (index === stripped.length - 1) return acc + char;
            return acc + char + (splits[index] ? ' ' : '');
        }, '');
    };

    // Initialize splits when item changes
    useEffect(() => {
        if (item) {
            const strippedOriginal = stripSpaces(item.original_text);
            const strippedFurigana = stripSpaces(item.furigana_text);

            const tokenizedData = item.tokenize && item.tokenize[0] ? item.tokenize[0] : {};

            // If tokenized data exists, use it.
            // If NOT, use item.original_text as the "tokenized" source (so spaces become splits)
            const sourceOriginal = tokenizedData.original_text || item.original_text;
            const sourceFurigana = tokenizedData.furigana_text || item.furigana_text;

            setOriginalSplits(parseSplits(strippedOriginal, sourceOriginal));
            setFuriganaSplits(parseSplits(strippedFurigana, sourceFurigana));
        }
    }, [item]);

    // Helper to convert Hiragana to Katakana for matching
    const toKatakana = (str) => {
        return str.replace(/[\u3041-\u3096]/g, function (match) {
            var chr = match.charCodeAt(0) + 0x60;
            return String.fromCharCode(chr);
        });
    };

    // Auto-predict furigana splits based on original splits
    const predictFuriganaSplits = (originalText, furiganaText, originalSplits) => {
        const newFuriganaSplits = new Array(furiganaText.length - 1).fill(false);

        // Create anchors based on Kana matches
        const anchors = []; // { orgIdx, furiIdx }

        // Find matching Kana characters to use as anchors
        let furiIdx = 0;
        for (let orgIdx = 0; orgIdx < originalText.length; orgIdx++) {
            const char = originalText[orgIdx];
            // Check if Hiragana or Katakana
            if (/[\u3040-\u309F\u30A0-\u30FF]/.test(char)) {
                const kata = toKatakana(char);
                // Search for this katakana in furigana starting from current furiIdx
                // We limit search window to avoid false positives too far ahead
                const foundIdx = furiganaText.indexOf(kata, furiIdx);
                if (foundIdx !== -1 && foundIdx - furiIdx < 5) { // Heuristic: match must be close
                    anchors.push({ orgIdx, furiIdx: foundIdx });
                    furiIdx = foundIdx + 1;
                }
            }
        }

        // Apply splits
        // If original split is at orgIdx (between orgIdx and orgIdx+1)
        // We need to find corresponding furiIdx
        originalSplits.forEach((isSplit, idx) => {
            if (!isSplit) return;

            // Find the closest anchor before this split
            const anchorBefore = anchors.filter(a => a.orgIdx <= idx).pop();
            const anchorAfter = anchors.find(a => a.orgIdx > idx);

            if (anchorBefore) {
                // If we split immediately after an anchor char
                if (anchorBefore.orgIdx === idx) {
                    // Split after the corresponding furigana char
                    if (anchorBefore.furiIdx < newFuriganaSplits.length) {
                        newFuriganaSplits[anchorBefore.furiIdx] = true;
                    }
                } else if (anchorAfter) {
                    // Split is between anchors (likely inside Kanji block)
                    // We can't know for sure, but let's try to infer if it's a boundary
                    // If the split is right before the next anchor, split right before the next anchor in furigana
                    if (idx === anchorAfter.orgIdx - 1) {
                        if (anchorAfter.furiIdx - 1 >= 0) {
                            newFuriganaSplits[anchorAfter.furiIdx - 1] = true;
                        }
                    }
                } else {
                    // No anchor after, but anchor before.
                    // If split is right after anchor, we handled it.
                    // If split is far after anchor, maybe it's a trailing Kanji?
                    // e.g. "上手" -> "ジョウズ". No anchors.
                    // If we have no anchors at all, we can't do much.
                }
            } else if (anchorAfter) {
            }
        });

        return newFuriganaSplits;
    };

    const handleSplitChange = (index, type) => {
        let newOriginalSplits = [...originalSplits];
        let newFuriganaSplits = [...furiganaSplits];

        const strippedOriginal = stripSpaces(item.original_text);
        const strippedFurigana = stripSpaces(item.furigana_text);

        if (type === 'original') {
            newOriginalSplits[index] = !newOriginalSplits[index];
            setOriginalSplits(newOriginalSplits);

            // Auto-predict furigana
            // Only apply if we are ADDING a split? Or syncing?
            // User said "automatically executed".
            // Let's regenerate furigana splits based on new original splits.
            // But we should preserve existing manual edits if possible?
            // For now, let's overwrite to follow the "auto-fill" metaphor.
            const predicted = predictFuriganaSplits(strippedOriginal, strippedFurigana, newOriginalSplits);
            // Merge? Or overwrite?
            // "Automatically executed" implies overwrite or additive.
            // Let's try additive: keep existing true, add new ones.
            // Or maybe just overwrite is cleaner for "I click here, it updates there".
            // Let's overwrite for now as it's more predictable.
            setFuriganaSplits(predicted);
            newFuriganaSplits = predicted;
        } else {
            newFuriganaSplits[index] = !newFuriganaSplits[index];
            setFuriganaSplits(newFuriganaSplits);
        }

        const newOriginalTokenized = generateTokenizedString(strippedOriginal, newOriginalSplits);
        const newFuriganaTokenized = generateTokenizedString(strippedFurigana, newFuriganaSplits);

        const newTokenize = [{
            original_text: newOriginalTokenized,
            furigana_text: newFuriganaTokenized
        }];
        onAnnotationChange(item.id, 'tokenize', newTokenize);
    };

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
            'tokenize',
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

                    // Indentation check for multi-line diffs
                    const indentMatch = line.match(/^(\s*)/);
                    const currentIndent = indentMatch ? indentMatch[1].length : 0;

                    // Check if this line starts a diff key
                    const keyMatch = line.match(/^\s*"([^"]+)":/);
                    const isKeyDiff = keyMatch && diffKeys.has(keyMatch[1]);

                    // State for multi-line diff (simplified for this component)
                    // We can't easily maintain state across lineProps calls in this library as it might render randomly.
                    // BUT, we can pre-calculate which lines should be highlighted.
                    // Let's do a pre-pass or use a simpler heuristic.

                    // Heuristic: If we are inside a diff key block.
                    // Since we can't pass state, let's use a closure or ref if possible? No.
                    // Let's just check if the line is part of the "tokenize" block if "tokenize" is in diffKeys.

                    let shouldHighlight = isKeyDiff;

                    if (!shouldHighlight && diffKeys.has('tokenize')) {
                        // Check if we are inside tokenize block
                        // This is hacky but works for this specific request
                        // We need to know if we are between "tokenize": [ and ]
                        // Since we have the full `lines` array, we can check context.
                        // But `lineProps` gives us `lineNumber`.

                        // Find start of tokenize
                        const tokenizeStartLine = lines.findIndex(l => /"tokenize":\s*\[/.test(l));
                        if (tokenizeStartLine !== -1) {
                            // Find end of tokenize (matching indentation)
                            // tokenize is usually 12 spaces or so?
                            // Let's assume it ends at the next ] with same indentation.
                            // Or just find the closing ]
                            let tokenizeEndLine = -1;
                            let openBrackets = 0;
                            for (let i = tokenizeStartLine; i < lines.length; i++) {
                                if (lines[i].includes('[')) openBrackets++;
                                if (lines[i].includes(']')) openBrackets--;
                                if (openBrackets === 0 && i > tokenizeStartLine) {
                                    tokenizeEndLine = i;
                                    break;
                                }
                            }

                            if (lineNumber - 1 >= tokenizeStartLine && lineNumber - 1 <= tokenizeEndLine) {
                                shouldHighlight = true;
                            }
                        }
                    }

                    const style = {
                        display: 'block',
                        backgroundColor: shouldHighlight ? 'rgba(46, 160, 67, 0.2)' : 'transparent',
                        borderLeft: shouldHighlight ? '2px solid #2ea043' : 'none',
                        paddingLeft: shouldHighlight ? '0px' : '0',
                        marginLeft: shouldHighlight ? '-2px' : '0',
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
                        <div className="annotation-section" style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>

                            <Section title="Tokenization" icon={LayersIcon}>
                                <Tokenizer
                                    label="Original Text Segmentation"
                                    text={stripSpaces(item.original_text)}
                                    splits={originalSplits}
                                    onToggleSplit={(idx) => handleSplitChange(idx, 'original')}
                                    icon={TypeIcon}
                                />

                                <Tokenizer
                                    label="Furigana Segmentation"
                                    text={stripSpaces(item.furigana_text)}
                                    splits={furiganaSplits}
                                    onToggleSplit={(idx) => handleSplitChange(idx, 'furigana')}
                                    icon={CaptionsIcon}
                                />
                            </Section>

                            {tagTypes && tagTypes.noun_types && (
                                <Section title="Noun Type" icon={HashIcon}>
                                    <SelectionGroup
                                        options={tagTypes.noun_types}
                                        selectedValue={item.noun_type}
                                        onChange={(val) => onAnnotationChange(item.id, 'noun_type', val)}
                                    />
                                </Section>
                            )}

                            <Section title="Category" icon={FolderIcon}>
                                <SelectionGroup
                                    options={categoryOptions}
                                    selectedValue={item.category}
                                    onChange={(val) => onAnnotationChange(item.id, 'category', val)}
                                />
                            </Section>

                            {item.category && (
                                <Section title="Subcategory" icon={CornerDownRightIcon}>
                                    <SelectionGroup
                                        options={subcategoryOptions}
                                        selectedValue={item.subcategory}
                                        onChange={(val) => onAnnotationChange(item.id, 'subcategory', val)}
                                    />
                                </Section>
                            )}

                            {item.subcategory && (
                                <Section title="Sub-subcategory" icon={CornerDownRightIcon}>
                                    <SelectionGroup
                                        options={subsubcategoryOptions}
                                        selectedValue={item.subsubcategory}
                                        onChange={(val) => onAnnotationChange(item.id, 'subsubcategory', val)}
                                    />
                                </Section>
                            )}

                            {tagTypes && tagTypes.entity_types && (
                                <Section title="Entity Type" icon={TagIcon}>
                                    <SelectionGroup
                                        options={tagTypes.entity_types}
                                        selectedValue={item.entity_type}
                                        onChange={(val) => onAnnotationChange(item.id, 'entity_type', val)}
                                    />
                                </Section>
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
