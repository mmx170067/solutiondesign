import { useState, useEffect } from 'react';
import axios from 'axios';
import { renderMarkdown } from '../utils/markdown.js';

interface Props {
  documentId: string; projectId: string; projectName: string; documents: any[];
  selectedNodeIds: string[]; outlineNodes: any[]; onSelectionChange: (ids: string[]) => void;
}

export default function ExportPanel({ documentId, projectId, projectName, documents, selectedNodeIds: propNodeIds, outlineNodes, onSelectionChange }: Props) {
  const [tab, setTab] = useState<'content' | 'prompt'>('content');
  const [contentMd, setContentMd] = useState('');
  const [promptText, setPromptText] = useState('');
  const [slides, setSlides] = useState<any[]>([]);
  const [copiedContent, setCopiedContent] = useState(false);
  const [copiedPrompt, setCopiedPrompt] = useState(false);
  const [copiedSlideIdx, setCopiedSlideIdx] = useState<number | null>(null);

  const activeDoc = documents.find(d => d.id === documentId);

  useEffect(() => {
    loadData();
  }, [documentId]);

  const loadData = async () => {
    try {
      const contentRes = await axios.get(`/api/stage/${documentId}/content/latest`);
      if (typeof contentRes.data.output === 'string') setContentMd(contentRes.data.output);
    } catch {}
    try {
      const promptRes = await axios.get(`/api/stage/${documentId}/prompts/latest`);
      const output = promptRes.data.output;
      if (output?.slides) setSlides(output.slides);
    } catch {}
    try {
      const spRes = await axios.get(`/api/chat/prompt/${activeDoc?.docType || ''}/prompts`);
      setPromptText(spRes.data.structuredPrompt || spRes.data.prompt || '');
    } catch {}
  };

  const flatNodes = outlineNodes;

  const filteredSlides = (() => {
    if (!slides.length) return [];
    if (propNodeIds.length === flatNodes.length) return slides;
    const selectedIds = new Set(propNodeIds);
    return slides.filter(s => selectedIds.has(s.nodeId));
  })();

  const filteredContent = () => {
    if (!contentMd || propNodeIds.length === flatNodes.length) return contentMd;
    const selectedIds = new Set(propNodeIds);
    const selectedTitles = flatNodes.filter(n => selectedIds.has(n.id)).map(n => n.title);
    const lines = contentMd.split('\n');
    const result: string[] = [];
    let inSelected = false;
    let currentDepth = 0;
    for (const line of lines) {
      const headerMatch = line.match(/^(#{2,3})\s+(.+)/);
      if (headerMatch) {
        const depth = headerMatch[1].length;
        const title = headerMatch[2].trim();
        if (selectedTitles.some(t => title.includes(t) || t.includes(title))) {
          inSelected = true;
          currentDepth = depth;
        } else if (inSelected && depth <= currentDepth) {
          inSelected = false;
        }
      }
      if (inSelected) result.push(line);
    }
    return result.join('\n');
  };

  const copyText = async (text: string, type: 'content' | 'prompt') => {
    try {
      await navigator.clipboard.writeText(text);
      if (type === 'content') { setCopiedContent(true); setTimeout(() => setCopiedContent(false), 2000); }
      else { setCopiedPrompt(true); setTimeout(() => setCopiedPrompt(false), 2000); }
    } catch {}
  };

  const renderMarkdownLocal = (text: string) => renderMarkdown(text, {
    preClass: 'bg-gray-100 p-3 rounded text-sm overflow-auto my-2',
    codeClass: 'bg-gray-100 px-1 rounded text-xs',
    headingBase: 'font-semibold mt-3 mb-1',
    liMargin: 'ml-5',
    pClass: 'my-1.5',
  });

  return (
    <div className="flex flex-col h-full">
      <div className="px-4 py-3 border-b border-gray-200 shrink-0">
        <h3 className="text-sm font-semibold text-gray-800 m-0">输出</h3>
      </div>

      <div className="flex border-b border-gray-200 shrink-0">
        <button onClick={() => setTab('content')}
          className={`flex-1 py-2 text-sm border-b-2 cursor-pointer ${
            tab === 'content' ? 'border-blue-600 text-blue-600 font-medium' : 'border-transparent text-gray-500 hover:text-gray-700'
          }`}
        >输出文本</button>
        <button onClick={() => setTab('prompt')}
          className={`flex-1 py-2 text-sm border-b-2 cursor-pointer ${
            tab === 'prompt' ? 'border-blue-600 text-blue-600 font-medium' : 'border-transparent text-gray-500 hover:text-gray-700'
          }`}
        >生成提示词</button>
      </div>

      <div className="flex-1 overflow-auto p-4">
        {tab === 'content' && (
          <div>
            {outlineNodes.length > 0 && (
              <div className="mb-3 border border-gray-200 rounded-lg bg-gray-50 p-2.5">
                <div className="flex items-center justify-between mb-1">
                  <span className="text-xs font-medium text-gray-600">章节筛选</span>
                  <span className="text-xs text-gray-400">{propNodeIds.length}/{outlineNodes.length} 已选</span>
                </div>
                <div className="max-h-32 overflow-y-auto space-y-0.5">
                  {flatNodes.map(n => (
                    <label key={n.id} className="flex items-center gap-1.5 rounded px-1 py-0.5 opacity-70">
                      <input type="checkbox" checked={propNodeIds.includes(n.id)} disabled className="w-3 h-3 accent-blue-600" />
                      <span className="text-xs text-gray-700 truncate">{n.title}</span>
                    </label>
                  ))}
                </div>
              </div>
            )}
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs text-gray-400">文档正文内容</span>
              {contentMd && (
                <button onClick={() => copyText(filteredContent() || '', 'content')}
                  className="text-xs px-3 py-1.5 bg-white border border-gray-200 rounded cursor-pointer hover:bg-gray-50 text-gray-600"
                >{copiedContent ? '✓ 已复制' : '📋 复制全文'}</button>
              )}
            </div>
            {contentMd ? (
              <div className="bg-white rounded-lg border border-gray-200 p-4 prose prose-sm max-w-none text-gray-800 leading-relaxed" dangerouslySetInnerHTML={{ __html: renderMarkdownLocal(filteredContent() || '') }} />
            ) : (
              <div className="text-center text-gray-300 mt-16 text-sm">
                <p className="text-2xl mb-2">📝</p>
                <p>暂无内容</p>
                <p className="text-xs text-gray-400 mt-1">先完成内容阶段生成</p>
              </div>
            )}
          </div>
        )}

        {tab === 'prompt' && (
          <div>
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs text-gray-400">
                {slides.length > 0 && flatNodes.length > 0
                  ? `本次内容生成的提示词（显示 ${filteredSlides.length}/${slides.length} 张幻灯片，${propNodeIds.length} 个章节）`
                  : '本次内容生成的提示词'}
              </span>
              {filteredSlides.length > 0 && (
                <button onClick={() => copyText(JSON.stringify(filteredSlides, null, 2), 'prompt')}
                  className="text-xs px-3 py-1.5 bg-white border border-gray-200 rounded cursor-pointer hover:bg-gray-50 text-gray-600"
                >{copiedPrompt ? '✓ 已复制' : '📋 复制全部'}</button>
              )}
            </div>
            {filteredSlides.length > 0 ? (
              <div className="space-y-3 max-h-full overflow-y-auto">
                {filteredSlides.map((slide, i) => {
                  const useElements = slide.elements?.length > 0;
                  return (
                  <div key={i} className="bg-white rounded-lg border border-gray-200 p-3">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-xs font-semibold text-blue-600">Slide {i + 1}</span>
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs px-1.5 py-0.5 bg-gray-100 rounded text-gray-500">{slide.layout}</span>
                        <button onClick={() => {
                          const text = JSON.stringify(slide, null, 2);
                          navigator.clipboard.writeText(text).then(() => {
                            setCopiedSlideIdx(i);
                            setTimeout(() => setCopiedSlideIdx(null), 1500);
                          }).catch(() => {});
                        }}
                          className="text-xs px-2 py-0.5 bg-white border border-gray-200 rounded cursor-pointer hover:bg-gray-50 text-gray-500"
                        >{copiedSlideIdx === i ? '✓' : '📋 复制'}</button>
                      </div>
                    </div>
                    <h4 className="text-sm font-semibold text-gray-800 mb-0.5">{slide.title}</h4>
                    {slide.subtitle && <p className="text-xs text-gray-500 mb-2">{slide.subtitle}</p>}

                    {/* Background info */}
                    {slide.background && (
                      <div className="mb-2 flex flex-wrap gap-1 text-2xs text-gray-400">
                        <span className="px-1 py-0.5 bg-gray-100 rounded">{slide.background.type}</span>
                        {slide.background.color && <span className="px-1 py-0.5 bg-gray-100 rounded" style={{ borderLeft: `3px solid ${slide.background.color}` }}>{slide.background.color}</span>}
                        {slide.background.imagePrompt && <span className="px-1 py-0.5 bg-gray-100 rounded">🖼 {slide.background.imagePrompt.substring(0, 30)}...</span>}
                      </div>
                    )}

                    {/* Elements (new format) */}
                    {useElements && slide.elements.map((el: any, j: number) => (
                      <div key={j} className="mb-1.5 last:mb-0 border-l-2 border-gray-100 pl-2">
                        <div className="flex items-center gap-1 flex-wrap">
                          <span className="text-2xs px-1 py-0.5 bg-gray-100 rounded font-mono">{el.type}</span>
                          {el.position && <span className="text-2xs text-gray-400">[{el.position}]</span>}
                          {el.style?.fontSize && <span className="text-2xs text-gray-400">{el.style.fontSize}px</span>}
                          {el.style?.color && <span className="text-2xs" style={{ color: el.style.color }}>●</span>}
                          {el.style?.fontWeight && <span className="text-2xs text-gray-400">{el.style.fontWeight}</span>}
                        </div>
                        {el.content && <p className="text-xs text-gray-600 mt-0.5">{el.content}</p>}
                        {el.type === 'bullet_list' && el.items && (
                          <ul className="list-disc ml-4 text-xs text-gray-600 mt-0.5">
                            {el.items.map((item: string, k: number) => <li key={k}>{item}</li>)}
                          </ul>
                        )}
                        {el.imagePrompt && (
                          <p className="text-2xs text-indigo-500 mt-0.5">🖼 生图: {el.imagePrompt}{el.aspectRatio ? ` (${el.aspectRatio})` : ''}</p>
                        )}
                        {el.chartType && (
                          <p className="text-2xs text-blue-500 mt-0.5">📊 图表: {el.chartType}</p>
                        )}
                      </div>
                    ))}

                    {/* Fallback to legacy sections */}
                    {!useElements && slide.sections?.map((sec: any, j: number) => (
                      <div key={j} className="mb-1.5 last:mb-0">
                        {sec.heading && <p className="text-xs font-medium text-gray-700">{sec.heading}</p>}
                        <p className="text-xs text-gray-600 whitespace-pre-wrap">{sec.content}</p>
                      </div>
                    ))}

                    {/* imageGenerationPrompt */}
                    {slide.imageGenerationPrompt && (
                      <div className="mt-2 pt-2 border-t border-dashed border-gray-200">
                        <span className="text-2xs text-indigo-400">整页生图: {slide.imageGenerationPrompt}</span>
                      </div>
                    )}

                    {slide.speakerNotes && (
                      <div className="mt-2 pt-2 border-t border-dashed border-gray-200">
                        <span className="text-xs text-gray-400">备注: </span>
                        <span className="text-xs text-gray-500">{slide.speakerNotes}</span>
                      </div>
                    )}
                    {slide.visualDescription && (
                      <div className="mt-2 pt-2 border-t border-dashed border-gray-200">
                        <span className="text-xs text-gray-400">视觉: </span>
                        <span className="text-xs text-gray-500">
                          {slide.visualDescription.layout?.imagePosition && `${slide.visualDescription.layout.imagePosition} · `}
                          {slide.visualDescription.layout?.arrangement}
                          {slide.visualDescription.colorScheme?.background && ` | 配色: ${slide.visualDescription.colorScheme.background}`}
                        </span>
                      </div>
                    )}
                  </div>
                  );
                })}
              </div>
            ) : (
              <div>
                <pre className="bg-gray-50 rounded-lg border border-gray-200 p-4 text-xs whitespace-pre-wrap leading-relaxed text-gray-700 max-h-full">
                  {promptText || '暂无提示词数据'}
                </pre>
              </div>
            )}
          </div>
        )}
      </div>

      {contentMd && (
        <div className="px-4 py-3 border-t border-gray-200 flex gap-2 shrink-0">
          <a href={`/api/render/md/${documentId}`} download
            className="flex-1 py-2 text-center text-sm bg-white border border-gray-300 rounded-lg cursor-pointer no-underline text-gray-700 hover:bg-gray-50"
          >下载 Markdown</a>
          {documents.length > 1 && (
            <a href={`/api/render/md-project/${projectId}`} download
              className="flex-1 py-2 text-center text-sm bg-white border border-gray-300 rounded-lg cursor-pointer no-underline text-gray-700 hover:bg-gray-50"
            >下载全部文档</a>
          )}
        </div>
      )}

      {activeDoc && (
        <div className="px-4 py-2 text-xs text-gray-400 border-t border-gray-100 shrink-0">
          当前文档: {activeDoc.title}
        </div>
      )}
    </div>
  );
}
