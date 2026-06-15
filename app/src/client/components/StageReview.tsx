import { useState, useEffect } from 'react';
import axios from 'axios';
import { STAGES } from '@solutiondesign/shared';

const LABELS: Record<string, string> = {
  ideation: '构思', outline: '大纲', content: '内容', prompts: '幻灯片',
};

interface Props { documentId: string; selectedNodeIds?: string[]; outlineNodes?: any[] }

export default function StageReview({ documentId, selectedNodeIds, outlineNodes }: Props) {
  const [stageData, setStageData] = useState<Record<string, any[]>>({});
  const [selected, setSelected] = useState<string | null>(null);
  const [refineInput, setRefineInput] = useState('');
  const [refining, setRefining] = useState(false);
  const [regenerating, setRegenerating] = useState(false);
  const [rollingBack, setRollingBack] = useState<number | null>(null);
  const [deletingVersion, setDeletingVersion] = useState<number | null>(null);
  const [refineError, setRefineError] = useState('');
  const [generatedImages, setGeneratedImages] = useState<Record<string, any[]>>({});

  useEffect(() => { loadStages(); loadImages(); }, [documentId]);

  const loadImages = async () => {
    try {
      const res = await axios.get(`/api/image/list/${documentId}`);
      const grouped: Record<string, any[]> = {};
      for (const img of res.data.images) {
        const key = `${img.slideIndex}_${img.elementIndex ?? 'full'}`;
        if (!grouped[key]) grouped[key] = [];
        grouped[key].push(img);
      }
      setGeneratedImages(grouped);
    } catch {}
  };

  const loadStages = async () => {
    try {
      const res = await axios.get(`/api/stage/${documentId}`);
      setStageData(res.data.stages || {});
    } catch {}
  };

  const selectedVersions = selected ? (stageData[selected] || []) : [];
  const currentVersion = selectedVersions.length > 0 ? selectedVersions[selectedVersions.length - 1] : null;

  const handleRegenerate = async () => {
    if (!selected || regenerating) return;
    setRegenerating(true);
    try {
      await axios.post(`/api/stage/${documentId}/${selected}/regenerate`);
      await loadStages();
    } catch (e: any) {
      setRefineError(e.response?.data?.error || e.message);
    }
    setRegenerating(false);
  };

  const handleRollback = async (version: number) => {
    if (!selected || rollingBack !== null) return;
    setRollingBack(version);
    try {
      await axios.post(`/api/stage/${documentId}/${selected}/rollback/${version}`);
      await loadStages();
    } catch (e: any) {
      setRefineError(e.response?.data?.error || e.message);
    }
    setRollingBack(null);
  };

  const handleDeleteVersion = async (version: number) => {
    if (!selected || deletingVersion !== null) return;
    setDeletingVersion(version);
    try {
      await axios.delete(`/api/stage/${documentId}/${selected}/version/${version}`);
      await loadStages();
    } catch {}
    setDeletingVersion(null);
  };

  const handleRefine = async () => {
    if (!selected || !refineInput.trim()) return;
    setRefining(true);
    setRefineError('');
    try {
      await axios.post(`/api/stage/${documentId}/${selected}/refine`, { userInput: refineInput });
      await loadStages();
      setRefineInput('');
    } catch (e: any) {
      setRefineError(e.response?.data?.error || e.message);
    }
    setRefining(false);
  };

  const nonExportStages = STAGES.filter(s => s !== 'export');
  const hasAny = nonExportStages.some(s => (stageData[s]?.length || 0) > 0);

  if (!hasAny) {
    return (
      <div className="p-4">
        <p className="text-gray-400 text-sm">暂无阶段输出，请先完成各阶段生成</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full">
      <div className="flex gap-1 p-2 border-b border-gray-200 shrink-0 overflow-x-auto">
        {nonExportStages.map(stage => {
          const has = (stageData[stage]?.length || 0) > 0;
          return (
            <button
              key={stage}
              onClick={() => has && setSelected(stage)}
              disabled={!has}
              className={`px-2.5 py-1 rounded text-xs border-none whitespace-nowrap ${
                selected === stage ? 'bg-blue-600 text-white font-semibold' :
                has ? 'bg-blue-50 text-blue-600 cursor-pointer' : 'bg-gray-100 text-gray-300 cursor-default'
              }`}
            >{LABELS[stage] || stage}</button>
          );
        })}
      </div>

      <div className="flex-1 overflow-auto p-3">
        {currentVersion ? (
          <>
            {/* 版本时间线 */}
            <div className="flex items-center gap-1.5 mb-3 pb-2 border-b border-gray-100 overflow-x-auto">
              <span className="text-2xs text-gray-400 mr-1 shrink-0 font-medium">版本历史</span>
              {selectedVersions.map((v: any) => {
                const isCurrent = v.version === currentVersion.version;
                return (
                  <div
                    key={v.version}
                    className={`flex items-center gap-1 px-2 py-0.5 rounded text-2xs whitespace-nowrap border ${
                      isCurrent
                        ? 'bg-blue-50 border-blue-300 text-blue-700 font-semibold shadow-sm'
                        : 'bg-white border-gray-200 text-gray-500'
                    }`}
                  >
                    <span className={`w-4 h-4 flex items-center justify-center rounded-full text-2xs font-bold ${
                      isCurrent ? 'bg-blue-600 text-white' : 'bg-gray-200 text-gray-500'
                    }`}>{v.version}</span>
                    <span className="text-gray-400 ml-0.5">{new Date(v.createdAt).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })}</span>
                    {!isCurrent && (
                      <button
                        onClick={() => handleRollback(v.version)}
                        disabled={rollingBack !== null}
                        className="ml-1 px-1.5 py-0.5 bg-none border border-gray-200 rounded cursor-pointer hover:bg-blue-50 text-gray-400 hover:text-blue-600 text-2xs"
                        title="回退到此版本"
                      >{rollingBack === v.version ? '...' : '↩ 回退'}</button>
                    )}
                    {isCurrent && <span className="text-2xs text-blue-500 ml-0.5 font-medium">当前</span>}
                    <button
                      onClick={() => handleDeleteVersion(v.version)}
                      disabled={deletingVersion !== null}
                      className="ml-0.5 px-1 py-0.5 bg-none border border-gray-200 rounded cursor-pointer hover:bg-red-50 text-gray-300 hover:text-red-500 text-2xs"
                      title="删除此版本"
                    >{deletingVersion === v.version ? '...' : '✕'}</button>
                  </div>
                );
              })}
            </div>

            {/* 输出内容 */}
            <div className="mb-3">
              <OutputView output={currentVersion.output} stage={selected!} selectedNodeIds={selectedNodeIds} outlineNodes={outlineNodes} generatedImages={generatedImages} />
            </div>

            {/* 重新生成 */}
            <button
              onClick={handleRegenerate}
              disabled={regenerating}
              className={`w-full mb-3 py-1.5 rounded text-xs border-none cursor-pointer ${
                regenerating
                  ? 'bg-gray-200 text-gray-400 cursor-not-allowed'
                  : 'bg-orange-50 text-orange-600 border border-orange-200 hover:bg-orange-100'
              }`}
            >{regenerating ? '生成中...' : '🔄 重新生成'}</button>

            {/* 精确修正 */}
            <div className="pt-3 border-t border-gray-200">
              <p className="text-xs font-medium text-gray-700 mb-2">精确修正</p>
              <textarea value={refineInput} onChange={e => setRefineInput(e.target.value)}
                placeholder="描述具体修改要求..."
                className="w-full px-2.5 py-2 border border-gray-300 rounded text-xs outline-none resize-vertical min-h-[50px] box-border"
              />
              {refineError && <p className="text-xs text-red-500 mt-1">{refineError}</p>}
              <button onClick={handleRefine} disabled={refining || !refineInput.trim()}
                className={`mt-2 px-4 py-1.5 rounded text-xs border-none cursor-pointer ${
                  refining ? 'bg-gray-300 text-gray-500 cursor-not-allowed' : 'bg-blue-600 text-white hover:bg-blue-700'
                }`}
              >{refining ? '修正中...' : '提交修正'}</button>
            </div>
          </>
        ) : (
          selected ? (
            <p className="text-gray-400 text-xs text-center mt-10">该阶段暂无输出</p>
          ) : (
            <p className="text-gray-400 text-xs text-center mt-10">点击上方阶段查看输出</p>
          )
        )}
      </div>
    </div>
  );
}

