import { useState } from 'react';

interface Props {
  slides: any[];
  currentIdx: number;
  onSelect: (idx: number) => void;
  onAdd: () => void;
  onDelete: (idx: number) => void;
  onMove: (from: number, to: number) => void;
  getSlideImage: (slideIndex: number, elementIndex: number | null) => any;
}

const LAYOUT_ICONS: Record<string, string> = {
  title_only: 'T', title_content: '◻', two_column: '⬜⬜',
  comparison: '⇄', data_chart: '📊', quote: '❝', timeline: '📅', section_header: '◇',
};

export default function SlideListPanel({ slides, currentIdx, onSelect, onAdd, onDelete, onMove, getSlideImage }: Props) {
  const [collapsed, setCollapsed] = useState(false);

  return (
    <div className="flex flex-col h-full">
      <div className="flex items-center justify-between px-3 py-2 border-b border-gray-200">
        <span className="text-xs font-semibold text-gray-500 uppercase tracking-wide">幻灯片</span>
        <div className="flex items-center gap-1">
          <button onClick={onAdd}
            className="w-5 h-5 flex items-center justify-center bg-blue-600 text-white rounded text-xs border-none cursor-pointer hover:bg-blue-700"
            title="新建幻灯片"
          >+</button>
          <button onClick={() => setCollapsed(!collapsed)}
            className="bg-none border-none cursor-pointer text-xs text-gray-400 p-0.5"
          >{collapsed ? '▶' : '▼'}</button>
        </div>
      </div>
      {!collapsed && (
        <div className="flex-1 overflow-y-auto p-1.5 space-y-1">
          {slides.map((slide, i) => {
            const img = getSlideImage(i, null);
            return (
              <div key={i}
                onClick={() => onSelect(i)}
                className={`flex items-center gap-2 px-2 py-1.5 rounded cursor-pointer text-xs transition-colors group ${
                  i === currentIdx ? 'bg-blue-100 text-blue-700' : 'hover:bg-gray-100 text-gray-700'
                }`}
              >
                {/* 缩略图 */}
                <div className="w-10 h-7 rounded border border-gray-200 overflow-hidden bg-gray-50 shrink-0 flex items-center justify-center">
                  {img ? (
                    <img src={`data:image/png;base64,${img.imageBase64}`} alt="" className="w-full h-full object-cover" />
                  ) : (
                    <span className="text-gray-300 text-2xs">{LAYOUT_ICONS[slide.layout] || '◻'}</span>
                  )}
                </div>
                {/* 标题 */}
                <span className="flex-1 truncate font-medium">{slide.title || `幻灯片 ${i + 1}`}</span>
                {/* 移动按钮 */}
                <div className="flex flex-col gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity">
                  <button onClick={e => { e.stopPropagation(); onMove(i, i - 1); }}
                    disabled={i === 0}
                    className="bg-none border-none cursor-pointer text-gray-400 hover:text-gray-700 leading-none text-2xs disabled:opacity-20"
                  >▲</button>
                  <button onClick={e => { e.stopPropagation(); onMove(i, i + 1); }}
                    disabled={i === slides.length - 1}
                    className="bg-none border-none cursor-pointer text-gray-400 hover:text-gray-700 leading-none text-2xs disabled:opacity-20"
                  >▼</button>
                </div>
                {/* 删除 */}
                <button onClick={e => { e.stopPropagation(); if (confirm('确定删除？')) onDelete(i); }}
                  className="opacity-0 group-hover:opacity-100 bg-none border-none cursor-pointer text-gray-300 hover:text-red-500 text-xs transition-opacity"
                >✕</button>
              </div>
            );
          })}
          {slides.length === 0 && (
            <p className="text-center text-gray-300 text-xs py-6">暂无幻灯片</p>
          )}
        </div>
      )}
    </div>
  );
}
