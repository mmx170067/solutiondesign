import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import axios from 'axios';
import ChatPanel from '../components/ChatPanel.js';
import ExportPanel from '../components/ExportPanel.js';
import StageReview from '../components/StageReview.js';
import DocRefPanel from '../components/DocRefPanel.js';
import PreviewPanel from '../components/PreviewPanel.js';
import NodeSelectorPanel from '../components/NodeSelectorPanel.js';
import { useToast } from '../components/Toast.js';
import { DOC_TYPES, DOC_CATEGORIES, STAGES } from '@solutiondesign/shared';

const CATEGORY_LABELS: Record<string, string> = {
  sales: '销售类', tech: '技术类', project: '项目类', ops: '运维类',
};

const LABELS: Record<string, string> = {
  visit_report: '拜访纪要', opportunity_assessment: '商机评估', solution_concept: '方案构想',
  bidding: '投标方案', presentation_script: '述标讲稿', clarification_letter: '答疑函',
  quotation: '报价方案', detailed_design: '详细设计', implementation_plan: '实施方案',
  acceptance_report: '验收报告', project_initiation: '立项报告', project_summary: '项目总结',
  feasibility_report: '可行性报告', ops_manual: '运维手册', emergency_plan: '应急预案',
};

const CATEGORY_ICONS: Record<string, string> = {
  sales: '💼', tech: '⚙️', project: '📊', ops: '🔧',
};

const STAGE_LABELS: Record<string, string> = {
  ideation: '构思', outline: '大纲', content: '内容', prompts: '幻灯片', export: '导出',
};

