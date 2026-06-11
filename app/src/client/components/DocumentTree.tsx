import { useState, useCallback, useRef } from 'react';

interface ContentBlock {
  type: string; text?: string; items?: string[]; headers?: string[];
  rows?: string[][]; caption?: string; assetId?: string; language?: string;
  code?: string; variant?: string; key?: string; label?: string;
  defaultValue?: string; latex?: string;
}

interface RenderHints {
  ppt: { slideType: string; layout: string; imageTextRatio: number };
  word: { headingLevel: number; style: string; pageBreak: boolean; tocEntry: boolean };
  excel: { sheetName: string };
}

interface DocumentNode {
  id: string; type: string; title: string; children: DocumentNode[];
  contentBlocks: ContentBlock[];
  renderHints: RenderHints;
  metadata: { phase: string; docType: string; confidence: number; needsReview: boolean; placeholders: any[] };
}

interface Props {
  nodes: DocumentNode[];
  onChange: (nodes: DocumentNode[]) => void;
}

const NODE_TYPES = ['chapter', 'section', 'content', 'visual', 'data', 'comparison', 'table', 'gantt', 'form'];

export default function DocumentTree({ nodes, onChange }: Props) {
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editValue, setEditValue] = useState('');
  const [dragOverId, setDragOverId] = useState<string | null>(null);
  const dragRef = useRef<string | null>(null);

  const toggleCollapse = (id: string) => {
    setCollapsed(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  };

  const startEdit = (node: DocumentNode) => {
    setEditingId(node.id);
    setEditValue(node.title);
  };

  const commitEdit = useCallback((id: string) => {
    if (!editValue.trim()) { setEditingId(null); return; }
    const update = (list: DocumentNode[]): DocumentNode[] =>
      list.map(n => n.id === id ? { ...n, title: editValue } : { ...n, children: update(n.children) });
    onChange(update(nodes));
    setEditingId(null);
  }, [editValue, nodes, onChange]);

  const addChild = (parentId: string | null) => {
    const newNode: DocumentNode = {
      id: `n${Date.now()}`,
      type: parentId ? 'section' : 'chapter',
      title: '新节点',
      children: [],
      contentBlocks: [],
      renderHints: {
        ppt: { slideType: 'content', layout: 'default', imageTextRatio: 70 },
        word: { headingLevel: parentId ? 2 : 1, style: parentId ? 'heading2' : 'heading1', pageBreak: false, tocEntry: true },
        excel: { sheetName: 'Sheet1' },
      },
      metadata: { phase: 'proposal', docType: 'proposal', confidence: 0.5, needsReview: true, placeholders: [] },
    };
    if (!parentId) {
      onChange([...nodes, newNode]);
    } else {
      const update = (list: DocumentNode[]): DocumentNode[] =>
        list.map(n => n.id === parentId ? { ...n, children: [...n.children, newNode] } : { ...n, children: update(n.children) });
      onChange(update(nodes));
    }
  };

  const removeNode = (id: string) => {
    const filter = (list: DocumentNode[]): DocumentNode[] =>
      list.filter(n => n.id !== id).map(n => ({ ...n, children: filter(n.children) }));
    onChange(filter(nodes));
  };

  const changeType = (id: string, type: string) => {
    const update = (list: DocumentNode[]): DocumentNode[] =>
      list.map(n => n.id === id ? { ...n, type } : { ...n, children: update(n.children) });
    onChange(update(nodes));
  };

  const onDragStart = (id: string) => { dragRef.current = id; };
  const onDragOver = (e: React.DragEvent, id: string) => {
    e.preventDefault(); setDragOverId(id);
  };
  const onDrop = (targetId: string) => {
    const sourceId = dragRef.current;
    if (!sourceId || sourceId === targetId) { setDragOverId(null); return; }
    const flat = (list: DocumentNode[]): DocumentNode[] => list.flatMap(n => [n, ...flat(n.children)]);
    const all = flat(nodes);
    const sourceIdx = all.findIndex(n => n.id === sourceId);
    const targetIdx = all.findIndex(n => n.id === targetId);
    if (sourceIdx === -1 || targetIdx === -1) { setDragOverId(null); return; }
    const order = targetIdx > sourceIdx ? 1 : -1;
    all.splice(targetIdx + (order > 0 ? 1 : 0), 0, all.splice(sourceIdx, 1)[0]);
    const parentMap = new Map<string, DocumentNode[]>();
    parentMap.set('root', []);
    for (const n of all) { parentMap.get('root')!.push(n); }
    onChange(all.filter(n => !n.id.includes('parent')));
    setDragOverId(null);
  };

  const renderNode = (node: DocumentNode, depth: number = 0) => {
    const isCollapsed = collapsed.has(node.id);
    const isEditing = editingId === node.id;
    const isDragOver = dragOverId === node.id;
    const children = node.children || [];
    const contentBlocks = node.contentBlocks || [];
    const blockCount = contentBlocks.length;
    const completed = node.metadata?.confidence >= 0.8 && !node.metadata?.needsReview;

    return (
      <div key={node.id}>
        <div
          draggable
          onDragStart={() => onDragStart(node.id)}
          onDragOver={(e) => onDragOver(e, node.id)}
          onDrop={() => onDrop(node.id)}
          onDragEnd={() => setDragOverId(null)}
          style={{
            display: 'flex', alignItems: 'center', gap: 6,
            padding: '6px 10px', marginLeft: depth * 20,
            borderRadius: 6, cursor: 'pointer', fontSize: 13,
            background: isDragOver ? '#e8f0fe' : completed ? '#f0fdf4' : 'white',
            border: `1px solid ${isDragOver ? '#1a73e8' : completed ? '#bbf7d0' : '#eee'}`,
            transition: 'all 0.15s',
          }}
        >
          {children.length > 0 && (
            <span onClick={() => toggleCollapse(node.id)} style={{ cursor: 'pointer', width: 16, textAlign: 'center', fontSize: 10, color: '#999' }}>
              {isCollapsed ? '▶' : '▼'}
            </span>
          )}
          {children.length === 0 && <span style={{ width: 16 }} />}

          <span style={{ fontSize: 11, color: '#999', minWidth: 40 }}>{node.type}</span>

          {isEditing ? (
            <input
              value={editValue}
              onChange={e => setEditValue(e.target.value)}
              onBlur={() => commitEdit(node.id)}
              onKeyDown={e => { if (e.key === 'Enter') commitEdit(node.id); if (e.key === 'Escape') setEditingId(null); }}
              autoFocus
              style={{ flex: 1, padding: '2px 6px', border: '1px solid #1a73e8', borderRadius: 3, fontSize: 13, outline: 'none' }}
            />
          ) : (
            <span
              onClick={() => startEdit(node)}
              style={{ flex: 1, fontWeight: depth === 0 ? 600 : 400, cursor: 'pointer' }}
              title="点击编辑标题"
            >
              {node.title}
            </span>
          )}

          {blockCount > 0 && (
            <span style={{ fontSize: 11, color: '#999', background: '#f5f5f5', padding: '1px 6px', borderRadius: 8 }}>
              {blockCount}
            </span>
          )}

          <select
            value={node.type}
            onChange={e => changeType(node.id, e.target.value)}
            onClick={e => e.stopPropagation()}
            style={{ fontSize: 10, border: '1px solid #ddd', borderRadius: 3, padding: '1px 2px', background: 'white' }}
          >
            {NODE_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
          </select>

          <span
            onClick={(e) => { e.stopPropagation(); addChild(node.id); }}
            title="添加子节点"
            style={{ cursor: 'pointer', color: '#34a853', fontSize: 14, fontWeight: 'bold' }}
          >+</span>
          <span
            onClick={(e) => { e.stopPropagation(); removeNode(node.id); }}
            title="删除节点"
            style={{ cursor: 'pointer', color: '#e53935', fontSize: 14 }}
          >×</span>
        </div>

        {!isCollapsed && children.length > 0 && (
          <div>{children.map(child => renderNode(child, depth + 1))}</div>
        )}
      </div>
    );
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
        <span style={{ fontSize: 13, color: '#666', fontWeight: 500 }}>文档节点 ({nodes.length})</span>
        <button
          onClick={() => addChild(null)}
          style={{
            padding: '2px 10px', fontSize: 12, background: '#1a73e8', color: 'white',
            border: 'none', borderRadius: 4, cursor: 'pointer',
          }}
        >+ 章节</button>
      </div>
      {nodes.length === 0 ? (
        <p style={{ color: '#ccc', fontSize: 13, textAlign: 'center', padding: 20 }}>暂无节点，通过左侧对话或点击"添加"创建</p>
      ) : (
        nodes.map(n => renderNode(n))
      )}
    </div>
  );
}
