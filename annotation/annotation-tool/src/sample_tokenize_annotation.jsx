import React, { useState, useMemo } from 'react';
import { Settings, Save, RefreshCw, Type, Hash, Tag, Layers, GripHorizontal } from 'lucide-react';

// 初期データ
const INITIAL_DATA = {
    id: 10,
    original_text: "好きこそ物の上手なれ",
    furigana_text: "スキコソモノノジョウズナレ",
    head: "ス",
    tail: "レ",
    length: 13,
    created_at: "2025-01-18 06:35:20"
};

const CATEGORIES = ["言語", "文学", "歴史", "科学"];
const SUBCATEGORIES = ["成句論・句構造分析", "語彙論", "文法論"];
const NOUN_TYPES = ["名詞", "非名詞", "代名詞"];

export default function AnnotationTool() {
    // 編集可能なメタデータ
    const [attributes, setAttributes] = useState({
        noun_type: "非名詞",
        category: "言語",
        subcategory: "成句論・句構造分析",
        subsubcategory: "諺",
        entity_type: "言語表現",
    });

    // Tokenize用のState
    // 文字列の間の数だけフラグを持つ (文字数 - 1)
    // trueならスペースが入っている状態
    const [originalSplits, setOriginalSplits] = useState(
        Array(INITIAL_DATA.original_text.length - 1).fill(false)
    );
    const [furiganaSplits, setFuriganaSplits] = useState(
        Array(INITIAL_DATA.furigana_text.length - 1).fill(false)
    );

    // 区切り位置を切り替える関数
    const toggleSplit = (index, type) => {
        if (type === 'original') {
            const newSplits = [...originalSplits];
            newSplits[index] = !newSplits[index];
            setOriginalSplits(newSplits);
        } else {
            const newSplits = [...furiganaSplits];
            newSplits[index] = !newSplits[index];
            setFuriganaSplits(newSplits);
        }
    };

    // 全てリセット
    const resetSplits = () => {
        setOriginalSplits(Array(INITIAL_DATA.original_text.length - 1).fill(false));
        setFuriganaSplits(Array(INITIAL_DATA.furigana_text.length - 1).fill(false));
    };

    // 分割情報に基づいて文字列を生成する関数
    const generateTokenizedString = (text, splits) => {
        return text.split('').reduce((acc, char, index) => {
            // 最後の文字ならそのまま追加
            if (index === text.length - 1) return acc + char;
            // 分割フラグがtrueならスペースを追加
            return acc + char + (splits[index] ? ' ' : '');
        }, '');
    };

    // JSONデータの生成
    const outputJson = useMemo(() => {
        return {
            ...INITIAL_DATA,
            ...attributes,
            tokenize: [
                {
                    original_text: generateTokenizedString(INITIAL_DATA.original_text, originalSplits),
                    furigana_text: generateTokenizedString(INITIAL_DATA.furigana_text, furiganaSplits),
                }
            ]
        };
    }, [attributes, originalSplits, furiganaSplits]);

    // 文字列トークナイザーUIコンポーネント
    const TokenizerRow = ({ label, text, splits, type }) => (
        <div className="mb-6">
            <div className="text-xs font-semibold text-gray-500 mb-2 uppercase tracking-wider flex items-center gap-2">
                <Type size={14} />
                {label}
            </div>
            <div className="flex flex-wrap items-center bg-gray-50 p-4 rounded-lg border border-gray-200 select-none">
                {text.split('').map((char, index) => (
                    <React.Fragment key={index}>
                        {/* 文字 */}
                        <div className="flex flex-col items-center">
                            <span className="text-xl font-medium text-gray-800 font-mono bg-white px-1 rounded shadow-sm border border-gray-100 min-w-[32px] text-center h-[40px] flex items-center justify-center">
                                {char}
                            </span>
                            {/* インデックス表示 (デバッグ用っぽく) */}
                            <span className="text-[10px] text-gray-300 mt-1">{index}</span>
                        </div>

                        {/* 文字間のクリッカブルエリア（スプリッター） */}
                        {index < text.length - 1 && (
                            <div
                                onClick={() => toggleSplit(index, type)}
                                className={`
                  group cursor-pointer relative h-[40px] flex items-center justify-center transition-all duration-200
                  ${splits[index] ? 'w-8 mx-1' : 'w-4 hover:w-6'}
                `}
                            >
                                {/* 縦線（視覚的要素） */}
                                <div
                                    className={`
                    w-1 h-full rounded-full transition-all duration-200
                    ${splits[index]
                                            ? 'bg-blue-500 shadow-md scale-y-110'
                                            : 'bg-gray-200 group-hover:bg-blue-300 group-hover:scale-y-105 h-2/3'
                                        }
                  `}
                                />

                                {/* ハサミアイコンなどの装飾（ホバー時） */}
                                {!splits[index] && (
                                    <div className="absolute opacity-0 group-hover:opacity-100 -top-4 text-blue-500 transition-opacity">
                                        <div className="w-1 h-1 bg-blue-500 rounded-full mb-0.5 mx-auto"></div>
                                    </div>
                                )}
                            </div>
                        )}
                    </React.Fragment>
                ))}
            </div>
        </div>
    );

    return (
        <div className="flex flex-col h-screen bg-gray-100 text-sm font-sans">
            {/* Header */}
            <header className="bg-white border-b border-gray-200 px-6 py-3 flex items-center justify-between shadow-sm z-10">
                <div className="flex items-center gap-2">
                    <div className="bg-blue-600 p-1.5 rounded text-white">
                        <GripHorizontal size={20} />
                    </div>
                    <h1 className="text-lg font-bold text-gray-800">Annotation Tool <span className="text-gray-400 font-normal ml-2">v0.9.2</span></h1>
                </div>
                <div className="flex items-center gap-3">
                    <button onClick={resetSplits} className="flex items-center gap-2 px-3 py-1.5 text-gray-600 hover:bg-gray-100 rounded transition-colors">
                        <RefreshCw size={16} />
                        <span>Reset Splits</span>
                    </button>
                    <button className="flex items-center gap-2 px-4 py-1.5 bg-blue-600 text-white rounded hover:bg-blue-700 shadow-sm transition-colors font-medium">
                        <Save size={16} />
                        <span>Save Output</span>
                    </button>
                </div>
            </header>

            <div className="flex flex-1 overflow-hidden">
                {/* Left Pane: Editor */}
                <div className="w-7/12 flex flex-col border-r border-gray-200 bg-white overflow-y-auto">
                    <div className="p-6 max-w-4xl mx-auto w-full">

                        {/* Meta Data Section */}
                        <section className="mb-8 p-4 bg-blue-50 rounded-lg border border-blue-100">
                            <h2 className="text-blue-800 font-bold mb-3 flex items-center gap-2">
                                <Hash size={16} />
                                Target Data
                            </h2>
                            <div className="grid grid-cols-2 gap-4">
                                <div className="bg-white p-3 rounded border border-blue-100">
                                    <span className="block text-xs text-gray-400 mb-1">Original Text</span>
                                    <div className="font-medium text-lg">{INITIAL_DATA.original_text}</div>
                                </div>
                                <div className="bg-white p-3 rounded border border-blue-100">
                                    <span className="block text-xs text-gray-400 mb-1">Furigana</span>
                                    <div className="font-medium text-lg">{INITIAL_DATA.furigana_text}</div>
                                </div>
                            </div>
                        </section>

                        {/* Attributes Form */}
                        <section className="mb-8">
                            <h2 className="text-gray-700 font-bold mb-4 flex items-center gap-2 border-b pb-2">
                                <Tag size={16} />
                                Attributes
                            </h2>
                            <div className="grid grid-cols-2 gap-6">
                                <div>
                                    <label className="block text-gray-600 mb-1.5 font-medium">Noun Type</label>
                                    <select
                                        className="w-full p-2 border border-gray-300 rounded focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                                        value={attributes.noun_type}
                                        onChange={(e) => setAttributes({ ...attributes, noun_type: e.target.value })}
                                    >
                                        {NOUN_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
                                    </select>
                                </div>
                                <div>
                                    <label className="block text-gray-600 mb-1.5 font-medium">Category</label>
                                    <select
                                        className="w-full p-2 border border-gray-300 rounded focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                                        value={attributes.category}
                                        onChange={(e) => setAttributes({ ...attributes, category: e.target.value })}
                                    >
                                        {CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
                                    </select>
                                </div>
                                <div>
                                    <label className="block text-gray-600 mb-1.5 font-medium">Sub Category</label>
                                    <select
                                        className="w-full p-2 border border-gray-300 rounded focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                                        value={attributes.subcategory}
                                        onChange={(e) => setAttributes({ ...attributes, subcategory: e.target.value })}
                                    >
                                        {SUBCATEGORIES.map(s => <option key={s} value={s}>{s}</option>)}
                                    </select>
                                </div>
                            </div>
                        </section>

                        {/* Tokenization UI */}
                        <section>
                            <h2 className="text-gray-700 font-bold mb-4 flex items-center gap-2 border-b pb-2">
                                <Layers size={16} />
                                Tokenization <span className="text-xs font-normal text-blue-600 bg-blue-50 px-2 py-0.5 rounded-full ml-2">Click gaps to split</span>
                            </h2>

                            <TokenizerRow
                                label="Original Text Segmentation"
                                text={INITIAL_DATA.original_text}
                                splits={originalSplits}
                                type="original"
                            />

                            <TokenizerRow
                                label="Furigana Segmentation"
                                text={INITIAL_DATA.furigana_text}
                                splits={furiganaSplits}
                                type="furigana"
                            />

                        </section>
                    </div>
                </div>

                {/* Right Pane: JSON Preview */}
                <div className="w-5/12 bg-gray-900 text-gray-300 flex flex-col border-l border-gray-800">
                    <div className="p-3 bg-gray-800 border-b border-gray-700 flex items-center justify-between">
                        <span className="font-mono text-xs font-bold text-gray-400">staging_sample.json</span>
                        <div className="flex gap-1.5">
                            <div className="w-3 h-3 rounded-full bg-red-500 opacity-50"></div>
                            <div className="w-3 h-3 rounded-full bg-yellow-500 opacity-50"></div>
                            <div className="w-3 h-3 rounded-full bg-green-500 opacity-50"></div>
                        </div>
                    </div>
                    <div className="flex-1 overflow-auto p-4 custom-scrollbar">
                        <pre className="font-mono text-sm leading-relaxed text-green-400">
                            {JSON.stringify(outputJson, null, 4)}
                        </pre>
                    </div>
                    <div className="p-2 text-xs text-center text-gray-600 border-t border-gray-800">
                        Real-time Preview
                    </div>
                </div>
            </div>
        </div>
    );
}