export default function EditorPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [project, setProject] = useState<any>(null);
  const [documents, setDocuments] = useState<any[]>([]);
  const [activeDocId, setActiveDocId] = useState<string | null>(null);
  const [stageRefreshKey, setStageRefreshKey] = useState(0);
  const [currentStage, setCurrentStage] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const { toast } = useToast();
  const [addChildParentId, setAddChildParentId] = useState<string | null>(null);
  const [docSearch, setDocSearch] = useState('');
  const [outlineNodes, setOutlineNodes] = useState<any[]>([]);
  const [selectedNodeIds, setSelectedNodeIds] = useState<string[]>([]);

  useEffect(() => { loadProject(); }, [id]);

  const stageKey = STAGES[currentStage];

  // 加载大纲节点用于节点选择面板
  useEffect(() => {
    if (activeDocId && (stageKey === 'content' || stageKey === 'prompts' || stageKey === 'export')) {
      axios.get(`/api/stage/${activeDocId}/outline/latest`).then(r => {
        const nodes = r.data.output?.chapters || [];
        setOutlineNodes(nodes);
      }).catch(() => {});
    } else {
      setOutlineNodes([]);
    }
  }, [activeDocId, currentStage]);

  const loadProject = async () => {
    try {
      const res = await axios.get(`/api/project/${id}`);
      setProject(res.data.project);
      const docs = res.data.documents || [];
      setDocuments(docs);
      if (docs.length > 0) setActiveDocId(docs[0].id);
    } catch {
      navigate('/');
    }
    setLoading(false);
  };

  const addDoc = async (docType: string, parentId?: string) => {
    const label = LABELS[docType] || docType;
    try {
      const res = await axios.post(`/api/project/${id}/document`, { docType, title: `新${label}`, parentId });
      const newDoc = { id: res.data.id, docType, title: `新${label}`, status: 'active', parentId: parentId || null, sortOrder: documents.length };
      setDocuments(prev => [...prev, newDoc]);
      setActiveDocId(newDoc.id);
      toast(`已创建${label}`, 'success');
    } catch (e: any) { toast(e.response?.data?.error || '创建失败', 'error'); }
  };

  const activeDoc = documents.find(d => d.id === activeDocId);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-screen">
        <p className="text-gray-400">加载中...</p>
      </div>
    );
  }

  if (!project) {
    return (
      <div className="flex items-center justify-center h-screen">
        <div className="text-center">
          <p className="text-gray-400 mb-4">项目未找到</p>
          <button onClick={() => navigate('/')} className="px-4 py-1.5 bg-blue-600 text-white rounded text-sm cursor-pointer">返回首页</button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-screen bg-gray-50">
      {/* 顶栏 */}
      <div className="flex items-center px-4 py-2 bg-white border-b border-gray-200 gap-3 shrink-0">
        <button onClick={() => navigate('/')} className="bg-none border-none cursor-pointer text-lg p-0.5 text-gray-600">←</button>
        <span className="font-semibold text-sm">{project?.name}</span>

        {/* 阶段指示器 */}
        <div className="flex items-center gap-1 ml-4">
          {STAGES.map((s, i) => (
            <button
              key={s}
              onClick={() => setCurrentStage(i)}
              className={`px-3 py-1 text-xs rounded border-none cursor-pointer whitespace-nowrap ${
                i === currentStage ? 'bg-blue-600 text-white font-semibold' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
              }`}
            >{STAGE_LABELS[s] || s}</button>
          ))}
        </div>

        <div className="ml-auto flex items-center gap-2">
          {error && <span className="text-xs text-red-500">{error}</span>}
          {stageKey === 'prompts' && activeDoc && (
            <button onClick={() => navigate(`/project/${id}/slides/${activeDocId}`)}
              className="px-2 py-1 text-xs bg-purple-50 text-purple-600 rounded border border-purple-200 cursor-pointer hover:bg-purple-100 font-medium"
              title="幻灯片编辑器"
            >🎨 幻灯片</button>
          )}
          <button onClick={() => navigate('/debug')} className="bg-none border-none cursor-pointer text-sm p-0.5 text-gray-400 hover:text-gray-600" title="Debug">🐛</button>
          <button onClick={() => navigate('/settings')} className="bg-none border-none cursor-pointer text-sm p-0.5 text-gray-500" title="设置">⚙️</button>
        </div>
      </div>

      {/* 主体 */}
      <div className="flex flex-1 overflow-hidden">
        {/* 左侧：文档树 */}
        <div className="w-48 min-w-[160px] bg-gray-50 border-r border-gray-200 flex flex-col shrink-0">
          <div className="flex items-center justify-between px-3 py-2 border-b border-gray-200">
            <span className="text-xs font-semibold text-gray-500 uppercase tracking-wide">文档</span>
          </div>
          <div className="px-2 pt-1.5">
            <input value={docSearch} onChange={e => setDocSearch(e.target.value)}
              placeholder="搜索文档..."
              className="w-full px-2 py-1 text-xs border border-gray-200 rounded outline-none bg-white"
            />
          </div>
          <div className="flex-1 overflow-y-auto p-1.5">
            <DocTree items={documents} parentId={null} depth={0} activeDocId={activeDocId} onSelect={setActiveDocId} onAddChild={(id) => setAddChildParentId(id)} projectId={id!} onDeleted={() => { loadProject(); setError(''); }} search={docSearch} />
          </div>
          <DocTypeSelector onSelect={(t) => addDoc(t, addChildParentId || undefined)} contextParentId={addChildParentId} contextTitle={addChildParentId ? documents.find(d => d.id === addChildParentId)?.title : undefined} onClearContext={() => setAddChildParentId(null)} />
        </div>

        {/* 左中：章节选择 + 阶段状态 */}
        <div className="w-56 min-w-[180px] border-r border-gray-200 flex flex-col shrink-0">
          {activeDoc ? (
            <NodeSelectorPanel
              documentId={activeDocId!}
              outlineNodes={outlineNodes}
              selectedNodeIds={selectedNodeIds}
              onSelectionChange={setSelectedNodeIds}
              currentStage={stageKey}
              onStageSelect={(s) => setCurrentStage(STAGES.indexOf(s as typeof STAGES[number]))}
            />
          ) : (
            <div className="flex items-center justify-center h-full text-gray-300 text-xs">选择文档</div>
          )}
        </div>

        {/* 中：聊天面板 */}
        <div className="flex-1 flex flex-col bg-white border-r border-gray-200 min-w-[280px]">
          {activeDoc ? (
            <ChatPanel documentId={activeDocId!} docType={activeDoc.docType} stage={stageKey}
              selectedNodeIds={selectedNodeIds}
              onSelectionChange={setSelectedNodeIds}
              onStageOutputUpdate={() => setStageRefreshKey(k => k + 1)} />
          ) : (
            <div className="flex items-center justify-center h-full">
              <div className="text-center">
                <p className="text-gray-400 text-sm mb-4">项目暂无文档</p>
                <DocTypeSelectorInline onSelect={addDoc} />
              </div>
            </div>
          )}
        </div>

        {/* 右：预览/阶段输出/引用 */}
        <div className="w-[38%] min-w-[340px] flex flex-col bg-gray-50">
          {stageKey === 'export' ? (
            <ExportPanel documentId={activeDocId!} projectId={id!} projectName={project?.name || '项目'} documents={documents}
              selectedNodeIds={selectedNodeIds} outlineNodes={outlineNodes} onSelectionChange={setSelectedNodeIds} />
          ) : activeDoc ? (
            <RightPanel documentId={activeDocId!} stageKey={stageKey} refreshSignal={stageRefreshKey}
              selectedNodeIds={selectedNodeIds} outlineNodes={outlineNodes} onSelectionChange={setSelectedNodeIds}
              onRefresh={() => setStageRefreshKey(k => k + 1)} />
          ) : (
            <div className="flex items-center justify-center h-full text-gray-400 text-sm">选择文档查看内容</div>
          )}
        </div>
      </div>
    </div>
  );
}

