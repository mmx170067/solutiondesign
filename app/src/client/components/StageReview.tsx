import { useState, useEffect } from 'react';
import axios from 'axios';

const STAGE_LABELS: Record<string, string> = {
  ideation: '构思',
  outline: '大纲',
  content: '内容',
  prompts: '提示词',
  images: '生图',
  render: '导出',
};

interface StageOutput {
  id: string;
  stage: string;
  output: any;
  createdAt: number;
  updatedAt: number;
}

interface Props {
  projectId: string;
  onApply: (stage: string, output: any) => void;
}

export default function StageReview({ projectId, onApply }: Props) {
  const [stages, setStages] = useState<StageOutput[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const [refineInput, setRefineInput] = useState('');
  const [refining, setRefining] = useState(false);
  const [refineError, setRefineError] = useState('');

  useEffect(() => { loadStages(); }, [projectId]);

  const loadStages = async () => {
    try {
      const res = await axios.get(`/api/stage/${projectId}`);
      setStages(res.data.stages || []);
    } catch (e) { console.error(e); }
  };

  const selectedData = stages.find(s => s.stage === selected);

  const handleRefine = async () => {
    if (!selected || !refineInput.trim()) return;
    setRefining(true);
    setRefineError('');
    try {
      const res = await axios.post(`/api/stage/${projectId}/${selected}/refine`, { userInput: refineInput });
      const newOutput = res.data.output;
      // 更新本地数据
      setStages(prev => prev.map(s => s.stage === selected ? { ...s, output: newOutput, updatedAt: Date.now() } : s));
      setRefineInput('');
    } catch (e: any) {
      setRefineError(e.response?.data?.error || e.message);
    }
    setRefining(false);
  };

  const renderOutput = (output: any, stage: string) => {
    if (!output) return <p style={{ color: '#999', fontSize: 13 }}>无数据</p>;

    if (stage === 'ideation') {
      return (
        <div style={{ fontSize: 13, lineHeight: 1.7 }}>
          <p><strong>标题:</strong> {output.title}</p>
          <p><strong>目标受众:</strong> {output.audience}</p>
          <p><strong>核心目标:</strong></p>
          <ul style={{ margin: '4px 0 8px 16px', padding: 0 }}>{(output.objectives || []).map((o: string, i: number) => <li key={i}>{o}</li>)}</ul>
          <p><strong>痛点:</strong></p>
          <ul style={{ margin: '4px 0 8px 16px', padding: 0 }}>{(output.painPoints || []).map((p: string, i: number) => <li key={i}>{p}</li>)}</ul>
          <p><strong>交付物:</strong> {(output.deliverables || []).join('、')}</p>
          {output.constraints && (
            <p><strong>约束:</strong> 预算={output.constraints.budget}, 时间={output.constraints.timeline}, 技术={output.constraints.technology}</p>
          )}
        </div>
      );
    }

    if (stage === 'outline') {
      const nodes = output.nodes || [];
      const renderNode = (node: any, depth: number = 0): any => (
        <div key={node.id} style={{ marginLeft: depth * 16, marginBottom: 4, padding: '4px 0' }}>
          <span style={{ color: '#888', fontSize: 11, marginRight: 6 }}>{node.type}</span>
          <span style={{ fontSize: 13 }}>{node.title || node.coreArgument}</span>
          {node.coreArgument && <p style={{ fontSize: 12, color: '#666', margin: '2px 0 0 16px' }}>{node.coreArgument}</p>}
          {(node.children || []).map((c: any) => renderNode(c, depth + 1))}
        </div>
      );
      return <div>{nodes.map((n: any) => renderNode(n))}</div>;
    }

    if (stage === 'content') {
      const blocks = output.blocks || [];
      return (
        <div style={{ fontSize: 13, lineHeight: 1.6 }}>
          {blocks.map((b: any, i: number) => (
            <div key={i} style={{ marginBottom: 8, padding: 8, background: '#f9f9f9', borderRadius: 4 }}>
              <span style={{ color: '#888', fontSize: 11, marginRight: 6 }}>{b.type}</span>
              {b.text && <span>{b.text}</span>}
              {b.items && <ul style={{ margin: '4px 0 0 16px', padding: 0 }}>{b.items.map((item: string, j: number) => <li key={j}>{item}</li>)}</ul>}
              {b.code && <pre style={{ background: '#eee', padding: 8, borderRadius: 4, fontSize: 12, overflow: 'auto' }}>{b.code}</pre>}
              {b.caption && <p style={{ fontSize: 11, color: '#999', marginTop: 2 }}>{b.caption}</p>}
            </div>
          ))}
        </div>
      );
    }

    if (stage === 'prompts') {
      const prompts = output.prompts || [];
      return (
        <div style={{ fontSize: 13 }}>
          {prompts.map((p: any, i: number) => (
            <div key={i} style={{ marginBottom: 8, padding: 8, background: '#f9f9f9', borderRadius: 4 }}>
              <p style={{ fontSize: 11, color: '#888' }}>节点: {p.nodeId} | 比例: {p.aspectRatio}</p>
              <p style={{ wordBreak: 'break-word' }}>{p.prompt}</p>
              {p.negativePrompt && <p style={{ fontSize: 11, color: '#999', marginTop: 2 }}>负向: {p.negativePrompt}</p>}
            </div>
          ))}
        </div>
      );
    }

    return <pre style={{ fontSize: 12, background: '#f5f5f5', padding: 12, borderRadius: 4, overflow: 'auto', maxHeight: 400 }}>{JSON.stringify(output, null, 2)}</pre>;
  };

  if (stages.length === 0) {
    return (
      <div style={{ padding: 16 }}>
        <p style={{ color: '#999', fontSize: 13 }}>暂无阶段输出，请先完成各阶段生成</p>
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      {/* 阶段列表 */}
      <div style={{ display: 'flex', gap: 4, padding: 8, borderBottom: '1px solid #eee', flexShrink: 0, overflowX: 'auto' }}>
        {['ideation', 'outline', 'content', 'prompts', 'images', 'render'].map(stage => {
          const hasOutput = stages.some(s => s.stage === stage);
          return (
            <button
              key={stage}
              onClick={() => hasOutput && setSelected(stage)}
              disabled={!hasOutput}
              style={{
                padding: '4px 10px', borderRadius: 4, border: 'none', cursor: hasOutput ? 'pointer' : 'default',
                fontSize: 12, whiteSpace: 'nowrap',
                background: selected === stage ? '#1a73e8' : hasOutput ? '#e8f0fe' : '#f5f5f5',
                color: selected === stage ? 'white' : hasOutput ? '#1a73e8' : '#ccc',
                fontWeight: selected === stage ? 600 : 400,
              }}
            >{STAGE_LABELS[stage] || stage}</button>
          );
        })}
      </div>

      {/* 输出详情 */}
      <div style={{ flex: 1, overflow: 'auto', padding: 12 }}>
        {selectedData ? (
          <>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
              <span style={{ fontSize: 12, color: '#999' }}>
                更新: {new Date(selectedData.updatedAt).toLocaleTimeString()}
              </span>
              <button
                onClick={() => onApply(selectedData.stage, selectedData.output)}
                style={{
                  padding: '4px 12px', background: '#34a853', color: 'white', border: 'none',
                  borderRadius: 4, fontSize: 12, cursor: 'pointer',
                }}
              >应用到文档</button>
            </div>
            {renderOutput(selectedData.output, selectedData.stage)}

            {/* 修正区 */}
            <div style={{ marginTop: 16, borderTop: '1px solid #eee', paddingTop: 12 }}>
              <p style={{ fontSize: 13, fontWeight: 500, marginBottom: 8, color: '#333' }}>AI 修正</p>
              <textarea
                value={refineInput}
                onChange={e => setRefineInput(e.target.value)}
                placeholder="描述你想修改的内容，例如：增加一个安全章节、把受众改为CTO..."
                style={{
                  width: '100%', padding: '8px 10px', border: '1px solid #d0d0d0', borderRadius: 6,
                  fontSize: 13, outline: 'none', resize: 'vertical', minHeight: 60, boxSizing: 'border-box',
                }}
              />
              {refineError && <p style={{ fontSize: 12, color: '#e53935', marginTop: 4 }}>{refineError}</p>}
              <button
                onClick={handleRefine}
                disabled={refining || !refineInput.trim()}
                style={{
                  marginTop: 8, padding: '6px 16px', background: refining ? '#ccc' : '#1a73e8', color: 'white',
                  border: 'none', borderRadius: 6, fontSize: 13, cursor: refining ? 'not-allowed' : 'pointer',
                }}
              >{refining ? '修正中...' : '提交修正'}</button>
            </div>
          </>
        ) : (
          <p style={{ color: '#999', fontSize: 13, textAlign: 'center', marginTop: 40 }}>点击上方阶段查看输出</p>
        )}
      </div>
    </div>
  );
}
