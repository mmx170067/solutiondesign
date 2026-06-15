interface Props {
  element: any;
  index: number;
  onChange: (updates: Partial<any>) => void;
  onDelete: () => void;
  onGenerateElementImage?: (elementIndex: number) => void;
  generating?: boolean;
}

export default function ElementEditor({ element, index, onChange, onDelete, onGenerateElementImage, generating }: Props) {
  return (
    <div className="space-y-2 text-xs">
      <div className="flex items-center justify-between">
        <span className="font-medium text-gray-500">元素 #{index + 1}</span>
        <div className="flex items-center gap-1">
          {element.type === 'image' && onGenerateElementImage && (
            <button onClick={() => onGenerateElementImage(index)}
              disabled={generating || !element.imagePrompt}
              className={`px-2 py-0.5 text-2xs rounded border-none cursor-pointer ${
                generating ? 'bg-gray-200 text-gray-400 cursor-not-allowed' : 'bg-indigo-50 text-indigo-600 hover:bg-indigo-100'
              }`}
            >{generating ? '生成中...' : '🎨 生成'}</button>
          )}
          <button onClick={onDelete}
            className="px-2 py-0.5 bg-red-50 text-red-500 rounded border border-red-200 cursor-pointer hover:bg-red-100"
          >删除</button>
        </div>
      </div>

      {/* 类型 */}
      <div className="flex items-center gap-2">
        <span className="text-gray-400 w-12">类型</span>
        <span className="px-1.5 py-0.5 bg-gray-100 rounded text-gray-600 font-mono">{element.type}</span>
      </div>

      {/* content */}
      {['title', 'subtitle', 'text', 'callout'].includes(element.type) && (
        <div>
          <span className="text-gray-400 block mb-0.5">内容</span>
          <textarea value={element.content || ''} onChange={e => onChange({ content: e.target.value })}
            rows={2}
            className="w-full px-2 py-1 border border-gray-200 rounded outline-none text-xs resize-vertical"
          />
        </div>
      )}

      {/* items (bullet_list) */}
      {element.type === 'bullet_list' && (
        <div>
          <span className="text-gray-400 block mb-0.5">列表项（每行一项）</span>
          <textarea
            value={(element.items || []).join('\n')}
            onChange={e => onChange({ items: e.target.value.split('\n').filter(Boolean) })}
            rows={3}
            className="w-full px-2 py-1 border border-gray-200 rounded outline-none text-xs resize-vertical"
          />
        </div>
      )}

      {/* 表格编辑 */}
      {element.type === 'table' && (
        <div>
          <span className="text-gray-400 block mb-0.5">表头（逗号分隔）</span>
          <input value={(element.headers || []).join(', ')} onChange={e => onChange({ headers: e.target.value.split(',').map((s: string) => s.trim()).filter(Boolean) })}
            className="w-full px-2 py-1 border border-gray-200 rounded outline-none text-xs mb-1"
          />
          <span className="text-gray-400 block mb-0.5">数据行（每行逗号分隔）</span>
          <textarea
            value={(element.rows || []).map((r: string[]) => r.join(', ')).join('\n')}
            onChange={e => onChange({ rows: e.target.value.split('\n').filter(Boolean).map(line => line.split(',').map((s: string) => s.trim())) })}
            rows={3}
            className="w-full px-2 py-1 border border-gray-200 rounded outline-none text-xs resize-vertical"
          />
        </div>
      )}

      {/* imagePrompt + 图片预览 */}
      {element.type === 'image' && (
        <>
          {element.imageBase64 && (
            <div>
              <span className="text-gray-400 block mb-0.5">已生成图片</span>
              <div className="relative inline-block">
                <img src={`data:image/png;base64,${element.imageBase64}`} alt="" className="max-h-24 rounded border border-gray-200" />
                <button onClick={() => onChange({ imageBase64: undefined })}
                  className="absolute top-0.5 right-0.5 w-4 h-4 bg-red-500 text-white rounded-full text-2xs border-none cursor-pointer flex items-center justify-center"
                >✕</button>
              </div>
            </div>
          )}
          <div>
            <span className="text-gray-400 block mb-0.5">生图提示词</span>
            <textarea value={element.imagePrompt || ''} onChange={e => onChange({ imagePrompt: e.target.value })}
              rows={2}
              className="w-full px-2 py-1 border border-gray-200 rounded outline-none text-xs resize-vertical"
              placeholder="描述图片画面内容，文字用双引号标记、简体中文、免费字体..."
            />
          </div>
          <div className="flex items-center gap-2">
            <span className="text-gray-400">宽高比</span>
            <select value={element.aspectRatio || '16:9'} onChange={e => onChange({ aspectRatio: e.target.value })}
              className="px-2 py-1 border border-gray-200 rounded outline-none bg-white text-xs"
            >
              <option value="16:9">16:9</option>
              <option value="4:3">4:3</option>
              <option value="1:1">1:1</option>
              <option value="3:2">3:2</option>
            </select>
          </div>
        </>
      )}

      {/* chartType */}
      {element.type === 'chart' && (
        <div className="flex items-center gap-2">
          <span className="text-gray-400">图表类型</span>
          <select value={element.chartType || 'bar'} onChange={e => onChange({ chartType: e.target.value })}
            className="px-2 py-1 border border-gray-200 rounded outline-none bg-white text-xs"
          >
            <option value="bar">柱状图</option>
            <option value="line">折线图</option>
            <option value="pie">饼图</option>
            <option value="area">面积图</option>
          </select>
          <input value={element.content || ''} onChange={e => onChange({ content: e.target.value })}
            placeholder="标题"
            className="flex-1 px-2 py-1 border border-gray-200 rounded outline-none text-xs"
          />
        </div>
      )}

      {/* 位置 */}
      {element.type !== 'divider' && (
        <div className="flex items-center gap-2">
          <span className="text-gray-400">位置</span>
          <select value={element.position || 'full'} onChange={e => onChange({ position: e.target.value })}
            className="px-2 py-1 border border-gray-200 rounded outline-none bg-white text-xs"
          >
            <option value="full">通栏</option>
            <option value="left">左侧</option>
            <option value="right">右侧</option>
            <option value="center">居中</option>
            <option value="top">顶部</option>
            <option value="bottom">底部</option>
          </select>
        </div>
      )}
    </div>
  );
}