function DocTree({ items, parentId, depth, activeDocId, onSelect, onAddChild, projectId, onDeleted, search }: {
  items: any[]; parentId: string | null; depth: number; activeDocId: string | null;
  onSelect: (id: string) => void; onAddChild: (id: string) => void; projectId: string; onDeleted: () => void; search?: string;
}) {
  const children = items.filter(d => (d.parentId || null) === parentId);
  if (children.length === 0) return null;

  const filtered = search?.trim()
    ? children.filter(d => d.title.includes(search) || d.docType.includes(search))
    : children;

  if (filtered.length === 0 && depth > 0) return null;

  return (
    <div>
      {filtered.map(doc => (
        <DocTreeNode key={doc.id} doc={doc} items={items} depth={depth} activeDocId={activeDocId} onSelect={onSelect} onAddChild={onAddChild} projectId={projectId} onDeleted={onDeleted} search={search} />
      ))}
    </div>
  );
}

function DocTreeNode({ doc, items, depth, activeDocId, onSelect, onAddChild, projectId, onDeleted, search }: {
  doc: any; items: any[]; depth: number; activeDocId: string | null;
  onSelect: (id: string) => void; onAddChild: (id: string) => void; projectId: string; onDeleted: () => void; search?: string;
}) {
  const [expanded, setExpanded] = useState(true);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const hasChildren = items.some(d => d.parentId === doc.id);

  const handleDelete = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!confirmingDelete) { setConfirmingDelete(true); return; }
    try {
      await axios.delete(`/api/project/${projectId}/document/${doc.id}`);
      onDeleted();
    } catch {}
    setConfirmingDelete(false);
  };

  return (
    <div>
      <div
        onClick={() => onSelect(doc.id)}
        className={`flex items-center gap-1 px-2.5 py-1.5 rounded mb-0.5 cursor-pointer text-xs transition-colors group ${
          doc.id === activeDocId ? 'bg-blue-100 text-blue-700' : 'hover:bg-gray-100 text-gray-700'
        }`}
        style={{ paddingLeft: 8 + depth * 14 }}
      >
        {hasChildren ? (
          <span onClick={e => { e.stopPropagation(); setExpanded(!expanded); }} className="text-gray-400 shrink-0 w-3 cursor-pointer">
            {expanded ? '▼' : '▶'}
          </span>
        ) : (
          <span className="text-gray-300 shrink-0 w-3">·</span>
        )}
        <div className="flex-1 min-w-0">
          <div className="font-medium truncate">{doc.title}</div>
          <div className="text-gray-400 text-xs mt-0.5">{LABELS[doc.docType] || doc.docType}</div>
        </div>
        <button
          onClick={e => { e.stopPropagation(); onAddChild(doc.id); }}
          className="shrink-0 w-4 h-4 flex items-center justify-center rounded text-gray-300 hover:text-blue-500 hover:bg-blue-50 border-none cursor-pointer text-xs opacity-0 group-hover:opacity-100"
          title="添加子文档"
        >+</button>
        <button onClick={handleDelete}
          className={`shrink-0 border-none cursor-pointer text-xs px-1 rounded opacity-0 group-hover:opacity-100 transition-opacity ${
            confirmingDelete ? 'bg-red-500 text-white' : 'bg-transparent text-gray-300 hover:text-red-500'
          }`}
          title="删除文档"
        >{confirmingDelete ? '确认' : '✕'}</button>
      </div>
      {hasChildren && expanded && (
        <DocTree items={items} parentId={doc.id} depth={depth + 1} activeDocId={activeDocId} onSelect={onSelect} onAddChild={onAddChild} projectId={projectId} onDeleted={onDeleted} search={search} />
      )}
    </div>
  );
}

