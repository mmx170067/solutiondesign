import { useState, useRef, useEffect } from 'react';
import axios from 'axios';

function downloadBase64Image(base64: string, filename: string) {
  const link = document.createElement('a');
  link.href = `data:image/png;base64,${base64}`;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

interface GlobalSettings {
  projectId: string;
  activeMasterId: string | null;
  aspectRatio: string;
  globalElements: any[];
  defaultBackground: any;
}

interface Props {
  slide: any;
  slideIndex: number;
  master: any;
  globalSettings: GlobalSettings;
  onImageGenerated: (slideIndex: number, elementIndex: number | null, data: any) => void;
  onElementImageAccepted?: (slideIndex: number, elementIndex: number, imageBase64: string) => void;
  getSlideImage: (slideIndex: number, elementIndex: number | null) => any;
  documentId: string;
  allSlideImages?: any[];
  onDeleteImage?: (imageId: string) => void;
}

const ASPECT_MAP: Record<string, string> = {
  '16:9': '1792x1024',
  '4:3': '1024x768',
  '1:1': '1024x1024',
};

export default function ImageGenPanel({ slide, slideIndex, master, globalSettings, onImageGenerated, onElementImageAccepted, getSlideImage, documentId, allSlideImages, onDeleteImage }: Props) {
  const [imageProvider, setImageProvider] = useState<'openai' | 'gemini'>('openai');
  const [imageResolution, setImageResolution] = useState('2K');
  const [target, setTarget] = useState<'full' | 'element'>('full');
  const [targetElIdx, setTargetElIdx] = useState(0);
  const [includeText, setIncludeText] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [result, setResult] = useState<{ b64_json: string; revisedPrompt?: string; fallback?: boolean } | null>(null);
  const [error, setError] = useState('');
  const [lightboxImage, setLightboxImage] = useState<string | null>(null);
  const [historyExpanded, setHistoryExpanded] = useState(false);
  const [psdExpanded, setPsdExpanded] = useState(false);
  const [psdPrompt, setPsdPrompt] = useState('按原图位置拆分海报元素并合成可编辑 PSD');
  const [psdTaskId, setPsdTaskId] = useState<string | null>(null);
  const [psdStatus, setPsdStatus] = useState<string | null>(null);
  const [psdPrimaryUrl, setPsdPrimaryUrl] = useState<string | null>(null);
  const [psdZipUrl, setPsdZipUrl] = useState<string | null>(null);
  const [psdGenerating, setPsdGenerating] = useState(false);
  const [psdHistory, setPsdHistory] = useState<any[]>([]);
  const [psdHistoryExpanded, setPsdHistoryExpanded] = useState(false);
  const [pptExpanded, setPptExpanded] = useState(false);
  const [pptPrompt, setPptPrompt] = useState('');
  const [pptIncludeImages, setPptIncludeImages] = useState(true);
  const [pptTaskId, setPptTaskId] = useState<string | null>(null);
  const [pptStatus, setPptStatus] = useState<string | null>(null);
  const [pptPrimaryUrl, setPptPrimaryUrl] = useState<string | null>(null);
  const [pptZipUrl, setPptZipUrl] = useState<string | null>(null);
  const [pptGenerating, setPptGenerating] = useState(false);
  const [pptHistory, setPptHistory] = useState<any[]>([]);
  const [pptHistoryExpanded, setPptHistoryExpanded] = useState(false);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // 获取图片供应商标识
  useEffect(() => {
    axios.get('/api/image/settings').then(r => {
      if (r.data.imageProvider) setImageProvider(r.data.imageProvider);
      if (r.data.imageResolution) setImageResolution(r.data.imageResolution);
    }).catch(() => {});
  }, []);

  const elements = slide.elements || [];
  const imageElements = elements
    .map((el: any, i: number) => ({ el, i }))
    .filter(({ el }: any) => el.type === 'image' || el.imagePrompt);

  const aspectRatio = globalSettings?.aspectRatio || '16:9';
  const apiSize = ASPECT_MAP[aspectRatio] || '1792x1024';
  const baseImage = master?.referenceImage || null;

  const currentPrompt = target === 'element' && imageElements[targetElIdx]
    ? imageElements[targetElIdx].el.imagePrompt || ''
    : includeText
      ? slide.imageGenerationPrompt || ''
      : slide.imageGenerationPromptClean || slide.imageGenerationPrompt || '';

  const handleGenerate = async () => {
    if (!currentPrompt) return;
    setGenerating(true);
    setError('');
    setResult(null);

    try {
      if (baseImage) {
        const body: any = { imageBase64: baseImage, prompt: currentPrompt };
        if (imageProvider === 'gemini') {
          body.aspectRatio = aspectRatio;
          body.resolution = imageResolution;
        } else {
          body.prompt += `，${apiSize}`;
          body.size = apiSize;
        }
        const res = await axios.post('/api/image/edit', body);
        setResult(res.data.images[0]);
      } else {
        const body: any = { prompt: currentPrompt };
        if (imageProvider === 'gemini') {
          body.aspectRatio = aspectRatio;
          body.resolution = imageResolution;
        } else {
          body.prompt += `，${apiSize}`;
          body.size = apiSize;
        }
        const res = await axios.post('/api/image/generate', body);
        setResult({ ...res.data.images[0], fallback: true });
      }
    } catch (e: any) {
      setError(e.response?.data?.error || e.message);
    }
    setGenerating(false);
  };

  const handleAccept = async () => {
    if (!result) return;
    try {
      const elIdx = target === 'element' ? targetElIdx : null;
      await axios.post('/api/image/save', {
        documentId,
        slideIndex,
        elementIndex: elIdx,
        imageBase64: result.b64_json,
        prompt: currentPrompt,
        revisedPrompt: result.revisedPrompt || '',
        params: { mode: baseImage ? 'i2i' : 't2i_fallback', masterId: master?.id, aspectRatio, apiSize },
      });
      onImageGenerated(slideIndex, elIdx, result);
      if (target === 'element' && elIdx !== null && onElementImageAccepted) {
        onElementImageAccepted(slideIndex, elIdx, result.b64_json);
      }
      setResult(null);
    } catch (e: any) {
      setError('保存失败: ' + e.message);
    }
  };

  // PSD 轮询
  const startPolling = (taskId: string) => {
    if (pollRef.current) clearInterval(pollRef.current);
    pollRef.current = setInterval(async () => {
      try {
        const res = await axios.get(`/api/psd/status/${taskId}`);
        const { status, primaryUrl, zipUrl } = res.data;
        setPsdStatus(status);
        if (status === 'success') {
          setPsdPrimaryUrl(primaryUrl);
          setPsdZipUrl(zipUrl);
          setPsdGenerating(false);
          if (pollRef.current) clearInterval(pollRef.current);
          pollRef.current = null;
          loadPsdHistory();
        } else if (status === 'error') {
          setPsdGenerating(false);
          if (pollRef.current) clearInterval(pollRef.current);
          pollRef.current = null;
        }
      } catch {}
    }, 2000);
  };

  useEffect(() => {
    return () => { if (pollRef.current) clearInterval(pollRef.current); };
  }, []);

  const handlePsdGenerate = async () => {
    setPsdGenerating(true);
    setPsdStatus('queued');
    setPsdPrimaryUrl(null);
    setPsdZipUrl(null);
    setPsdTaskId(null);
    try {
      const res = await axios.post('/api/psd/generate', {
        documentId,
        slideIndex,
        prompt: psdPrompt,
      });
      const { taskId, status } = res.data;
      setPsdTaskId(taskId);
      setPsdStatus(status);
      startPolling(taskId);
    } catch (e: any) {
      setError(e.response?.data?.error || `PSD 生成失败: ${e.message}`);
      setPsdGenerating(false);
    }
  };

  const loadPsdHistory = async () => {
    try {
      const res = await axios.get(`/api/psd/history/${documentId}`);
      setPsdHistory(res.data.tasks || []);
    } catch {}
  };

  useEffect(() => {
    if (psdExpanded) loadPsdHistory();
  }, [psdExpanded, slideIndex]);

  // PPT 轮询
  const startPptPolling = (taskId: string) => {
    if (pollRef.current) clearInterval(pollRef.current);
    pollRef.current = setInterval(async () => {
      try {
        const res = await axios.get(`/api/ppt/status/${taskId}`);
        const { status, primaryUrl, zipUrl } = res.data;
        setPptStatus(status);
        if (status === 'success') {
          setPptPrimaryUrl(primaryUrl);
          setPptZipUrl(zipUrl);
          setPptGenerating(false);
          if (pollRef.current) clearInterval(pollRef.current);
          pollRef.current = null;
          loadPptHistory();
        } else if (status === 'error') {
          setPptGenerating(false);
          if (pollRef.current) clearInterval(pollRef.current);
          pollRef.current = null;
        }
      } catch {}
    }, 2000);
  };

  const handlePptGenerate = async () => {
    setPptGenerating(true);
    setPptStatus('queued');
    setPptPrimaryUrl(null);
    setPptZipUrl(null);
    setPptTaskId(null);
    try {
      const res = await axios.post('/api/ppt/generate', {
        documentId,
        slideIndex,
        slide,
        prompt: pptPrompt || undefined,
        includeImages: pptIncludeImages,
      });
      const { taskId, status } = res.data;
      setPptTaskId(taskId);
      setPptStatus(status);
      startPptPolling(taskId);
    } catch (e: any) {
      setError(e.response?.data?.error || `PPT 生成失败: ${e.message}`);
      setPptGenerating(false);
    }
  };

  const loadPptHistory = async () => {
    try {
      const res = await axios.get(`/api/ppt/history/${documentId}`);
      setPptHistory(res.data.tasks || []);
    } catch {}
  };

  useEffect(() => {
    if (pptExpanded) loadPptHistory();
  }, [pptExpanded, slideIndex]);

  const fullImage = getSlideImage(slideIndex, null);
  const elImage = target === 'element' ? getSlideImage(slideIndex, targetElIdx) : null;
  const existingImage = target === 'full' ? fullImage : elImage;

  return (
    <div className="flex flex-col h-full">
      <div className="px-3 py-2 border-b border-gray-200">
        <span className="text-xs font-semibold text-gray-500 uppercase tracking-wide">图片生成</span>
      </div>

      <div className="flex-1 overflow-auto p-3 space-y-3">
        {/* 生成目标选择 */}
        <div>
          <label className="text-xs text-gray-500 block mb-1">生成目标</label>
          <div className="flex gap-1">
            <button onClick={() => setTarget('full')}
              className={`flex-1 py-1 text-xs rounded border-none cursor-pointer ${
                target === 'full' ? 'bg-blue-600 text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
              }`}
            >整页</button>
            <button onClick={() => setTarget('element')}
              className={`flex-1 py-1 text-xs rounded border-none cursor-pointer ${
                target === 'element' ? 'bg-blue-600 text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
              }`}
            >元素</button>
          </div>
        </div>

        {/* 图文模式切换（仅整页模式） */}
        {target === 'full' && (
          <div>
            <label className="text-xs text-gray-500 block mb-1">画面内容</label>
            <div className="flex gap-1">
              <button onClick={() => setIncludeText(true)}
                className={`flex-1 py-1 text-xs rounded border-none cursor-pointer ${
                  includeText ? 'bg-blue-600 text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                }`}
              >有文字</button>
              <button onClick={() => setIncludeText(false)}
                className={`flex-1 py-1 text-xs rounded border-none cursor-pointer ${
                  !includeText ? 'bg-blue-600 text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                }`}
              >无文字</button>
            </div>
          </div>
        )}

        {/* 元素选择器 */}
        {target === 'element' && imageElements.length > 0 && (
          <div>
            <label className="text-xs text-gray-500 block mb-1">选择元素</label>
            <select value={targetElIdx} onChange={e => setTargetElIdx(parseInt(e.target.value))}
              className="w-full px-2 py-1 text-xs border border-gray-200 rounded outline-none bg-white"
            >
              {imageElements.map(({ el, i }: any) => (
                <option key={i} value={i}>
                  #{i + 1} {el.type === 'image' ? '🖼' : '📝'} {(el.content || el.imagePrompt || '').substring(0, 30)}
                </option>
              ))}
            </select>
          </div>
        )}

        {/* 供应商标识 */}
        <div className="flex items-center gap-1">
          <span className={`px-1.5 py-0.5 text-2xs rounded font-medium ${
            imageProvider === 'gemini' ? 'bg-blue-100 text-blue-700' : 'bg-gray-100 text-gray-600'
          }`}>
            {imageProvider === 'gemini' ? `Gemini ${imageResolution}` : 'OpenAI'}
          </span>
          {imageProvider === 'gemini' && globalSettings?.aspectRatio && (
            <span className="text-2xs text-gray-400">{globalSettings.aspectRatio}</span>
          )}
        </div>

        {/* 基图信息 */}
        <div className="flex items-center gap-2 p-2 bg-gray-50 rounded border border-gray-200">
          {baseImage ? (
            <>
              <img src={`data:image/png;base64,${baseImage}`} alt="母版基图" className="w-10 h-10 object-cover rounded border border-gray-200 shrink-0" />
              <div className="text-2xs text-gray-500">
                <span className="font-medium">母版基图</span>
                <span className="text-gray-300 ml-1">({master?.name || '未知'})</span>
                <div className="text-gray-400">尺寸: {apiSize}</div>
              </div>
            </>
          ) : (
            <div className="text-2xs text-yellow-600">
              ⚠ 未设置母版参考图，已使用文生图
              <div className="text-gray-400">尺寸: {apiSize}</div>
            </div>
          )}
        </div>

        {/* 已有图片预览 */}
        {existingImage && (
          <div>
            <label className="text-xs text-gray-500 block mb-1">已生成图片</label>
            <img src={`data:image/png;base64,${existingImage.imageBase64}`} alt="" className="w-full rounded border border-gray-200" />
          </div>
        )}

        {/* 历史图片 */}
        {allSlideImages && allSlideImages.length > 1 && (
          <div>
            <button onClick={() => setHistoryExpanded(!historyExpanded)}
              className="flex items-center gap-1 text-2xs text-gray-400 cursor-pointer border-none bg-transparent hover:text-gray-600"
            >{historyExpanded ? '▼' : '▶'} 历史记录 ({allSlideImages.length - 1})</button>
            {historyExpanded && (
              <div className="mt-1 space-y-1 max-h-40 overflow-y-auto">
                {allSlideImages.slice(0, -1).reverse().map((img: any) => (
                  <div key={img.id} className="flex items-center gap-2 px-2 py-1 bg-gray-50 rounded border border-gray-200">
                    <img src={`data:image/png;base64,${img.imageBase64}`} alt="" className="w-10 h-7 object-cover rounded border border-gray-100 shrink-0" />
                    <div className="flex-1 min-w-0">
                      <p className="text-2xs text-gray-500 truncate">{img.prompt?.substring(0, 40) || '无提示词'}</p>
                      <p className="text-2xs text-gray-300">{new Date(img.createdAt).toLocaleString('zh-CN')}</p>
                    </div>
                    <button onClick={() => onDeleteImage?.(img.id)}
                      className="px-1.5 py-0.5 text-2xs bg-red-50 text-red-400 rounded border border-red-200 cursor-pointer hover:bg-red-100 shrink-0"
                    >✕</button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {error && <p className="text-xs text-red-500">{error}</p>}

        {/* 生成按钮 */}
        <button onClick={handleGenerate} disabled={generating || !currentPrompt}
          className={`w-full py-2 text-xs rounded border-none cursor-pointer ${
            generating ? 'bg-gray-300 text-gray-500 cursor-not-allowed' : 'bg-blue-600 text-white hover:bg-blue-700'
          }`}
        >{generating ? '生成中...' : '🎨 生成图片'}</button>

        {/* 生成结果 */}
        {result && (
          <div className="border border-gray-200 rounded overflow-hidden">
            <div className="relative group cursor-pointer" onClick={() => setLightboxImage(result.b64_json)}>
              <img src={`data:image/png;base64,${result.b64_json}`} alt="生成结果" className="w-full" />
              <div className="absolute inset-0 bg-black/0 group-hover:bg-black/10 transition-colors flex items-center justify-center">
                <span className="opacity-0 group-hover:opacity-100 text-white text-xs bg-black/40 px-2 py-1 rounded transition-opacity">点击放大</span>
              </div>
            </div>
            {result.fallback && (
              <div className="px-2 py-1 bg-yellow-50 border-t border-gray-200 text-2xs text-yellow-600">
                ⚠ 已降级为文生图（未设置母版参考图）
              </div>
            )}
            <div className="flex">
              <button onClick={handleAccept}
                className="flex-1 py-1.5 bg-green-600 text-white text-xs border-none cursor-pointer hover:bg-green-700"
              >✓ 接受并保存</button>
              <button onClick={() => downloadBase64Image(result.b64_json, `generated_${slideIndex}_${Date.now()}.png`)}
                className="px-3 py-1.5 bg-gray-100 text-gray-600 text-xs border-none cursor-pointer hover:bg-gray-200"
              >⬇ 下载</button>
            </div>
          </div>
        )}

        {/* ════ PSD 导出 ════ */}
        <div className="pt-2 border-t border-gray-200">
          <button onClick={() => setPsdExpanded(!psdExpanded)}
            className="flex items-center gap-1 text-xs text-gray-500 cursor-pointer border-none bg-transparent hover:text-gray-700 w-full"
          >{psdExpanded ? '▼' : '▶'} 📦 PSD 导出</button>

          {psdExpanded && (
            <div className="mt-2 space-y-2">
              <p className="text-2xs text-gray-400">将本幻灯片已生成的图片打包为可编辑 PSD 文件</p>

              {/* 提示词 */}
              <textarea value={psdPrompt} onChange={e => setPsdPrompt(e.target.value)}
                className="w-full px-2 py-1 text-xs border border-gray-200 rounded outline-none resize-none h-14"
                placeholder="PSD 拆分与合成要求..."
              />

              {/* 生成/状态 */}
              {!psdTaskId && (
                <button onClick={handlePsdGenerate} disabled={psdGenerating}
                  className={`w-full py-1.5 text-xs rounded border-none cursor-pointer ${
                    psdGenerating ? 'bg-gray-300 text-gray-500 cursor-not-allowed' : 'bg-indigo-600 text-white hover:bg-indigo-700'
                  }`}
                >{psdGenerating ? '提交中...' : '生成 PSD'}</button>
              )}

              {psdTaskId && (
                <div className="bg-gray-50 rounded p-2 space-y-1">
                  <div className="flex items-center gap-2 text-2xs text-gray-500">
                    <span>任务: {psdTaskId.substring(0, 12)}...</span>
                    <span className={`px-1.5 py-0.5 rounded ${
                      psdStatus === 'success' ? 'bg-green-100 text-green-700'
                      : psdStatus === 'error' ? 'bg-red-100 text-red-700'
                      : 'bg-yellow-100 text-yellow-700'
                    }`}>{psdStatus}</span>
                  </div>
                  {psdStatus === 'queued' && <div className="text-2xs text-gray-400">等待处理...</div>}
                  {psdStatus === 'running' && (
                    <div className="flex items-center gap-2 text-2xs text-gray-400">
                      <span className="w-3 h-3 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin" />
                      处理中...
                    </div>
                  )}
                  {psdStatus === 'success' && (
                    <div className="flex gap-1 pt-1">
                      {psdPrimaryUrl && (
                        <a href={psdPrimaryUrl} target="_blank" rel="noreferrer"
                          className="flex-1 py-1 text-2xs bg-green-600 text-white rounded text-center border-none cursor-pointer hover:bg-green-700 no-underline"
                        >⬇ 下载 .psd</a>
                      )}
                      {psdZipUrl && (
                        <a href={psdZipUrl} target="_blank" rel="noreferrer"
                          className="flex-1 py-1 text-2xs bg-indigo-600 text-white rounded text-center border-none cursor-pointer hover:bg-indigo-700 no-underline"
                        >⬇ 素材 .zip</a>
                      )}
                    </div>
                  )}
                  {psdStatus === 'error' && (
                    <div className="text-2xs text-red-500">生成失败</div>
                  )}
                  {(psdStatus === 'success' || psdStatus === 'error') && (
                    <button onClick={() => { setPsdTaskId(null); setPsdStatus(null); setPsdPrimaryUrl(null); setPsdZipUrl(null); }}
                      className="w-full py-1 text-2xs bg-gray-200 text-gray-500 rounded border-none cursor-pointer hover:bg-gray-300"
                    >重置</button>
                  )}
                </div>
              )}

              {/* 历史 */}
              {psdHistory.length > 0 && (
                <div>
                  <button onClick={() => setPsdHistoryExpanded(!psdHistoryExpanded)}
                    className="flex items-center gap-1 text-2xs text-gray-400 cursor-pointer border-none bg-transparent hover:text-gray-600"
                  >{psdHistoryExpanded ? '▼' : '▶'} 历史PSD ({psdHistory.length})</button>
                  {psdHistoryExpanded && (
                    <div className="mt-1 space-y-1 max-h-32 overflow-y-auto">
                      {psdHistory.filter((t: any) => t.rawResult?.result?.primary_url).map((t: any) => (
                        <div key={t.id} className="flex items-center gap-2 px-2 py-1 bg-gray-50 rounded border border-gray-200 text-2xs">
                          <span className={`px-1 py-0.5 rounded ${
                            t.status === 'success' ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'
                          }`}>{t.status}</span>
                          <span className="text-gray-400 flex-1 truncate">#{t.slideIndex}</span>
                          {t.rawResult?.result?.primary_url && (
                            <a href={t.rawResult.result.primary_url} target="_blank" rel="noreferrer"
                              className="text-blue-500 hover:text-blue-700 no-underline"
                            >下载</a>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        {/* ════ PPT 导出 ════ */}
        <div className="pt-2 border-t border-gray-200">
          <button onClick={() => setPptExpanded(!pptExpanded)}
            className="flex items-center gap-1 text-xs text-gray-500 cursor-pointer border-none bg-transparent hover:text-gray-700 w-full"
          >{pptExpanded ? '▼' : '▶'} 📄 PPT 导出</button>

          {pptExpanded && (
            <div className="mt-2 space-y-2">
              <p className="text-2xs text-gray-400">将本幻灯片导出为可编辑 PPT 文件</p>

              {/* 提示词 */}
              <textarea value={pptPrompt} onChange={e => setPptPrompt(e.target.value)}
                className="w-full px-2 py-1 text-xs border border-gray-200 rounded outline-none resize-none h-14"
                placeholder="PPT 页面的额外要求（可选）..."
              />

              {/* 包含图片 */}
              <label className="flex items-center gap-2 text-2xs text-gray-500">
                <input type="checkbox" checked={pptIncludeImages} onChange={e => setPptIncludeImages(e.target.checked)}
                  className="rounded border-gray-300"
                />
                包含已生成图片作为参考
              </label>

              {/* 生成/状态 */}
              {!pptTaskId && (
                <button onClick={handlePptGenerate} disabled={pptGenerating}
                  className={`w-full py-1.5 text-xs rounded border-none cursor-pointer ${
                    pptGenerating ? 'bg-gray-300 text-gray-500 cursor-not-allowed' : 'bg-green-600 text-white hover:bg-green-700'
                  }`}
                >{pptGenerating ? '提交中...' : '生成 PPT'}</button>
              )}

              {pptTaskId && (
                <div className="bg-gray-50 rounded p-2 space-y-1">
                  <div className="flex items-center gap-2 text-2xs text-gray-500">
                    <span>任务: {pptTaskId.substring(0, 12)}...</span>
                    <span className={`px-1.5 py-0.5 rounded ${
                      pptStatus === 'success' ? 'bg-green-100 text-green-700'
                      : pptStatus === 'error' ? 'bg-red-100 text-red-700'
                      : 'bg-yellow-100 text-yellow-700'
                    }`}>{pptStatus}</span>
                  </div>
                  {pptStatus === 'queued' && <div className="text-2xs text-gray-400">等待处理...</div>}
                  {pptStatus === 'running' && (
                    <div className="flex items-center gap-2 text-2xs text-gray-400">
                      <span className="w-3 h-3 border-2 border-green-500 border-t-transparent rounded-full animate-spin" />
                      处理中...
                    </div>
                  )}
                  {pptStatus === 'success' && (
                    <div className="flex gap-1 pt-1">
                      {pptPrimaryUrl && (
                        <a href={pptPrimaryUrl} target="_blank" rel="noreferrer"
                          className="flex-1 py-1 text-2xs bg-green-600 text-white rounded text-center border-none cursor-pointer hover:bg-green-700 no-underline"
                        >⬇ 下载 .pptx</a>
                      )}
                      {pptZipUrl && (
                        <a href={pptZipUrl} target="_blank" rel="noreferrer"
                          className="flex-1 py-1 text-2xs bg-green-600 text-white rounded text-center border-none cursor-pointer hover:bg-green-700 no-underline"
                        >⬇ 素材 .zip</a>
                      )}
                    </div>
                  )}
                  {pptStatus === 'error' && (
                    <div className="text-2xs text-red-500">生成失败</div>
                  )}
                  {(pptStatus === 'success' || pptStatus === 'error') && (
                    <button onClick={() => { setPptTaskId(null); setPptStatus(null); setPptPrimaryUrl(null); setPptZipUrl(null); }}
                      className="w-full py-1 text-2xs bg-gray-200 text-gray-500 rounded border-none cursor-pointer hover:bg-gray-300"
                    >重置</button>
                  )}
                </div>
              )}

              {/* 历史 */}
              {pptHistory.length > 0 && (
                <div>
                  <button onClick={() => setPptHistoryExpanded(!pptHistoryExpanded)}
                    className="flex items-center gap-1 text-2xs text-gray-400 cursor-pointer border-none bg-transparent hover:text-gray-600"
                  >{pptHistoryExpanded ? '▼' : '▶'} 历史PPT ({pptHistory.length})</button>
                  {pptHistoryExpanded && (
                    <div className="mt-1 space-y-1 max-h-32 overflow-y-auto">
                      {pptHistory.filter((t: any) => t.rawResult?.result?.primary_url).map((t: any) => (
                        <div key={t.id} className="flex items-center gap-2 px-2 py-1 bg-gray-50 rounded border border-gray-200 text-2xs">
                          <span className={`px-1 py-0.5 rounded ${
                            t.status === 'success' ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'
                          }`}>{t.status}</span>
                          <span className="text-gray-400 flex-1 truncate">#{t.slideIndex}</span>
                          {t.rawResult?.result?.primary_url && (
                            <a href={t.rawResult.result.primary_url} target="_blank" rel="noreferrer"
                              className="text-blue-500 hover:text-blue-700 no-underline"
                            >下载</a>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* 图片放大灯箱 */}
      {lightboxImage && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4"
          onClick={() => setLightboxImage(null)}
        >
          <div className="relative max-w-[90vw] max-h-[90vh] flex flex-col items-center" onClick={e => e.stopPropagation()}>
            <img src={`data:image/png;base64,${lightboxImage}`} alt="放大预览" className="max-w-full max-h-[80vh] rounded-lg shadow-2xl" />
            <div className="flex gap-2 mt-3">
              <button onClick={() => setLightboxImage(null)}
                className="px-4 py-1.5 text-xs bg-white/20 text-white rounded border border-white/30 cursor-pointer hover:bg-white/30"
              >关闭</button>
              <button onClick={() => downloadBase64Image(lightboxImage, `generated_${slideIndex}_${Date.now()}.png`)}
                className="px-4 py-1.5 text-xs bg-blue-600 text-white rounded border-none cursor-pointer hover:bg-blue-700"
              >⬇ 下载</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
