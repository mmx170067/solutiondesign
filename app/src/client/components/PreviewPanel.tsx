import { useState, useEffect } from 'react';
import axios from 'axios';
import { renderMarkdown } from '../utils/markdown.js';

interface Props { documentId: string; refreshKey: number; selectedNodeIds?: string[]; outlineNodes?: any[] }

export default function PreviewPanel({ documentId, refreshKey, selectedNodeIds, outlineNodes }: Props) {
  const [stageData, setStageData] = useState<Record<string, any[]>>({});
  const [generatedImages, setGeneratedImages] = useState<Record<string, any[]>>({});

  useEffect(() => { loadStages(); loadImages(); }, [documentId, refreshKey]);

  const loadStages = async () => {
    try {
      const res = await axios.get(`/api/stage/${documentId}`);
      setStageData(res.data.stages || {});
    } catch {}
  };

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

  const getLatest = (stage: string) => {
    const versions = stageData[stage];
    if (!versions || versions.length === 0) return null;
    return versions[versions.length - 1];
  };

  const ideation = getLatest('ideation');
  const outline = getLatest('outline');
  const content = getLatest('content');
  const prompts = getLatest('prompts');

  const renderExpertAdvice = (advice: any) => {
    if (typeof advice === 'string') return (
      <div className="mt-2 pt-2 border-t border-gray-100">
        <blockquote className="text-xs text-gray-500 italic border-l-2 border-blue-300 pl-2">{advice}</blockquote>
      </div>
    );
    if (!Array.isArray(advice)) return null;
    return (
      <div className="mt-2 pt-2 border-t border-gray-100 space-y-1">
        {advice.map((a: any, i: number) => (
          <blockquote key={i} className="text-xs text-gray-500 border-l-2 border-blue-300 pl-2">
            <span className="font-medium text-blue-700">[{a.role || '专家'}]</span> {a.advice}
            {a.priority === 'high' && <span className="ml-1 text-red-500">★</span>}
          </blockquote>
        ))}
      </div>
    );
  };

  return (
    <div className="flex flex-col h-full overflow-auto">
      {ideation && (
        <div className="p-3 border-b border-gray-100">
          <h3 className="text-xs font-semibold text-gray-400 uppercase mb-2">项目画像</h3>
          <div className="bg-white rounded-lg border border-gray-200 p-3 text-sm space-y-2">
            {ideation.output.title && (
              <div className="flex items-start gap-2">
                <span className="text-gray-400 text-xs mt-0.5 shrink-0">标题</span>
                <span className="font-medium text-gray-800">{ideation.output.title}</span>
              </div>
            )}
            {ideation.output.audience && (
              <div className="flex items-start gap-2">
                <span className="text-gray-400 text-xs mt-0.5 shrink-0">受众</span>
                <span className="text-gray-700">{ideation.output.audience}</span>
              </div>
            )}
            {ideation.output.objectives && ideation.output.objectives.length > 0 && (
              <div className="flex items-start gap-2">
                <span className="text-gray-400 text-xs mt-0.5 shrink-0">目标</span>
                <div className="flex flex-wrap gap-1">
                  {ideation.output.objectives.map((o: string, i: number) => (
                    <span key={i} className="px-2 py-0.5 bg-blue-50 text-blue-700 rounded text-xs">{o}</span>
                  ))}
                </div>
              </div>
            )}
            {ideation.output.painPoints && ideation.output.painPoints.length > 0 && (
              <div className="flex items-start gap-2">
                <span className="text-gray-400 text-xs mt-0.5 shrink-0">痛点</span>
                <div className="flex flex-wrap gap-1">
                  {ideation.output.painPoints.map((p: string, i: number) => (
                    <span key={i} className="px-2 py-0.5 bg-red-50 text-red-600 rounded text-xs">{p}</span>
                  ))}
                </div>
              </div>
            )}
            {ideation.output.deliverables && ideation.output.deliverables.length > 0 && (
              <div className="flex items-start gap-2">
                <span className="text-gray-400 text-xs mt-0.5 shrink-0">交付</span>
                <span className="text-gray-600 text-xs">{ideation.output.deliverables.join('、')}</span>
              </div>
            )}
            {ideation.output.expertAdvice && renderExpertAdvice(ideation.output.expertAdvice)}
          </div>
        </div>
      )}

      {outline && !content && (
        <div className="flex-1 p-3">
          <h3 className="text-xs font-semibold text-gray-400 uppercase mb-2">大纲</h3>
          <div className="bg-white rounded-lg border border-gray-200 p-4">
            {outline.output.name && <h4 className="text-sm font-semibold text-gray-700 mb-1">{outline.output.name}</h4>}
            {outline.output.overview && <p className="text-xs text-gray-500 mb-3">{outline.output.overview}</p>}
            {(outline.output.chapters || [])
              .filter((ch: any) => !selectedNodeIds?.length || selectedNodeIds.includes(ch.id))
              .map((ch: any) => (
              <div key={ch.id} className="mb-2">
                <span className="text-xs font-medium text-gray-700">{ch.title}</span>
                {ch.coreArgument && <p className="text-xs text-gray-400 ml-2 mt-0.5">{ch.coreArgument}</p>}
              </div>
            ))}
          </div>
        </div>
      )}

      {content && (
        <div className="flex-1 p-3">
          <h3 className="text-xs font-semibold text-gray-400 uppercase mb-2">文档内容</h3>
          <div className="bg-white rounded-lg border border-gray-200 p-4 prose prose-sm max-w-none text-gray-800 leading-relaxed" dangerouslySetInnerHTML={{ __html: renderMarkdown(typeof content.output === 'string' ? content.output : '') }} />
        </div>
      )}

      {prompts && prompts.output.slides && prompts.output.slides.length > 0 && (
        <div className="p-3 space-y-3">
          <h3 className="text-xs font-semibold text-gray-400 uppercase mb-2">PPT 幻灯片</h3>
          {prompts.output.slides
            .filter((s: any) => !selectedNodeIds?.length || !s.nodeId || selectedNodeIds.includes(s.nodeId))
            .map((slide: any, i: number) => {
              const fullImg = generatedImages[`${i}_full`]?.[generatedImages[`${i}_full`]?.length - 1];
              const elImgs = (slide.elements || []).map((_: any, ei: number) =>
                generatedImages[`${i}_${ei}`]?.[generatedImages[`${i}_${ei}`]?.length - 1] || null
              );
              return <SlideCard key={i} slide={slide} index={i + 1} generatedImage={fullImg} elementImages={elImgs} />;
            })}
        </div>
      )}

      {!ideation && !outline && !content && !prompts && (
        <div className="flex items-center justify-center h-full text-gray-300 text-sm">
          暂无内容，开始对话后将实时预览
        </div>
      )}
    </div>
  );
}