function DocTypeSelectorInline({ onSelect }: { onSelect: (t: string) => void }) {
  const [search, setSearch] = useState('');

  const filtered = search.trim()
    ? DOC_TYPES.filter(dt => {
        const label = LABELS[dt] || dt;
        return label.includes(search) || dt.includes(search);
      })
    : DOC_TYPES;

  const grouped: Record<string, string[]> = {};
  for (const dt of filtered) {
    const cat = Object.entries(DOC_CATEGORIES).find(([, types]) => (types as readonly string[]).includes(dt))?.[0] || 'sales';
    if (!grouped[cat]) grouped[cat] = [];
    grouped[cat].push(dt);
  }

  return (
    <div className="w-80 mx-auto">
      <p className="text-sm font-medium text-gray-700 mb-3">选择文档类型开始</p>
      <input value={search} onChange={e => setSearch(e.target.value)}
        placeholder="搜索文档类型..."
        className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg outline-none mb-3 bg-gray-50"
        autoFocus
      />
      <div className="max-h-72 overflow-y-auto space-y-1">
        {Object.entries(grouped).map(([cat, types]) => types.length > 0 && (
          <div key={cat}>
            <div className="text-2xs font-semibold text-gray-400 uppercase tracking-wider px-1 py-1">
              {CATEGORY_ICONS[cat]} {CATEGORY_LABELS[cat] || cat}
            </div>
            {types.map(dt => (
              <button key={dt} onClick={() => onSelect(dt)}
                className="w-full text-left px-3 py-2 text-sm hover:bg-blue-50 text-gray-700 border-none cursor-pointer flex items-center gap-2 rounded"
              >
                <span className="text-gray-300">·</span>
                <div>
                  <div className="font-medium text-gray-800">{LABELS[dt] || dt}</div>
                  <div className="text-2xs text-gray-400">{dt}</div>
                </div>
              </button>
            ))}
          </div>
        ))}
        {Object.keys(grouped).length === 0 && <p className="text-xs text-gray-400 text-center py-4">无匹配结果</p>}
      </div>
    </div>
  );
}

