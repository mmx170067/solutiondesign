import { useState, useEffect } from 'react';
import axios from 'axios';

const STAGES = ['ideation', 'outline', 'content', 'prompts'];
const STAGE_LABELS: Record<string, string> = {
  ideation: '构思', outline: '大纲', content: '内容', prompts: '幻灯片',
};

interface Props {
  documentId: string;
  outlineNodes: any[];
  selectedNodeIds: string[];
  onSelectionChange: (ids: string[]) => void;
  currentStage: string;
  onStageSelect: (stage: string) => void;
}

export default function NodeSelectorPanel({ documentId, outlineNodes, selectedNodeIds, onSelectionChange, currentStage, onStageSelect }: Props) {
  const [locks, setLocks] = useState<Record<string, boolean>>({});
  const [contentCompletions, setContentCompletions] = useState<Record<string, boolean>>({});
  const [promptsCompletions, setPromptsCompletions] = useState<Record<string, boolean>>({});

  useEffect(() => {
    loadLocks();
    loadCompletions('content', setContentCompletions);
    loadCompletions('prompts', setPromptsCompletions);
  }, [documentId]);

  const loadLocks = async () => {
    try {
      const res = await axios.get(`/api/node-status/locks/${documentId}`);
      setLocks(res.data.locks || {});
    } catch {}
  };

  const loadCompletions = async (stage: string, setter: (v: Record<string, boolean>) => void) => {
    try {
      const res = await axios.get(`/api/node-status/completions/${documentId}/${stage}`);
      setter(res.data.completions || {});
    } catch {}
  };

  const toggleLock = async (stage: string) => {
    const newVal = !locks[stage];
    try {
      await axios.put(`/api/node-status/locks/${documentId}`, { stage, locked: newVal });
      setLocks({ ...locks, [stage]: newVal });
    } catch {}
  };

  const toggleCompletion = async (stage: string, nodeId: string) => {
    const current = stage === 'content' ? contentCompletions : promptsCompletions;
    const newVal = !current[nodeId];
    try {
      await axios.put(`/api/node-status/completions/${documentId}`, { stage, nodeId, completed: newVal });
      if (stage === 'content') {
        setContentCompletions({ ...contentCompletions, [nodeId]: newVal });
      } else {
        setPromptsCompletions({ ...promptsCompletions, [nodeId]: newVal });
      }
    } catch {}
  };

  const toggleNodeSelect = (nodeId: string) => {
    const next = selectedNodeIds.includes(nodeId)
      ? selectedNodeIds.filter(id => id !== nodeId)
      : [...selectedNodeIds, nodeId];
    onSelectionChange(next);
  };

  const allSelected = selectedNodeIds.length > 0 && outlineNodes.length > 0
    && outlineNodes.every((n: any) => selectedNodeIds.includes(n.id));

  const toggleAll = () => {
    if (allSelected) {
      onSelectionChange([]);
    } else {
      onSelectionChange(outlineNodes.map((n: any) => n.id));
    }
  };

  const hasNodes = outlineNodes.length > 0;

  return (
    <div className="flex flex-col h-full bg-gray-50">
      <div className="px-3 py-2 border-b border-gray-200 shrink-0">
        <span className="text-xs font-semibold text-gray-500 uppercase tracking-wide">阶段 & 节点</span>
      </div>

      {/* Stage tabs with lock */}
      <div className="px-2 py-1.5 space-y-1 border-b border-gray-200 shrink-0">
        {STAGES.map(s => (
          <div key={s} className="flex items-center gap-1">
            <button
              onClick={() => onStageSelect(s)}
              className={`flex-1 text-left px-2.5 py-1.5 rounded text-xs border-none cursor-pointer truncate ${
                s === currentStage ? 'bg-blue-600 text-white font-semibold' : 'bg-white text-gray-700 hover:bg-gray-100 border border-gray-200'
              }`}
            >{STAGE_LABELS[s] || s}</button>
            <button
              onClick={() => toggleLock(s)}
              className={`w-7 h-7 flex items-center justify-center rounded text-xs border-none cursor-pointer shrink-0 ${
                locks[s] ? 'bg-red-100 text-red-600' : 'bg-gray-100 text-gray-400 hover:bg-gray-200'
              }`}
              title={locks[s] ? '已锁定，点击解锁' : '点击锁定'}
            >{locks[s] ? '🔒' : '🔓'}</button>
          </div>
        ))}
      </div>

      {/* Node tree */}
      <div className="flex-1 overflow-y-auto p-2">
        {!hasNodes && (
          <div className="text-center text-gray-300 text-xs mt-6">
            <p className="mb-1">暂无大纲节点</p>
            <p className="text-gray-200">请先完成大纲阶段</p>
          </div>
        )}

        {hasNodes && (
          <div>
            <div className="flex items-center gap-1.5 px-1 py-1 mb-1">
              <button onClick={toggleAll}
                className="text-xs px-2 py-0.5 rounded bg-white border border-gray-200 cursor-pointer text-gray-500 hover:bg-gray-100"
              >{allSelected ? '取消全选' : '全选'}</button>
            </div>
            {outlineNodes.map((n: any) => (
              <TreeNode
                key={n.id}
                node={n}
                depth={0}
                selectedNodeIds={selectedNodeIds}
                onToggle={toggleNodeSelect}
                contentCompletions={contentCompletions}
                promptsCompletions={promptsCompletions}
                onToggleCompletion={toggleCompletion}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function TreeNode({ node, depth, selectedNodeIds, onToggle, contentCompletions, promptsCompletions, onToggleCompletion }: {
  node: any;
  depth: number;
  selectedNodeIds: string[];
  onToggle: (id: string) => void;
  contentCompletions: Record<string, boolean>;
  promptsCompletions: Record<string, boolean>;
  onToggleCompletion: (stage: string, nodeId: string) => void;
}) {
  const isSelected = selectedNodeIds.includes(node.id);
  const contentCompleted = !!contentCompletions[node.id];
  const promptsCompleted = !!promptsCompletions[node.id];

  return (
    <div>
      <div className="flex items-center gap-1 px-1 py-1 rounded hover:bg-gray-100 group" style={{ paddingLeft: 8 + depth * 14 }}>
        <input
          type="checkbox"
          checked={isSelected}
          onChange={() => onToggle(node.id)}
          className="w-3 h-3 cursor-pointer shrink-0 accent-blue-600"
        />
        <span className="text-xs flex-1 truncate text-gray-800">
          {node.title || node.id}
        </span>
        <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity">
          <button
            onClick={() => onToggleCompletion('content', node.id)}
            className={`w-4 h-4 flex items-center justify-center rounded text-2xs border-none cursor-pointer ${
              contentCompleted ? 'bg-green-100 text-green-600' : 'bg-gray-100 text-gray-300 hover:text-gray-500'
            }`}
            title={contentCompleted ? '内容已完成，点击取消' : '标记内容为已完成'}
          >{contentCompleted ? '✓' : ''}</button>
          <button
            onClick={() => onToggleCompletion('prompts', node.id)}
            className={`w-4 h-4 flex items-center justify-center rounded text-2xs border-none cursor-pointer ${
              promptsCompleted ? 'bg-purple-100 text-purple-600' : 'bg-gray-100 text-gray-300 hover:text-gray-500'
            }`}
            title={promptsCompleted ? '幻灯片已完成，点击取消' : '标记幻灯片为已完成'}
          >{promptsCompleted ? '✦' : ''}</button>
        </div>
      </div>
    </div>
  );
}