const LAYOUT_LABELS: Record<string, string> = {
  title_only: '标题页', title_content: '图文', two_column: '双栏',
  comparison: '对比', data_chart: '数据图', quote: '引用', timeline: '时间线', section_header: '章节分隔',
};

function renderSection(sec: any, i: number, textSize = 'text-sm') {
  return (
    <div key={i} className={textSize}>
      {sec.type === 'text' && <p className="text-gray-700 leading-relaxed">{sec.content}</p>}
      {sec.type === 'bullet_list' && (
        <ul className="list-disc ml-5 space-y-1 text-gray-700">
          {(sec.items || []).map((item: string, j: number) => <li key={j}>{item}</li>)}
        </ul>
      )}
      {sec.type === 'data' && (
        <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
          {sec.headers && (
            <div className="flex bg-gray-50 border-b border-gray-200">
              {(sec.headers).map((h: string, j: number) => (
                <span key={j} className="flex-1 px-3 py-1.5 text-xs font-semibold text-gray-600">{h}</span>
              ))}
            </div>
          )}
          {(sec.rows || []).map((row: string[], j: number) => (
            <div key={j} className={`flex ${j % 2 === 0 ? 'bg-white' : 'bg-gray-50/50'}`}>
              {(row).map((c: string, k: number) => (
                <span key={k} className="flex-1 px-3 py-1.5 text-xs text-gray-700">{c}</span>
              ))}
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
      {sec.position && sec.position !== 'full' && (
        <span className="text-xs text-gray-300 ml-1">[{sec.position}]</span>
      )}
    </div>
  );
}

function VisualDescriptionBar({ vd }: { vd: any }) {
  if (!vd) return null;
  const chips: string[] = [];
  if (vd.layout?.imagePosition) chips.push(`📐 ${vd.layout.imagePosition}`);
  if (vd.layout?.arrangement) chips.push(vd.layout.arrangement);
  if (vd.colorScheme?.background) chips.push(`🎨 ${vd.colorScheme.background}`);
  if (vd.colorScheme?.accentColor) chips.push(`🔶 ${vd.colorScheme.accentColor}`);
  if (!chips.length) return null;
  return (
    <div className="flex flex-wrap gap-1.5 px-4 py-1.5 bg-gray-50 border-b border-gray-100 text-2xs text-gray-500">
      {chips.map((c, i) => <span key={i} className="px-1.5 py-0.5 bg-white rounded border border-gray-200">{c}</span>)}
    </div>
  );
}

function BackgroundBar({ bg }: { bg: any }) {
  if (!bg) return null;
  const chips: string[] = [];
  chips.push(bg.type === 'image' ? '🖼' : bg.type === 'gradient' ? '🌈' : '🎨');
  if (bg.color) chips.push(bg.color);
  if (bg.imagePrompt) chips.push(`bg: ${bg.imagePrompt.substring(0, 25)}...`);
  return chips.length ? (
    <div className="flex flex-wrap gap-1.5 px-4 py-1.5 bg-gray-50 border-b border-gray-100 text-2xs text-gray-500">
      {chips.map((c, i) => <span key={i} className="px-1.5 py-0.5 bg-white rounded border border-gray-200">{c}</span>)}
    </div>
  ) : null;
}

function renderElement(el: any, i: number, textSize = 'text-sm', elementImg?: any) {
  return (
    <div key={i} className={textSize}>
      {(el.type === 'title' || el.type === 'subtitle') && (
        <p className={el.type === 'title' ? 'font-semibold' : ''} style={el.style ? { fontSize: el.style.fontSize, color: el.style.color, textAlign: el.style.alignment } as React.CSSProperties : undefined}>
          {el.content}
        </p>
      )}
      {el.type === 'text' && (
        <p className="text-gray-700 leading-relaxed" style={el.style ? { fontSize: el.style.fontSize, color: el.style.color } as React.CSSProperties : undefined}>
          {el.content}
        </p>
      )}
      {el.type === 'bullet_list' && (
        <ul className="list-disc ml-5 space-y-1 text-gray-700">
          {(el.items || []).map((item: string, j: number) => <li key={j}>{item}</li>)}
        </ul>
      )}
      {el.type === 'table' && (
        <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
          {el.headers && (
            <div className="flex bg-gray-50 border-b border-gray-200">
              {(el.headers).map((h: string, j: number) => <span key={j} className="flex-1 px-3 py-1.5 text-xs font-semibold text-gray-600">{h}</span>)}
            </div>
          )}
          {(el.rows || []).map((row: string[], j: number) => (
            <div key={j} className={`flex ${j % 2 === 0 ? 'bg-white' : 'bg-gray-50/50'}`}>
              {(row).map((c: string, k: number) => <span key={k} className="flex-1 px-3 py-1.5 text-xs text-gray-700">{c}</span>)}
            </div>
          ))}
        </div>
      )}
      {el.type === 'image' && (
        <div className="flex items-center gap-3 px-4 py-3 bg-gray-50 rounded-lg border border-dashed border-gray-300 text-gray-400">
          {elementImg?.imageBase64 ? (
            <img src={`data:image/png;base64,${elementImg.imageBase64}`} alt="" className="max-h-32 rounded" />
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
}

function SlideCard({ slide, index, generatedImage, elementImages }: { slide: any; index: number; generatedImage?: any; elementImages?: any[] }) {
  const useElements = slide.elements?.length > 0;

  const leftItems = useElements
    ? slide.elements.filter((s: any) => s.position === 'left')
    : (slide.sections?.filter((s: any) => s.position === 'left') || []);
  const rightItems = useElements
    ? slide.elements.filter((s: any) => s.position === 'right')
    : (slide.sections?.filter((s: any) => s.position === 'right') || []);
  const centerItems = useElements
    ? slide.elements.filter((s: any) => s.position === 'center' || s.position === 'full' || !s.position)
    : (slide.sections?.filter((s: any) => !s.position || s.position === 'full') || []);
  const topItems = useElements ? slide.elements.filter((s: any) => s.position === 'top') : [];
  const bottomItems = useElements ? slide.elements.filter((s: any) => s.position === 'bottom') : [];

  const fn = useElements ? renderElement : renderSection;

  const renderContent = (items: any[], textSize?: string) =>
    items.map((item: any, i: number) => {
      if (useElements && slide.elements) {
        const origIdx = slide.elements.indexOf(item);
        return renderElement(item, i, textSize, origIdx >= 0 ? elementImages?.[origIdx] : undefined);
      }
      return fn(item, i, textSize);
    });

  const header = (
    <div className="px-4 py-2 flex items-center gap-2 border-b border-gray-100">
      <span className="w-6 h-6 flex items-center justify-center rounded-full bg-blue-600 text-white text-xs font-semibold">{index}</span>
      <span className="text-sm font-semibold text-gray-800 flex-1 truncate">{slide.title}</span>
      <span className="text-xs px-2 py-0.5 bg-blue-50 text-blue-600 rounded font-medium">{LAYOUT_LABELS[slide.layout] || slide.layout}</span>
    </div>
  );

  const genImageBanner = generatedImage?.imageBase64 ? (
    <div className="border-b border-gray-100">
      <img src={`data:image/png;base64,${generatedImage.imageBase64}`} alt="" className="w-full" />
    </div>
  ) : null;

  const notes = slide.speakerNotes ? (
    <details className="border-t border-gray-100 group">
      <summary className="px-4 py-2 text-xs text-gray-400 cursor-pointer hover:bg-gray-50 font-medium">讲者备注 ▾</summary>
      <div className="px-4 py-2 bg-yellow-50"><p className="text-xs text-yellow-700">{slide.speakerNotes}</p></div>
    </details>
  ) : null;

  const bodyContent = (
    <>
      {renderContent(topItems)}
      {renderContent(centerItems)}
      {renderContent(bottomItems)}
    </>
  );

  const twoColContent = (
    <div className="flex gap-4">
      <div className="flex-1 space-y-3">
        {renderContent(centerItems)}
        {renderContent(leftItems)}
      </div>
      {slide.layout === 'comparison' && <div className="w-px bg-gray-200 shrink-0" />}
      <div className="flex-1 space-y-3">
        {renderContent(rightItems)}
      </div>
    </div>
  );

  const genPromptBar = slide.imageGenerationPrompt ? (
    <div className="px-4 py-2 bg-indigo-50 border-t border-indigo-100">
      <span className="text-2xs text-indigo-500">整页生图: {slide.imageGenerationPrompt}</span>
    </div>
  ) : null;

  if (slide.layout === 'title_only' || slide.layout === 'section_header') {
    return (
      <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
        {header}
        {genImageBanner}
        <BackgroundBar bg={slide.background} />
        <VisualDescriptionBar vd={slide.visualDescription} />
        <div className="px-6 py-10 flex flex-col items-center justify-center text-center min-h-[200px] bg-gradient-to-b from-gray-50 to-white">
          <h2 className="text-2xl font-bold text-gray-900 mb-2">{slide.title}</h2>
          {slide.subtitle && <p className="text-base text-gray-500 mb-4">{slide.subtitle}</p>}
          {renderContent(centerItems, 'text-base')}
        </div>
        {genPromptBar}
        {notes}
      </div>
    );
  }

  if (slide.layout === 'two_column' || slide.layout === 'comparison') {
    return (
      <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
        {header}
        {genImageBanner}
        {slide.subtitle && <div className="px-4 py-1.5 text-xs text-gray-400 border-b border-gray-50">{slide.subtitle}</div>}
        <BackgroundBar bg={slide.background} />
        <VisualDescriptionBar vd={slide.visualDescription} />
        <div className="p-4">
          {renderContent(topItems)}
          {twoColContent}
          {renderContent(bottomItems)}
        </div>
        {genPromptBar}
        {notes}
      </div>
    );
  }

  return (
    <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
      {header}
      {genImageBanner}
      {slide.subtitle && <div className="px-4 py-1.5 text-xs text-gray-400 border-b border-gray-50">{slide.subtitle}</div>}
      <BackgroundBar bg={slide.background} />
      <VisualDescriptionBar vd={slide.visualDescription} />
      <div className="p-4 space-y-4">
        {renderContent(topItems)}
        {renderContent(centerItems)}
        {renderContent(leftItems)}
        {renderContent(rightItems)}
        {renderContent(bottomItems)}
      </div>
      {genPromptBar}
      {notes}
    </div>
  );
}