function DocTypeSelector({ onSelect, contextParentId, contextTitle, onClearContext }: {
  onSelect: (t: string) => void; contextParentId?: string | null; contextTitle?: string; onClearContext?: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');

  const filtered = search.trim()
    ? DOC_TYPES.filter(dt => {
        const label = LABELS[dt] || dt;
        return label.includes(search) || dt.includes(search);
      })
    : DOC_TYPES;

  const grouped: Record<string, string[]> = {};
  for (const dt of filtered) {
    const cat = Object.entries(DOC_CATEGORIES).find(([, types]) => (types as readonly string[]).includes(dt))?.[0] || 'sales';
    if (!grouped[cat]) grouped[cat] = [];
    grouped[cat].push(dt);
  }

  return (
    <div className="relative p-1.5 border-t border-gray-200">
      {contextParentId && (
        <div className="flex items-center gap-1 px-2 py-1 mb-1 bg-blue-50 rounded text-2xs text-blue-600">
          <span className="flex-1 truncate">子文档 → {contextTitle || ''}</span>
          <button onClick={() => onClearContext?.()} className="bg-none border-none cursor-pointer text-blue-400 hover:text-blue-600 text-xs">✕</button>
        </div>
      )}
      <button
        onClick={() => { setOpen(!open); setSearch(''); }}
        className="w-full py-1.5 text-xs bg-blue-50 text-blue-600 rounded border border-blue-200 cursor-pointer hover:bg-blue-100 font-medium"
      >+ 新建{contextParentId ? '子' : ''}文档</button>
      {open && (
        <>
          <div className="fixed inset-0 z-10" onClick={() => setOpen(false)} />
          <div className="absolute bottom-full left-1.5 right-1.5 mb-1 bg-white rounded-lg border border-gray-200 shadow-xl z-20 max-h-80 flex flex-col animate-fadeIn">
            <div className="p-2 border-b border-gray-100">
              <input
                value={search} onChange={e => setSearch(e.target.value)}
                placeholder="搜索文档类型..."
                className="w-full px-2.5 py-1.5 text-xs border border-gray-200 rounded outline-none bg-gray-50"
                autoFocus
              />
            </div>
            <div className="overflow-y-auto flex-1">
              {Object.entries(grouped).map(([cat, types]) => types.length > 0 && (
                <div key={cat}>
                  <div className="px-3 py-1.5 text-2xs font-semibold text-gray-400 uppercase tracking-wider bg-gray-50 sticky top-0">
                    {CATEGORY_ICONS[cat]} {CATEGORY_LABELS[cat] || cat}
                  </div>
                  {types.map(dt => (
                    <button
                      key={dt}
                      onClick={() => { onSelect(dt); setOpen(false); }}
                      className="w-full text-left px-3 py-2 text-xs hover:bg-blue-50 text-gray-700 border-none cursor-pointer flex items-start gap-2"
                    >
                      <span className="mt-0.5 text-gray-300">·</span>
                      <div>
                        <div className="font-medium text-gray-800">{LABELS[dt] || dt}</div>
                        <div className="text-2xs text-gray-400 mt-0.5">{dt}</div>
                      </div>
                    </button>
                  ))}
                </div>
              ))}
              {Object.keys(grouped).length === 0 && (
                <div className="px-3 py-6 text-center text-xs text-gray-400">无匹配结果</div>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}

function RightPanel({ documentId, stageKey, refreshSignal, selectedNodeIds, outlineNodes, onSelectionChange, onRefresh }: {
  documentId: string; stageKey: string; refreshSignal: number;
  selectedNodeIds: string[]; outlineNodes: any[]; onSelectionChange: (ids: string[]) => void;
  onRefresh?: () => void;
}) {
  const [tab, setTab] = useState<'preview' | 'outputs' | 'refs'>('preview');
  const [refreshKey, setRefreshKey] = useState(0);
  useEffect(() => { setRefreshKey(k => k + 1); }, [documentId, stageKey, refreshSignal]);
  return (
    <>
      <div className="flex border-b border-gray-200 bg-white shrink-0 items-center">
        <button onClick={() => setTab('preview')}
          className={`px-3.5 py-2 text-xs border-none cursor-pointer ${
            tab === 'preview' ? 'text-blue-600 font-semibold border-b-2 border-blue-600 bg-gray-50' : 'text-gray-500 bg-white'
          }`}
        >预览</button>
        <button onClick={() => setTab('outputs')}
          className={`px-3.5 py-2 text-xs border-none cursor-pointer ${
            tab === 'outputs' ? 'text-blue-600 font-semibold border-b-2 border-blue-600 bg-gray-50' : 'text-gray-500 bg-white'
          }`}
        >阶段输出</button>
        <button onClick={() => setTab('refs')}
          className={`px-3.5 py-2 text-xs border-none cursor-pointer ${
            tab === 'refs' ? 'text-blue-600 font-semibold border-b-2 border-blue-600 bg-gray-50' : 'text-gray-500 bg-white'
          }`}
        >引用</button>
        <button onClick={onRefresh}
          className="ml-auto px-2 py-1 text-xs border-none cursor-pointer text-gray-400 hover:text-blue-600 hover:bg-gray-100 rounded mr-1"
          title="刷新全部阶段数据"
        >↻</button>
      </div>
      <div className="flex-1 overflow-auto">
        {tab === 'preview' && <PreviewPanel documentId={documentId} refreshKey={refreshKey}
          selectedNodeIds={selectedNodeIds} outlineNodes={outlineNodes} />}
        {tab === 'outputs' && <StageReview documentId={documentId}
          selectedNodeIds={selectedNodeIds} outlineNodes={outlineNodes} />}
        {tab === 'refs' && <DocRefPanel documentId={documentId} />}
      </div>
    </>
  );
}
