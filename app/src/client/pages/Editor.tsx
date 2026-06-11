import { useState, useEffect, useCallback, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import axios from 'axios';
import ChatPanel from '../components/ChatPanel.js';
import UploadZone from '../components/UploadZone.js';
import StageIndicator from '../components/StageIndicator.js';
import DocumentTree from '../components/DocumentTree.js';
import KnowledgeList from '../components/KnowledgeList.js';
import ExportPanel from '../components/ExportPanel.js';
import ImagePanel from '../components/ImagePanel.js';
import FragmentPanel from '../components/FragmentPanel.js';
import SnapshotPanel from '../components/SnapshotPanel.js';
import TemplatePanel from '../components/TemplatePanel.js';
import StageReview from '../components/StageReview.js';

const STAGES = [
  { key: 'ideation', label: '构思', icon: '💡' },
  { key: 'outline', label: '大纲', icon: '📋' },
  { key: 'content', label: '内容', icon: '✍️' },
  { key: 'prompts', label: '提示词', icon: '🎨' },
  { key: 'images', label: '生图', icon: '🖼️' },
  { key: 'render', label: '导出', icon: '📦' },
];

export default function EditorPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [project, setProject] = useState<any>(null);
  const [document, setDocument] = useState<any>(null);
  const [currentStage, setCurrentStage] = useState(0);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saveMsg, setSaveMsg] = useState('');
  const [error, setError] = useState('');
  const [completedStages, setCompletedStages] = useState<Set<number>>(new Set());
  const hasUnsaved = useRef(false);

  useEffect(() => { loadProject(); }, [id]);

  useEffect(() => {
    const handler = (e: BeforeUnloadEvent) => {
      if (hasUnsaved.current) { e.preventDefault(); }
    };
    window.addEventListener('beforeunload', handler);
    return () => window.removeEventListener('beforeunload', handler);
  }, []);

  const loadProject = async () => {
    try {
      const res = await axios.get(`/api/project/${id}`);
      setProject(res.data.project);
      if (res.data.document) {
        setDocument(res.data.document);
      }
    } catch (e) {
      navigate('/');
    }
    setLoading(false);
  };

  const saveDocument = useCallback(async (doc: any, showMsg = true) => {
    setSaving(true);
    setError('');
    try {
      const updated = {
        ...doc,
        meta: {
          ...doc?.meta, title: project?.name || '未命名方案', author: 'SolutionDesign',
          date: new Date().toISOString(), version: (doc?.version || 0) + 1,
        },
      };
      await axios.put(`/api/project/${id}/document`, { content: updated });
      setDocument(updated);
      hasUnsaved.current = false;
      if (showMsg) { setSaveMsg('已保存'); setTimeout(() => setSaveMsg(''), 2000); }
    } catch (e: any) {
      setError(e.response?.data?.error || '保存失败');
    }
    setSaving(false);
  }, [id, project?.name]);

  const takeSnapshot = useCallback(async (stage: string) => {
    try {
      await axios.post(`/api/project/${id}/snapshot`, { stage });
    } catch (e) { /* snapshot is non-critical */ }
  }, [id]);

  const handleStructuredOutput = useCallback(async (data: any) => {
    const stageKey = STAGES[currentStage].key;
    let updatedDoc = document;
    if (stageKey === 'ideation') {
      updatedDoc = {
        meta: { title: data.title || project?.name, author: 'SolutionDesign', date: new Date().toISOString(), version: 1, language: 'zh', phase: 'proposal', docType: 'proposal' },
        structure: [], assets: [], stylePack: null, updatedAt: Date.now(), version: 1,
      };
      setDocument(updatedDoc);
      hasUnsaved.current = true;
    } else if ((stageKey === 'outline' || stageKey === 'content') && data.nodes) {
      updatedDoc = { ...document, structure: data.nodes };
      setDocument(updatedDoc);
      hasUnsaved.current = true;
    } else if (stageKey === 'prompts' && data.prompts) {
      updatedDoc = { ...document, prompts: data.prompts };
      setDocument(updatedDoc);
      hasUnsaved.current = true;
    }
    // 保存阶段输出
    try { await axios.put(`/api/stage/${id}/${stageKey}`, { output: data }); } catch {}
    await saveDocument(updatedDoc, false);
    await takeSnapshot(stageKey);
    setCompletedStages(prev => new Set(prev).add(currentStage));
    if (currentStage < STAGES.length - 1) {
      setCurrentStage(s => s + 1);
    }
  }, [currentStage, document, project?.name, saveDocument, takeSnapshot, id]);

  const saveCurrent = () => {
    if (document) saveDocument(document);
  };

  const btnPrimary: React.CSSProperties = {
    padding: '6px 16px', background: '#1a73e8', color: 'white', border: 'none', borderRadius: 4, fontSize: 13, cursor: 'pointer',
  };

  const renderRightPanel = () => {
    const stageKey = STAGES[currentStage].key;

    // Stages 4-5-6: 生图/导出 专用面板
    if (stageKey === 'images') {
      return <ImagePanel projectId={id!} />;
    }
    if (stageKey === 'render') {
      return <ExportPanel projectId={id!} projectName={project?.name || '方案'} />;
    }

    // Stages 0-3: tabs for structure/knowledge/fragments/templates/snapshots/stages
    const tabs = [
      { key: 'structure', label: '文档' },
      { key: 'stages', label: '阶段输出' },
      { key: 'knowledge', label: '知识库' },
      { key: 'fragments', label: '片段库' },
      { key: 'templates', label: '模板' },
      { key: 'snapshots', label: '快照' },
    ] as const;
    type TabKey = (typeof tabs)[number]['key'];

    return (
      <>
        <div style={{ display: 'flex', borderBottom: '1px solid #eee', background: 'white', flexShrink: 0, overflowX: 'auto' }}>
          {tabs.map(tab => (
            <button
              key={tab.key}
              onClick={() => setRightTab(tab.key as TabKey)}
              style={{
                flexShrink: 0, padding: '8px 14px', border: 'none', cursor: 'pointer', fontSize: 12,
                background: rightTab === tab.key ? '#fafafa' : 'white',
                color: rightTab === tab.key ? '#1a73e8' : '#666',
                fontWeight: rightTab === tab.key ? 600 : 400,
                borderBottom: rightTab === tab.key ? '2px solid #1a73e8' : '2px solid transparent',
                transition: 'all 0.15s',
              }}
            >{tab.label}</button>
          ))}
        </div>
        <div style={{ flex: 1, overflow: 'auto' }}>
          {rightTab === 'structure' ? (
            <div style={{ padding: 12 }}>
              <UploadZone projectId={id!} />
              <div style={{ marginTop: 12 }}>
                <DocumentTree
                  nodes={document?.structure || []}
                  onChange={(nodes) => {
                    const updated = { ...document, structure: nodes };
                    setDocument(updated);
                    hasUnsaved.current = true;
                  }}
                />
              </div>
            </div>
          ) : rightTab === 'stages' ? (
            <StageReview projectId={id!} onApply={(stage, output) => {
              // 将修正后的阶段输出应用到文档
              if (stage === 'ideation') {
                const updated = {
                  meta: { ...document?.meta, title: output.title },
                  structure: document?.structure || [],
                  assets: document?.assets || [],
                  stylePack: document?.stylePack || null,
                  updatedAt: Date.now(),
                };
                setDocument(updated);
                hasUnsaved.current = true;
              } else if ((stage === 'outline' || stage === 'content') && output.nodes) {
                const updated = { ...document, structure: output.nodes };
                setDocument(updated);
                hasUnsaved.current = true;
              } else if (stage === 'prompts' && output.prompts) {
                const updated = { ...document, prompts: output.prompts };
                setDocument(updated);
                hasUnsaved.current = true;
              }
            }} />
          ) : rightTab === 'knowledge' ? (
            <KnowledgeList projectId={id!} />
          ) : rightTab === 'fragments' ? (
            <FragmentPanel onSelect={(content) => {
              // Insert fragment into chat input (via global event)
              window.dispatchEvent(new CustomEvent('sd-insert-fragment', { detail: content }));
            }} />
          ) : rightTab === 'templates' ? (
            <TemplatePanel projectId={id!} onApplied={loadProject} />
          ) : (
            <SnapshotPanel projectId={id!} onRestore={loadProject} />
          )}
        </div>
      </>
    );
  };

  const [rightTab, setRightTab] = useState<string>('structure');

  if (loading) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100vh' }}>
        <p style={{ color: '#999' }}>加载中...</p>
      </div>
    );
  }

  if (!project) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100vh' }}>
        <div style={{ textAlign: 'center' }}>
          <p style={{ color: '#999', marginBottom: 16 }}>项目未找到</p>
          <button onClick={() => navigate('/')} style={btnPrimary}>返回首页</button>
        </div>
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100vh', background: '#fafafa' }}>
      <div style={{
        display: 'flex', alignItems: 'center', padding: '8px 16px', background: 'white',
        borderBottom: '1px solid #eee', gap: 12, flexShrink: 0,
      }}>
        <button onClick={() => {
          if (hasUnsaved.current) {
            if (!confirm('有未保存的更改，确定离开？')) return;
          }
          navigate('/');
        }} style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: 18, padding: '2px 4px' }}>←</button>

        <span style={{ fontWeight: 600, fontSize: 15 }}>{project?.name || '项目'}</span>
        <StageIndicator stages={STAGES} current={currentStage} completed={completedStages} onChange={setCurrentStage} />

        <div style={{ marginLeft: 'auto', display: 'flex', gap: 8, alignItems: 'center' }}>
          {error && <span style={{ fontSize: 12, color: '#e53935' }}>{error}</span>}
          <span style={{ fontSize: 12, color: saveMsg ? '#34a853' : 'transparent', transition: 'color 0.3s' }}>
            {saveMsg || '　'}
          </span>
          <button onClick={() => navigate('/settings')} title="设置" style={{
            background: 'none', border: 'none', cursor: 'pointer', fontSize: 16, padding: '2px 4px', color: '#666',
          }}>⚙️</button>
          <button onClick={saveCurrent} disabled={saving} style={{
            ...btnPrimary, opacity: saving ? 0.6 : 1,
          }}>
            {saving ? '保存中...' : '保存'}
          </button>
        </div>
      </div>

      <div style={{ display: 'flex', flex: 1, overflow: 'hidden' }}>
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', borderRight: '1px solid #eee', background: 'white', minWidth: 0 }}>
          <ChatPanel
            projectId={id!}
            stage={STAGES[currentStage].key}
            document={document}
            onStageComplete={handleStructuredOutput}
          />
        </div>

        <div style={{ width: '45%', display: 'flex', flexDirection: 'column', background: '#fafafa', minWidth: 0 }}>
          {renderRightPanel()}
        </div>
      </div>
    </div>
  );
}
