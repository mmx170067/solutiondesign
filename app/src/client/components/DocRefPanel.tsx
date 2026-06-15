import { useState, useEffect } from 'react';
import axios from 'axios';
import { useParams } from 'react-router-dom';

const LABELS: Record<string, string> = {
  visit_report: '拜访纪要', opportunity_assessment: '商机评估', solution_concept: '方案构想',
  bidding: '投标方案', presentation_script: '述标讲稿', clarification_letter: '答疑函',
  quotation: '报价方案', detailed_design: '详细设计', implementation_plan: '实施方案',
  acceptance_report: '验收报告', project_initiation: '立项报告', project_summary: '项目总结',
  feasibility_report: '可行性报告', ops_manual: '运维手册', emergency_plan: '应急预案',
};

interface Props { documentId: string }

export default function DocRefPanel({ documentId }: Props) {
  const { id: projectId } = useParams();
  const [refs, setRefs] = useState<any[]>([]);
  const [candidates, setCandidates] = useState<any[]>([]);
  const [selectedCandidate, setSelectedCandidate] = useState<string | null>(null);
  const [selectedStage, setSelectedStage] = useState('ideation');

  useEffect(() => { loadRefs(); }, [documentId]);

  const loadRefs = async () => {
    try {
      const res = await axios.get(`/api/project/${projectId}/references/${documentId}`);
      setRefs(res.data.refs || []);
      setCandidates(res.data.candidates || []);
    } catch {}
  };

  const addRef = async () => {
    if (!selectedCandidate) return;
    try {
      await axios.post(`/api/project/${projectId}/references`, {
        documentId,
        refDocumentId: selectedCandidate,
        refStage: selectedStage,
      });
      setSelectedCandidate(null);
      loadRefs();
    } catch {}
  };

  const removeRef = async (refId: string) => {
    try {
      await axios.delete(`/api/project/${projectId}/references/${refId}`);
      loadRefs();
    } catch {}
  };

  return (
    <div className="flex flex-col h-full p-3 text-sm">
      <p className="text-xs text-gray-500 mb-3">引用其他文档的最新输出作为 AI 上下文</p>

      {/* 已有引用 */}
      <div className="mb-4">
        <p className="text-xs font-semibold text-gray-600 mb-2">已引用 ({refs.length})</p>
        {refs.length === 0 && <p className="text-xs text-gray-400">暂无引用</p>}
        {refs.map(ref => (
          <div key={ref.id} className="flex items-center justify-between px-2.5 py-2 bg-blue-50 rounded mb-1">
            <div>
              <span className="text-xs font-medium text-blue-800">{ref.refTitle}</span>
              <span className="text-2xs text-blue-500 ml-1">({LABELS[ref.refDocType] || ref.refDocType})</span>
              <span className="text-2xs text-blue-400 ml-1">· {ref.refStage}</span>
            </div>
            <button onClick={() => removeRef(ref.id)}
              className="text-xs text-red-400 hover:text-red-600 bg-none border-none cursor-pointer"
            >✕</button>
          </div>
        ))}
      </div>

      {/* 添加引用 */}
      <div className="border-t border-gray-200 pt-3">
        <p className="text-xs font-semibold text-gray-600 mb-2">添加引用</p>
        <select
          value={selectedCandidate || ''}
          onChange={e => setSelectedCandidate(e.target.value || null)}
          className="w-full px-2 py-1.5 text-xs border border-gray-300 rounded outline-none mb-2"
        >
          <option value="">选择文档...</option>
          {candidates.map(c => (
            <option key={c.id} value={c.id}>{c.title} ({LABELS[c.docType] || c.docType})</option>
          ))}
        </select>
        <div className="flex gap-2">
          <select
            value={selectedStage}
            onChange={e => setSelectedStage(e.target.value)}
            className="flex-1 px-2 py-1.5 text-xs border border-gray-300 rounded outline-none"
          >
            <option value="ideation">构思</option>
            <option value="outline">大纲</option>
            <option value="content">内容</option>
            <option value="prompts">提示词</option>
          </select>
          <button onClick={addRef} disabled={!selectedCandidate}
            className={`px-3 py-1.5 text-xs rounded border-none cursor-pointer whitespace-nowrap ${
              selectedCandidate ? 'bg-blue-600 text-white hover:bg-blue-700' : 'bg-gray-200 text-gray-400 cursor-not-allowed'
            }`}
          >添加</button>
        </div>
      </div>
    </div>
  );
}