function renderExpertAdvice(advice: any) {
  if (typeof advice === 'string') return <blockquote className="border-l-2 border-blue-300 pl-2 my-2 text-gray-600 text-xs">{advice}</blockquote>;
  if (!Array.isArray(advice)) return null;
  return (
    <div className="my-2 space-y-1">
      {advice.map((a: any, i: number) => (
        <blockquote key={i} className="border-l-2 border-blue-300 pl-2 text-gray-600 text-xs">
          <span className="font-medium text-blue-700">[{a.role || '专家'}]</span> {a.advice}
          {a.priority === 'high' && <span className="ml-1 text-red-500">★</span>}
          {a.priority === 'medium' && <span className="ml-1 text-yellow-500">●</span>}
          {a.priority === 'low' && <span className="ml-1 text-gray-400">○</span>}
        </blockquote>
      ))}
    </div>
  );
}

function OutputView({ output, stage, selectedNodeIds, outlineNodes, generatedImages }: { output: any; stage: string; selectedNodeIds?: string[]; outlineNodes?: any[]; generatedImages?: Record<string, any[]> }) {
  if (!output) return <p className="text-gray-400 text-sm">无数据</p>;

  if (stage === 'ideation') {
    return (
      <div className="text-sm leading-relaxed">
        {output.title && <p><strong>标题:</strong> {output.title}</p>}
        {output.audience && <p><strong>受众:</strong> {output.audience}</p>}
        {output.objectives && <p><strong>目标:</strong> {output.objectives.join('、')}</p>}
        {output.painPoints && <p><strong>痛点:</strong> {output.painPoints.join('; ')}</p>}
        {output.deliverables && <p><strong>交付物:</strong> {output.deliverables.join('、')}</p>}
        {output.expertAdvice && renderExpertAdvice(output.expertAdvice)}
      </div>
    );
  }

  if (stage === 'outline') {
    const chapters = (output.chapters || []).filter((ch: any) => !selectedNodeIds?.length || selectedNodeIds.includes(ch.id));
    return (
      <div>
        {output.name && <h4 className="text-sm font-semibold text-gray-700 mb-1">{output.name}</h4>}
        {output.overview && <p className="text-xs text-gray-500 mb-3">{output.overview}</p>}
        {chapters.map((ch: any) => (
          <div key={ch.id} className="mb-1 py-1">
            <span className="text-sm">{ch.title}</span>
            {ch.coreArgument && <p className="text-xs text-gray-500 ml-2 mt-0.5">{ch.coreArgument}</p>}
          </div>
        ))}
      </div>
    );
  }

  if (stage === 'content') {
    const md = typeof output === 'string' ? output : '';
    return (
      <div className="prose prose-sm max-w-none text-gray-800 leading-relaxed whitespace-pre-wrap">
        {md || <span className="text-gray-400">无内容</span>}
      </div>
    );
  }

  if (stage === 'prompts') {
    const slides = (output.slides || []).filter((s: any) => !selectedNodeIds?.length || !s.nodeId || selectedNodeIds.includes(s.nodeId));
    const layoutLabels: Record<string, string> = {
      title_only: '标题页', title_content: '图文', two_column: '双栏',
      comparison: '对比', data_chart: '数据图', quote: '引用', timeline: '时间线', section_header: '章节分隔',
    };

    const renderElement = (el: any, j: number, slideIdx: number) => {
      const findElementKey = () => {
        const slide = slides[slideIdx];
        if (!slide?.elements) return null;
        const idx = slide.elements.indexOf(el);
        if (idx < 0) return null;
        const key = `${slideIdx}_${idx}`;
        return generatedImages?.[key]?.[generatedImages[key]?.length - 1] || null;
      };
      const elemImg = findElementKey();
      return (
      <div key={j} className="text-sm mb-1.5">
        {(el.type === 'title' || el.type === 'subtitle') && (
          <p className={el.type === 'title' ? 'font-semibold' : ''} style={el.style ? { fontSize: el.style.fontSize, color: el.style.color, fontWeight: el.style.fontWeight, textAlign: el.style.alignment } as React.CSSProperties : undefined}>
            {el.content}
          </p>
        )}
        {el.type === 'text' && (
          <p className="text-gray-700 leading-relaxed" style={el.style ? { fontSize: el.style.fontSize, color: el.style.color, textAlign: el.style.alignment } as React.CSSProperties : undefined}>
            {el.content}
          </p>
        )}
        {el.type === 'bullet_list' && (
          <ul className="list-disc ml-5 space-y-1 text-gray-700">
            {(el.items || []).map((item: string, k: number) => <li key={k}>{item}</li>)}
          </ul>
        )}
        {el.type === 'table' && (
          <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
            {el.headers && <div className="flex bg-gray-50 border-b border-gray-200">{(el.headers).map((h: string, k: number) => <span key={k} className="flex-1 px-3 py-1.5 text-xs font-semibold text-gray-600">{h}</span>)}</div>}
            {(el.rows || []).map((row: string[], k: number) => (
              <div key={k} className={`flex ${k % 2 === 0 ? 'bg-white' : 'bg-gray-50/50'}`}>
                {(row).map((c: string, l: number) => <span key={l} className="flex-1 px-3 py-1.5 text-xs text-gray-700">{c}</span>)}
              </div>
            ))}
          </div>
        )}
        {el.type === 'image' && (
          <div className="flex items-center gap-3 px-4 py-3 bg-gray-50 rounded-lg border border-dashed border-gray-300 text-gray-400">
            {elemImg?.imageBase64 ? (
              <img src={`data:image/png;base64,${elemImg.imageBase64}`} alt="" className="max-h-32 rounded" />
            ) : (
              <>
                <svg className="w-5 h-5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                </svg>
                <span className="italic text-sm">{el.imagePrompt || '图片占位'}</span>
              </>
            )}
            {el.aspectRatio && <span className="text-2xs text-gray-300 ml-auto">({el.aspectRatio})</span>}
          </div>
        )}
        {el.type === 'chart' && (
          <div className="flex items-center gap-3 px-4 py-3 bg-blue-50 rounded-lg border border-dashed border-blue-200 text-blue-600">
            <svg className="w-5 h-5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
            </svg>
            <span className="text-sm">{el.chartType?.toUpperCase() || '图表'}</span>
            <span className="text-xs text-blue-400 ml-1">数据</span>
          </div>
        )}
        {el.imagePrompt && el.type !== 'image' && (
          <span className="text-2xs text-gray-400 italic ml-1">生图: {el.imagePrompt.substring(0, 40)}...</span>
        )}
        {el.position && (
          <span className="text-2xs text-gray-300 ml-1">[{el.position}]</span>
        )}
      </div>
    );
    };

    const renderSec = (sec: any, j: number) => (
      <div key={j} className="text-sm">
        {sec.type === 'text' && <p className="text-gray-700 leading-relaxed">{sec.content}</p>}
        {sec.type === 'bullet_list' && (
          <ul className="list-disc ml-5 space-y-1 text-gray-700">
            {(sec.items || []).map((item: string, k: number) => <li key={k}>{item}</li>)}
          </ul>
        )}
        {sec.type === 'data' && (
          <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
            {sec.headers && <div className="flex bg-gray-50 border-b border-gray-200">{(sec.headers).map((h: string, k: number) => <span key={k} className="flex-1 px-3 py-1.5 text-xs font-semibold text-gray-600">{h}</span>)}</div>}
            {(sec.rows || []).map((row: string[], k: number) => (
              <div key={k} className={`flex ${k % 2 === 0 ? 'bg-white' : 'bg-gray-50/50'}`}>
                {(row).map((c: string, l: number) => <span key={l} className="flex-1 px-3 py-1.5 text-xs text-gray-700">{c}</span>)}
              </div>
            ))}
          </div>
        )}
        {sec.type === 'visual' && (
          <div className="flex items-center gap-3 px-4 py-3 bg-gray-50 rounded-lg border border-dashed border-gray-300 text-gray-400">
            <svg className="w-5 h-5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
            </svg>
            <span className="italic text-sm">{sec.description || '视觉元素示意'}</span>
          </div>
        )}
        {sec.type === 'quote' && (
          <blockquote className="border-l-4 border-blue-400 pl-4 py-2 bg-blue-50/50 rounded-r-lg">
            <p className="text-gray-700 italic leading-relaxed">{sec.content}</p>
            {sec.source && <cite className="text-xs text-gray-400 mt-1 block">— {sec.source}</cite>}
          </blockquote>
        )}
      </div>
    );

    const renderSlide = (slide: any, i: number) => {
      const useElements = slide.elements?.length > 0;
      const left = useElements
        ? slide.elements.filter((s: any) => s.position === 'left')
        : (slide.sections?.filter((s: any) => s.position === 'left') || []);
      const right = useElements
        ? slide.elements.filter((s: any) => s.position === 'right')
        : (slide.sections?.filter((s: any) => s.position === 'right') || []);
      const center = useElements
        ? slide.elements.filter((s: any) => s.position === 'center' || s.position === 'full' || !s.position)
        : (slide.sections?.filter((s: any) => !s.position || s.position === 'full') || []);
      const top = useElements ? slide.elements.filter((s: any) => s.position === 'top') : [];
      const bottom = useElements ? slide.elements.filter((s: any) => s.position === 'bottom') : [];

      const renderContent = (items: any[], fn: typeof renderSec | typeof renderElement) =>
        items.map((item: any, j: number) => fn === renderElement ? renderElement(item, j, i) : renderSec(item, j));

      const header = (
        <div className="px-4 py-2 flex items-center gap-2 border-b border-gray-100">
          <span className="w-6 h-6 flex items-center justify-center rounded-full bg-blue-600 text-white text-xs font-semibold">{i + 1}</span>
          <span className="text-sm font-semibold text-gray-800 flex-1 truncate">{slide.title}</span>
          <span className="text-xs px-2 py-0.5 bg-blue-50 text-blue-600 rounded font-medium">{layoutLabels[slide.layout] || slide.layout}</span>
        </div>
      );

      const notes = slide.speakerNotes ? (
        <details className="border-t border-gray-100 group">
          <summary className="px-4 py-2 text-xs text-gray-400 cursor-pointer hover:bg-gray-50 font-medium">讲者备注 ▾</summary>
          <div className="px-4 py-2 bg-yellow-50"><p className="text-xs text-yellow-700">{slide.speakerNotes}</p></div>
        </details>
      ) : null;

      const bgBar = slide.background ? (() => {
        const chips: string[] = [];
        chips.push(slide.background.type === 'image' ? '🖼' : slide.background.type === 'gradient' ? '🌈' : '🎨');
        if (slide.background.color) chips.push(slide.background.color);
        if (slide.background.imagePrompt) chips.push(`bg: ${slide.background.imagePrompt.substring(0, 20)}...`);
        return chips.length ? (
          <div className="flex flex-wrap gap-1.5 px-4 py-1.5 bg-gray-50 border-b border-gray-100 text-2xs text-gray-500">
            {chips.map((c, j) => <span key={j} className="px-1.5 py-0.5 bg-white rounded border border-gray-200">{c}</span>)}
          </div>
        ) : null;
      })() : null;

      const vdBar = slide.visualDescription ? (() => {
        const vd = slide.visualDescription;
        const chips: string[] = [];
        if (vd.layout?.imagePosition) chips.push(`📐 ${vd.layout.imagePosition}`);
        if (vd.layout?.arrangement) chips.push(vd.layout.arrangement);
        if (vd.colorScheme?.background) chips.push(`🎨 ${vd.colorScheme.background}`);
        if (vd.colorScheme?.accentColor) chips.push(`🔶 ${vd.colorScheme.accentColor}`);
        return chips.length ? (
          <div className="flex flex-wrap gap-1.5 px-4 py-1.5 bg-gray-50 border-b border-gray-100 text-2xs text-gray-500">
            {chips.map((c, j) => <span key={j} className="px-1.5 py-0.5 bg-white rounded border border-gray-200">{c}</span>)}
          </div>
        ) : null;
      })() : null;

      const fullImgKey = `${i}_full`;
      const fullImg = generatedImages?.[fullImgKey]?.[generatedImages[fullImgKey]?.length - 1] || null;

      const fn = useElements ? renderElement : renderSec;
      const bodyContent = (
        <>
          {top.length > 0 && <div className="space-y-3">{renderContent(top, fn)}</div>}
          {center.length > 0 && <div className="space-y-3">{renderContent(center, fn)}</div>}
          {bottom.length > 0 && <div className="space-y-3 mt-3 pt-3 border-t border-gray-100">{renderContent(bottom, fn)}</div>}
        </>
      );

      const twoColContent = (
        <div className="flex gap-4">
          <div className="flex-1 space-y-3">
            {renderContent(center, fn)}
            {renderContent(left, fn)}
          </div>
          {slide.layout === 'comparison' && <div className="w-px bg-gray-200 shrink-0" />}
          <div className="flex-1 space-y-3">
            {renderContent(right, fn)}
          </div>
        </div>
      );

      if (slide.layout === 'title_only' || slide.layout === 'section_header') {
        return (
          <div key={i} className="bg-white rounded-lg border border-gray-200 overflow-hidden">
            {header}
            {fullImg && <div className="border-b border-gray-100"><img src={`data:image/png;base64,${fullImg.imageBase64}`} alt="" className="w-full" /></div>}
            {bgBar}
            {vdBar}
            <div className="px-6 py-10 flex flex-col items-center justify-center text-center min-h-[200px] bg-gradient-to-b from-gray-50 to-white">
              <h2 className="text-2xl font-bold text-gray-900 mb-2">{slide.title}</h2>
              {slide.subtitle && <p className="text-base text-gray-500 mb-4">{slide.subtitle}</p>}
              {bodyContent}
            </div>
            {slide.imageGenerationPrompt && (
              <div className="px-4 py-2 bg-indigo-50 border-t border-indigo-100">
                <span className="text-2xs text-indigo-500">整页生图: {slide.imageGenerationPrompt}</span>
              </div>
            )}
            {notes}
          </div>
        );
      }

      if (slide.layout === 'two_column' || slide.layout === 'comparison') {
        return (
          <div key={i} className="bg-white rounded-lg border border-gray-200 overflow-hidden">
            {header}
            {fullImg && <div className="border-b border-gray-100"><img src={`data:image/png;base64,${fullImg.imageBase64}`} alt="" className="w-full" /></div>}
            {slide.subtitle && <div className="px-4 py-1.5 text-xs text-gray-400 border-b border-gray-50">{slide.subtitle}</div>}
            {bgBar}
            {vdBar}
            <div className="p-4">
              {renderContent(top, fn)}
              {twoColContent}
              {renderContent(bottom, fn)}
            </div>
            {slide.imageGenerationPrompt && (
              <div className="px-4 py-2 bg-indigo-50 border-t border-indigo-100">
                <span className="text-2xs text-indigo-500">整页生图: {slide.imageGenerationPrompt}</span>
              </div>
            )}
            {notes}
          </div>
        );
      }

      return (
        <div key={i} className="bg-white rounded-lg border border-gray-200 overflow-hidden">
          {header}
          {fullImg && <div className="border-b border-gray-100"><img src={`data:image/png;base64,${fullImg.imageBase64}`} alt="" className="w-full" /></div>}
          {slide.subtitle && <div className="px-4 py-1.5 text-xs text-gray-400 border-b border-gray-50">{slide.subtitle}</div>}
          {bgBar}
          {vdBar}
          <div className="p-4 space-y-4">
            {renderContent(top, fn)}
            {renderContent(center, fn)}
            {renderContent(left, fn)}
            {renderContent(right, fn)}
            {renderContent(bottom, fn)}
          </div>
          {slide.imageGenerationPrompt && (
            <div className="px-4 py-2 bg-indigo-50 border-t border-indigo-100">
              <span className="text-2xs text-indigo-500">整页生图: {slide.imageGenerationPrompt}</span>
            </div>
          )}
          {notes}
        </div>
      );
    };

    return <div className="space-y-3">{slides.map(renderSlide)}</div>;
  }

  return <pre className="text-xs bg-gray-100 p-3 rounded overflow-auto max-h-96">{JSON.stringify(output, null, 2)}</pre>;
}
