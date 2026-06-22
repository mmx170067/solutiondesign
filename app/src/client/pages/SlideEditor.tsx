import { useState, useEffect, useRef, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import axios from 'axios';
import SlideListPanel from '../components/SlideListPanel.js';
import SlideCanvas from '../components/SlideCanvas.js';
import ImageGenPanel from '../components/ImageGenPanel.js';
import MasterTemplatePanel from '../components/MasterTemplatePanel.js';
import GlobalSlideSettings from '../components/GlobalSlideSettings.js';
import { useToast } from '../components/Toast.js';

const TAB_OPTIONS = [
  { key: 'generate', label: '🎨 生成' },
  { key: 'master', label: '📐 母版' },
  { key: 'global', label: '⚙️ 全局' },
] as const;

type ActiveTab = typeof TAB_OPTIONS[number]['key'];

export default function SlideEditorPage() {
  const { id: projectId, documentId: paramDocId } = useParams();
  const navigate = useNavigate();
  const { toast } = useToast();

  const [documents, setDocuments] = useState<any[]>([]);
  const [activeDocId, setActiveDocId] = useState<string | null>(null);
  const [slides, setSlides] = useState<any[]>([]);
  const [currentSlideIdx, setCurrentSlideIdx] = useState(0);
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);
  const [generatedImages, setGeneratedImages] = useState<Record<string, any[]>>({});
  const [masters, setMasters] = useState<any[]>([]);
  const [activeTab, setActiveTab] = useState<ActiveTab>('generate');
  const [globalSettings, setGlobalSettings] = useState<any>({
    activeMasterId: null,
    aspectRatio: '16:9',
    globalElements: [],
    defaultBackground: null,
  });

  const slidesRef = useRef(slides);
  slidesRef.current = slides;
  const MAX_HISTORY = 50;
  const [undoStack, setUndoStack] = useState<any[][]>([]);
  const [redoStack, setRedoStack] = useState<any[][]>([]);
  const pushHistoryTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const pushHistory = useCallback(() => {
    if (pushHistoryTimer.current) clearTimeout(pushHistoryTimer.current);
    pushHistoryTimer.current = setTimeout(() => {
      setUndoStack(prev => {
        const next = [...prev, slidesRef.current];
        if (next.length > MAX_HISTORY) next.shift();
        return next;
      });
      setRedoStack([]);
    }, 300);
  }, []);

  const handleUndo = useCallback(() => {
    setUndoStack(prev => {
      if (prev.length === 0) return prev;
      const snapshot = prev[prev.length - 1];
      setRedoStack(r => [...r, slidesRef.current]);
      setSlides(snapshot);
      return prev.slice(0, -1);
    });
  }, []);

  const handleRedo = useCallback(() => {
    setRedoStack(prev => {
      if (prev.length === 0) return prev;
      const snapshot = prev[prev.length - 1];
      setUndoStack(u => [...u, slidesRef.current]);
      setSlides(snapshot);
      return prev.slice(0, -1);
    });
  }, []);

  useEffect(() => {
    loadProject();
  }, [projectId]);

  useEffect(() => {
    if (activeDocId) {
      loadSlides();
      loadImages();
    }
  }, [activeDocId]);

  useEffect(() => {
    if (projectId) {
      loadMasters();
      loadGlobalSettings();
    }
  }, [projectId]);

  // 未选中母版时自动设为默认母版
  useEffect(() => {
    if (masters.length > 0 && !globalSettings.activeMasterId && projectId) {
      saveGlobalSettings({ activeMasterId: masters[0].id });
    }
  }, [masters.length, globalSettings.activeMasterId]);

  // 撤销/重做键盘快捷键
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'z' && !e.shiftKey) {
        e.preventDefault();
        handleUndo();
      }
      if ((e.metaKey || e.ctrlKey) && ((e.shiftKey && e.key === 'z') || e.key === 'y')) {
        e.preventDefault();
        handleRedo();
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [handleUndo, handleRedo]);

  const loadProject = async () => {
    try {
      const res = await axios.get(`/api/project/${projectId}`);
      setDocuments(res.data.documents || []);
      const docId = paramDocId || res.data.documents?.[0]?.id || null;
      setActiveDocId(docId);
    } catch {
      navigate('/');
    }
    setLoading(false);
  };

  const loadSlides = async () => {
    try {
      const res = await axios.get(`/api/stage/${activeDocId}/prompts/latest`);
      const slidesData = res.data.output?.slides || [];
      setSlides(slidesData);
    } catch { setSlides([]); }
  };

  const loadImages = async () => {
    if (!activeDocId) return;
    try {
      const res = await axios.get(`/api/image/list/${activeDocId}`);
      const grouped: Record<string, any[]> = {};
      for (const img of res.data.images) {
        const key = `${img.slideIndex}_${img.elementIndex ?? 'full'}`;
        if (!grouped[key]) grouped[key] = [];
        grouped[key].push(img);
      }
      setGeneratedImages(grouped);
    } catch {}
  };

  const loadMasters = async () => {
    try {
      const res = await axios.get(`/api/image/masters/${projectId}`);
      setMasters(res.data.masters || []);
    } catch {}
  };

  const loadGlobalSettings = async () => {
    try {
      const res = await axios.get(`/api/project/${projectId}/slide-settings`);
      setGlobalSettings(res.data);
    } catch {}
  };

  const saveGlobalSettings = async (updates: Partial<any>) => {
    try {
      await axios.put(`/api/project/${projectId}/slide-settings`, updates);
      await loadGlobalSettings();
      toast('全局设置已保存', 'success');
    } catch (e: any) {
      toast('保存失败: ' + (e.response?.data?.error || e.message), 'error');
    }
  };

  const updateSlide = (slideIndex: number, updates: Partial<any>) => {
    pushHistory();
    setSlides(prev => prev.map((s, i) => i === slideIndex ? { ...s, ...updates } : s));
  };

  const updateElement = (slideIndex: number, elementIndex: number, updates: Partial<any>) => {
    pushHistory();
    setSlides(prev => prev.map((s, i) => {
      if (i !== slideIndex) return s;
      const elements = [...(s.elements || [])];
      elements[elementIndex] = { ...elements[elementIndex], ...updates };
      return { ...s, elements };
    }));
  };

  const addElement = (slideIndex: number, type: string) => {
    pushHistory();
    setSlides(prev => prev.map((s, i) => {
      if (i !== slideIndex) return s;
      const newEl: any = { type };
      if (type === 'image') {
        newEl.imagePrompt = '';
        newEl.aspectRatio = '16:9';
        newEl.position = 'full';
      } else if (type === 'bullet_list') {
        newEl.items = [''];
      } else if (type === 'table') {
        newEl.headers = ['列1', '列2'];
        newEl.rows = [['', '']];
      } else {
        newEl.content = '';
      }
      return { ...s, elements: [...(s.elements || []), newEl] };
    }));
  };

  const deleteElement = (slideIndex: number, elementIndex: number) => {
    pushHistory();
    setSlides(prev => prev.map((s, i) => {
      if (i !== slideIndex) return s;
      return { ...s, elements: (s.elements || []).filter((_: any, j: number) => j !== elementIndex) };
    }));
  };

  const addSlide = () => {
    pushHistory();
    const idx = slidesRef.current.length;
    const newSlide = {
      title: `新幻灯片 ${idx + 1}`,
      layout: 'title_content',
      elements: [{ type: 'text', content: '', position: 'full' }],
    };
    setSlides(prev => [...prev, newSlide]);
    setCurrentSlideIdx(idx);
  };

  const deleteSlide = (idx: number) => {
    pushHistory();
    setSlides(prev => prev.filter((_, i) => i !== idx));
    setCurrentSlideIdx(prev => {
      if (prev >= idx && prev > 0) return prev - 1;
      return Math.min(prev, Math.max(0, slidesRef.current.length - 2));
    });
  };

  const moveSlide = (from: number, to: number) => {
    if (to < 0 || to >= slidesRef.current.length) return;
    pushHistory();
    const newSlides = [...slidesRef.current];
    const [moved] = newSlides.splice(from, 1);
    newSlides.splice(to, 0, moved);
    setSlides(newSlides);
    setCurrentSlideIdx(to);
  };

  const save = async () => {
    if (!activeDocId) return;
    setSaving(true);
    try {
      await axios.put(`/api/stage/${activeDocId}/prompts`, { output: { slides } });
      toast('幻灯片已保存', 'success');
    } catch (e: any) {
      toast('保存失败: ' + (e.response?.data?.error || e.message), 'error');
    }
    setSaving(false);
  };

  const activeMaster = masters.find(m => m.id === globalSettings.activeMasterId) || masters[0] || null;

  const [resetting, setResetting] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [generatingElIdx, setGeneratingElIdx] = useState<number | null>(null);

  const ASPECT_MAP: Record<string, string> = {
    '16:9': '1792x1024',
    '4:3': '1024x768',
    '1:1': '1024x1024',
  };

  const handleGenerateElementImage = async (slideIndex: number, elementIndex: number) => {
    const slide = slides[slideIndex];
    const el = slide?.elements?.[elementIndex];
    if (!el?.imagePrompt) return;

    setGeneratingElIdx(elementIndex);
    try {
      const baseImage = activeMaster?.referenceImage || null;
      const aspectRatio = globalSettings?.aspectRatio || '16:9';
      const apiSize = ASPECT_MAP[aspectRatio] || '1792x1024';
      const prompt = el.imagePrompt + `，8K超高分辨率，${apiSize}`;

      let result: any;
      if (baseImage) {
        const res = await axios.post('/api/image/edit', { imageBase64: baseImage, prompt, size: apiSize });
        result = res.data.images[0];
      } else {
        const res = await axios.post('/api/image/generate', { prompt, size: apiSize });
        result = { ...res.data.images[0], fallback: true };
      }

      await axios.post('/api/image/save', {
        documentId: activeDocId!,
        slideIndex,
        elementIndex,
        imageBase64: result.b64_json,
        prompt: el.imagePrompt,
        revisedPrompt: result.revisedPrompt || '',
        params: { mode: baseImage ? 'i2i' : 't2i_fallback', aspectRatio, apiSize },
      });

      updateElement(slideIndex, elementIndex, { imageBase64: result.b64_json });
      await loadImages();
    } catch (e: any) {
      toast('图片生成失败: ' + (e.response?.data?.error || e.message), 'error');
    }
    setGeneratingElIdx(null);
  };

  const resetAllImages = async () => {
    if (!activeDocId) return;
    if (!confirm('确认删除此文档所有已生成的图片？此操作不可撤销。')) return;
    setResetting(true);
    try {
      await axios.delete(`/api/image/all/${activeDocId}`);
      await loadImages();
      toast('已恢复初始状态，所有图片已清除', 'success');
    } catch (e: any) {
      toast('清除失败: ' + (e.response?.data?.error || e.message), 'error');
    }
    setResetting(false);
  };

  const getSlideImage = (slideIndex: number, elementIndex: number | null) => {
    const key = `${slideIndex}_${elementIndex ?? 'full'}`;
    const imgs = generatedImages[key];
    return imgs?.[imgs.length - 1] || null;
  };

  const onImageGenerated = () => {
    loadImages();
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    await Promise.all([loadSlides(), loadImages(), loadMasters(), loadGlobalSettings()]);
    setRefreshing(false);
    toast('已刷新', 'success');
  };

  const handleDeleteImage = async (imageId: string) => {
    try {
      await axios.delete(`/api/image/${imageId}`);
      loadImages();
    } catch {
      toast('删除失败', 'error');
    }
  };

  const currentSlideImages = Object.entries(generatedImages)
    .filter(([key]) => key.startsWith(`${currentSlideIdx}_`))
    .flatMap(([, imgs]) => imgs)
    .sort((a: any, b: any) => a.createdAt - b.createdAt);

  if (loading) {
    return <div className="flex items-center justify-center h-screen"><p className="text-gray-400">加载中...</p></div>;
  }

  const currentSlide = slides[currentSlideIdx] || null;
  const activeDoc = documents.find(d => d.id === activeDocId);

  return (
    <div className="flex flex-col h-screen bg-gray-50">
      {/* 顶栏 */}
      <div className="flex items-center px-4 py-2 bg-white border-b border-gray-200 gap-3 shrink-0 z-10">
        <button onClick={() => navigate(`/project/${projectId}`)} className="bg-none border-none cursor-pointer text-lg p-0.5 text-gray-600">←</button>
        <span className="font-semibold text-sm">幻灯片编辑器</span>
        {activeDoc && (
          <select
            value={activeDocId || ''}
            onChange={e => { setActiveDocId(e.target.value); setCurrentSlideIdx(0); }}
            className="text-xs px-2 py-1 border border-gray-200 rounded bg-white outline-none"
          >
            {documents.map((d: any) => (
              <option key={d.id} value={d.id}>{d.title}</option>
            ))}
          </select>
        )}
        <span className="text-xs text-gray-400 ml-2">{slides.length} 张幻灯片</span>
        <div className="ml-auto flex items-center gap-1">
          <button onClick={handleUndo} disabled={undoStack.length === 0}
            className={`px-2 py-1 text-xs rounded border-none cursor-pointer ${
              undoStack.length === 0 ? 'text-gray-300 cursor-not-allowed' : 'text-gray-500 hover:bg-gray-100'
            }`}
          >↩ 撤销</button>
          <button onClick={handleRedo} disabled={redoStack.length === 0}
            className={`px-2 py-1 text-xs rounded border-none cursor-pointer ${
              redoStack.length === 0 ? 'text-gray-300 cursor-not-allowed' : 'text-gray-500 hover:bg-gray-100'
            }`}
          >↪ 重做</button>
          <button onClick={handleRefresh} disabled={refreshing}
            className={`px-2 py-1 text-xs rounded border-none cursor-pointer ${
              refreshing ? 'text-gray-300 cursor-not-allowed' : 'text-gray-500 hover:bg-gray-100'
            }`}
          >↻ 刷新</button>
          <button onClick={resetAllImages} disabled={resetting}
            className={`px-3 py-1.5 text-xs rounded border-none cursor-pointer ${
              resetting ? 'bg-gray-300 text-gray-500 cursor-not-allowed' : 'bg-orange-50 text-orange-600 border border-orange-200 hover:bg-orange-100'
            }`}
          >{resetting ? '清除中...' : '↺ 恢复初始'}</button>
          <button onClick={save} disabled={saving}
            className={`px-4 py-1.5 text-xs rounded border-none cursor-pointer ${
              saving ? 'bg-gray-300 text-gray-500 cursor-not-allowed' : 'bg-blue-600 text-white hover:bg-blue-700'
            }`}
          >{saving ? '保存中...' : '💾 保存'}</button>
        </div>
      </div>

      {/* 主体三栏 */}
      <div className="flex flex-1 overflow-hidden">
        {/* 左侧：幻灯片列表 */}
        <div className="w-56 min-w-[180px] border-r border-gray-200 bg-white flex flex-col shrink-0">
          <SlideListPanel
            slides={slides}
            currentIdx={currentSlideIdx}
            onSelect={setCurrentSlideIdx}
            onAdd={addSlide}
            onDelete={deleteSlide}
            onMove={moveSlide}
            getSlideImage={getSlideImage}
          />
        </div>

        {/* 中间：编辑画布 */}
        <div className="flex-1 flex flex-col overflow-hidden min-w-[300px]">
          {currentSlide ? (
            <SlideCanvas
              slide={currentSlide}
              slideIndex={currentSlideIdx}
              updateSlide={(updates) => updateSlide(currentSlideIdx, updates)}
              updateElement={(elIdx, updates) => updateElement(currentSlideIdx, elIdx, updates)}
              addElement={(type) => addElement(currentSlideIdx, type)}
              deleteElement={(elIdx) => deleteElement(currentSlideIdx, elIdx)}
              generatedImage={getSlideImage(currentSlideIdx, null)}
              elementImages={currentSlide.elements?.map((_: any, i: number) => getSlideImage(currentSlideIdx, i)) || []}
              globalSettings={globalSettings}
              masters={masters}
              onUpdateOverride={(overrides) => updateSlide(currentSlideIdx, overrides)}
              onGenerateElementImage={handleGenerateElementImage}
              generatingElIdx={generatingElIdx}
            />
          ) : (
            <div className="flex items-center justify-center h-full text-gray-400 text-sm">
              {slides.length === 0 ? '暂无幻灯片，点击左侧 + 新建' : '选择一张幻灯片开始编辑'}
            </div>
          )}
        </div>

        {/* 右侧：操作面板 */}
        <div className="w-[360px] min-w-[320px] border-l border-gray-200 bg-white flex flex-col shrink-0">
          {/* Tab 栏 */}
          <div className="flex border-b border-gray-200 shrink-0">
            {TAB_OPTIONS.map(tab => (
              <button key={tab.key} onClick={() => setActiveTab(tab.key)}
                className={`flex-1 py-2 text-xs text-center border-none cursor-pointer ${
                  activeTab === tab.key
                    ? 'text-blue-600 border-b-2 border-blue-600 bg-white font-medium'
                    : 'text-gray-500 bg-gray-50 hover:bg-gray-100'
                }`}
              >{tab.label}</button>
            ))}
          </div>

          {/* 内容区 */}
          <div className="flex-1 overflow-hidden">
            {activeTab === 'generate' && currentSlide && (
              <ImageGenPanel
                slide={currentSlide}
                slideIndex={currentSlideIdx}
                master={activeMaster}
                globalSettings={globalSettings}
                onImageGenerated={onImageGenerated}
                onElementImageAccepted={(_, elIdx, b64) => updateElement(currentSlideIdx, elIdx, { imageBase64: b64 })}
                getSlideImage={getSlideImage}
                documentId={activeDocId!}
                allSlideImages={currentSlideImages}
                onDeleteImage={handleDeleteImage}
              />
            )}
            {activeTab === 'master' && (
              <MasterTemplatePanel
                projectId={projectId!}
                masters={masters}
                activeMasterId={globalSettings.activeMasterId}
                onSelectMaster={(id) => saveGlobalSettings({ activeMasterId: id })}
                onMastersChange={loadMasters}
                onSetAsActiveMaster={(id) => saveGlobalSettings({ activeMasterId: id })}
              />
            )}
            {activeTab === 'global' && (
              <GlobalSlideSettings
                projectId={projectId!}
                settings={globalSettings}
                masters={masters}
                onSave={saveGlobalSettings}
              />
            )}
            {activeTab === 'generate' && !currentSlide && (
              <div className="flex items-center justify-center h-full text-gray-400 text-xs">选择幻灯片后生成图片</div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
