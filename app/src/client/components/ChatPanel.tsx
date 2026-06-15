import { useState, useEffect, useRef, useCallback } from 'react';
import axios from 'axios';
import { getToken } from '../App.js';
import { STAGES } from '@solutiondesign/shared';
import { renderMarkdown as sharedRenderMarkdown } from '../utils/markdown.js';

interface Message { id: string; role: 'user' | 'assistant'; content: string; timestamp?: number }

interface Props {
  documentId: string;
  docType: string;
  stage: string;
  selectedNodeIds: string[];
  onSelectionChange: (ids: string[]) => void;
  onStageOutputUpdate?: () => void;
}

const STAGE_INFO: Record<string, { label: string; hint: string; placeholder: string; action: string }> = {
  ideation: { label: '构思', hint: '与 AI 讨论项目背景和需求', placeholder: '描述项目背景、目标、痛点...', action: '生成构思总结' },
  outline: { label: '大纲', hint: 'AI 基于构思生成章节结构', placeholder: '补充章节重点或特殊要求...', action: '生成大纲' },
  content: { label: '内容', hint: '与 AI 对话生成文档正文', placeholder: '描述需要撰写的重点内容...', action: '生成内容' },
  prompts: { label: '幻灯片', hint: '基于正文生成 PPT 幻灯片', placeholder: '描述幻灯片风格或布局要求...', action: '生成幻灯片' },
};

export default function ChatPanel({ documentId, docType, stage, selectedNodeIds, onSelectionChange, onStageOutputUpdate }: Props) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [streaming, setStreaming] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState('');
  const [hoveredMsgId, setHoveredMsgId] = useState<string | null>(null);
  const [generatingIndex, setGeneratingIndex] = useState(0);
  const [includeFullContext, setIncludeFullContext] = useState(true);
  const [slideStyle, setSlideStyle] = useState('图文混排');
  const [textRatio, setTextRatio] = useState(50);
  const messagesEnd = useRef<HTMLDivElement>(null);
  const debounceTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const manualGenerationRef = useRef(false);

  const info = STAGE_INFO[stage] || { label: stage, hint: '', placeholder: '输入...', action: '生成' };
  const isLastStage = stage === 'export' || stage === STAGES[STAGES.length - 1];
  const targetIds = selectedNodeIds.length > 0 ? selectedNodeIds : undefined;

  useEffect(() => { loadHistory(); }, [documentId, stage]);
  useEffect(() => { setError(''); }, [stage]);
  useEffect(() => {
    messagesEnd.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  useEffect(() => {
    return () => { if (debounceTimer.current) clearTimeout(debounceTimer.current); };
  }, []);

  const loadHistory = async () => {
    try {
      const res = await axios.get(`/api/chat/history/${documentId}?stage=${stage}`);
      setMessages(res.data.messages || []);
    } catch {}
  };

  const saveAssistantMessage = useCallback(async (content: string) => {
    const tempId = `gen_${Date.now()}`;
    const msg: Message = { id: tempId, role: 'assistant', content, timestamp: Date.now() };
    setMessages(m => [...m, msg]);
    try {
      const res = await axios.post('/api/chat/message', { documentId, stage, role: 'assistant', content });
      setMessages(m => m.map(mq => mq.id === tempId ? { ...mq, id: res.data.id } : mq));
    } catch {}
  }, [documentId, stage]);

  const autoGenerateOutput = async () => {
    if (manualGenerationRef.current) return;
    const lastAssistantMsg = [...messages].reverse().find(m => m.role === 'assistant');
    const lastUserMsg = [...messages].reverse().find(m => m.role === 'user')?.content;
    if (!lastAssistantMsg) return;
    try {
      if (stage === 'content') {
        const contentMd = lastAssistantMsg.content;
        if (contentMd) {
          await axios.put(`/api/stage/${documentId}/${stage}`, { output: contentMd });
          onStageOutputUpdate?.();
          // 标记内容完成的节点
          if (selectedNodeIds.length > 0) {
            await axios.put(`/api/node-status/completions/${documentId}/batch`, { stage: 'content', nodeIds: selectedNodeIds, completed: true }).catch(() => {});
          }
        }
      } else {
        if (!lastUserMsg) return;
        const res = await axios.post('/api/chat/structured', {
          documentId, stage, userInput: lastUserMsg,
          targetNodeIds: targetIds,
          slideConfig: stage === 'prompts' ? { textRatio, slideStyle } : undefined,
        });
        const data = res.data.data;
        await axios.put(`/api/stage/${documentId}/${stage}`, { output: data });
        onStageOutputUpdate?.();
        const promptRes = await axios.get(`/api/chat/prompt/${docType}/${stage}`).catch(() => ({ data: { structuredPrompt: '' } }));
        const outlineRes = await axios.get(`/api/stage/${documentId}/outline/latest`).catch(() => ({ data: { output: { chapters: [] } } }));
        const nodeTitleMap = new Map((outlineRes.data.output?.chapters || []).map((n: any) => [n.id, n.title]));
        const contentMd = renderOutputToMd(stage, data, nodeTitleMap);
        const msgBody = JSON.stringify({ stage, contentMd, prompt: promptRes.data.structuredPrompt });
        saveAssistantMessage('__GENRES__' + msgBody);
      }
    } catch (e: any) {
      setError(`输出生成失败: ${e.response?.data?.error || e.message}`);
    }
  };

  const scheduleAutoGenerate = () => {
    if (debounceTimer.current) clearTimeout(debounceTimer.current);
    debounceTimer.current = setTimeout(() => {
      autoGenerateOutput();
    }, 2000);
  };

  const send = async () => {
    if (!input.trim() || streaming) return;
    setError('');
    const userMsg: Message = { id: Date.now().toString(), role: 'user', content: input };
    setMessages(m => [...m, userMsg]);
    setInput('');
    setStreaming(true);

    const assistantId = (Date.now() + 1).toString();
    setMessages(m => [...m, { id: assistantId, role: 'assistant', content: '' }]);

    try {
      const token = getToken();
      const response = await fetch('/api/chat/stream', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ documentId, message: userMsg.content, stage, targetNodeIds: targetIds, fullContext: includeFullContext }),
      });
      if (!response.ok) {
        const errData = await response.json().catch(() => ({}));
        throw new Error(errData.error || `请求失败 (${response.status})`);
      }
      const reader = response.body!.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      let fullContent = '';
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() || '';
        for (const line of lines) {
          if (line.startsWith('data: ') && line !== 'data: [DONE]') {
            try {
              const data = JSON.parse(line.slice(6));
              fullContent += data.content || '';
              setMessages(m => m.map(msg => msg.id === assistantId ? { ...msg, content: fullContent } : msg));
            } catch {}
          }
        }
      }
      if (!isLastStage && stage === 'content') scheduleAutoGenerate();
    } catch (e: any) {
      setMessages(m => m.map(msg =>
        msg.id === assistantId ? { ...msg, content: `连接失败: ${e.message}` } : msg
      ));
      setError(e.message);
    } finally { setStreaming(false); }
  };

  const handleGenerate = async () => {
    manualGenerationRef.current = true;
    setGenerating(true);
    setGeneratingIndex(0);
    setError('');
    if (debounceTimer.current) clearTimeout(debounceTimer.current);
    const lastUserMsg = [...messages].reverse().find(m => m.role === 'user')?.content || '';

    // 内容阶段：流式生成
    if (stage === 'content') {
      try {
        const token = getToken();
        const response = await fetch('/api/chat/stream', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
          body: JSON.stringify({ documentId, message: lastUserMsg || '请基于选中的大纲节点生成文档内容', stage, targetNodeIds: targetIds, fullContext: includeFullContext }),
        });
        if (!response.ok) throw new Error(`请求失败 (${response.status})`);
        const reader = response.body!.getReader();
        const decoder = new TextDecoder();
        let buffer = '';
        let contentMd = '';
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split('\n');
          buffer = lines.pop() || '';
          for (const line of lines) {
            if (line.startsWith('data: ') && line !== 'data: [DONE]') {
              try { contentMd += JSON.parse(line.slice(6)).content || ''; } catch {}
            }
          }
        }
        // 保存为阶段产出
        if (contentMd) {
          await axios.put(`/api/stage/${documentId}/${stage}`, { output: contentMd });
          onStageOutputUpdate?.();
          if (selectedNodeIds.length > 0) {
            await axios.put(`/api/node-status/completions/${documentId}/batch`, { stage: 'content', nodeIds: selectedNodeIds, completed: true }).catch(() => {});
          }
        }
      } catch (e: any) {
        setError(`内容生成失败: ${e.message}`);
      }
      setGenerating(false);
      return;
    }

    let resultData: any = null;
    const errors: string[] = [];

    // 幻灯片阶段：逐节点分批生成（客户端迭代，显示进度）
    if (stage === 'prompts' && selectedNodeIds.length > 0) {
      const accumulated: any = { slides: [] };

      for (let i = 0; i < selectedNodeIds.length; i++) {
        setGeneratingIndex(i + 1);
        const nodeId = selectedNodeIds[i];
        try {
          const res = await axios.post('/api/chat/structured', {
            documentId, stage, userInput: lastUserMsg,
            targetNodeIds: [nodeId],
            slideConfig: { textRatio, slideStyle },
          });
          const chunk = res.data.data;
          if (chunk.slides) accumulated.slides.push(...chunk.slides.map((s: any) => ({ ...s, nodeId })));
        } catch (e: any) {
          errors.push(nodeId);
        }
      }
      if (accumulated.slides?.length) resultData = accumulated;
    } else {
      try {
        const res = await axios.post('/api/chat/structured', {
          documentId, stage, userInput: lastUserMsg,
          targetNodeIds: targetIds,
        });
        resultData = res.data.data;
      } catch (e: any) {
        setError(e.response?.data?.error || `生成失败: ${e.message}`);
      }
    }

    if (resultData) {
      if (stage !== 'prompts' || !selectedNodeIds.length || resultData.slides?.length) {
        await axios.put(`/api/stage/${documentId}/${stage}`, { output: resultData });
        onStageOutputUpdate?.();
        // 标记幻灯片完成的节点
        if (stage === 'prompts' && selectedNodeIds.length > 0) {
          await axios.put(`/api/node-status/completions/${documentId}/batch`, { stage: 'prompts', nodeIds: selectedNodeIds, completed: true }).catch(() => {});
        }
      }
      const promptRes = await axios.get(`/api/chat/prompt/${docType}/${stage}`).catch(() => ({ data: { structuredPrompt: '' } }));
      const outlineRes = await axios.get(`/api/stage/${documentId}/outline/latest`).catch(() => ({ data: { output: { chapters: [] } } }));
      const nodeTitleMap = new Map((outlineRes.data.output?.chapters || []).map((n: any) => [n.id, n.title]));
      const contentMd = renderOutputToMd(stage, resultData, nodeTitleMap);
      const msgBody = JSON.stringify({ stage, contentMd, prompt: promptRes.data.structuredPrompt });
      saveAssistantMessage('__GENRES__' + msgBody);
    }
    if (errors.length > 0) {
      setError(`${errors.length} 个节点生成失败: ${errors.join(', ')}`);
    }
    setGenerating(false);
    setGeneratingIndex(0);
    manualGenerationRef.current = false;
  };

  const rollbackTo = async (msgId: string) => {
    if (!confirm('回退后将清除之后的所有对话，确定？')) return;
    try {
      await axios.post('/api/chat/rollback', { documentId, messageId: msgId, stage });
      const idx = messages.findIndex(m => m.id === msgId);
      if (idx >= 0) setMessages(messages.slice(0, idx + 1));
      setError('已回退');
      setTimeout(() => setError(''), 3000);
    } catch (e: any) { setError(e.response?.data?.error || '回退失败'); }
  };

  const newChat = async () => {
    if (!confirm('新建话题将清空当前对话历史，确定？')) return;
    try {
      const msgs = messages;
      if (msgs.length > 0) {
        await axios.post('/api/chat/rollback', { documentId, messageId: msgs[0].id, stage });
      }
      setMessages([]);
      setError('已创建新话题');
      setTimeout(() => setError(''), 2000);
    } catch (e: any) { setError(e.response?.data?.error || '新建话题失败'); }
  };

  const renderMarkdown = (text: string) => sharedRenderMarkdown(text, {
    preClass: 'bg-gray-100 p-2 rounded text-xs overflow-auto my-1',
    codeClass: 'bg-gray-100 px-1 rounded text-xs',
    headingBase: 'font-semibold mt-2 mb-1',
    liMargin: 'ml-4',
    pClass: 'my-1',
  });

  const deleteMessage = async (msgId: string) => {
    try {
      await axios.delete(`/api/chat/${documentId}/message/${msgId}`);
      setMessages(m => m.filter(msg => msg.id !== msgId));
    } catch (e: any) { setError(e.response?.data?.error || '删除失败'); }
  };

  return (
    <div className="flex flex-col h-full">
      <div className="px-4 py-3 border-b border-gray-200 flex justify-between items-center shrink-0">
        <div>
          <span className="text-sm text-gray-800 font-medium">{info.label}</span>
          <span className="text-xs text-gray-400 ml-2">{info.hint}</span>
          <span className="text-xs text-gray-300 ml-2">({docType})</span>
        </div>
        <div className="flex gap-2 items-center">
          {error && <span className="text-xs text-red-500">{error}</span>}
          {!isLastStage && (
            <button onClick={handleGenerate} disabled={generating}
              className={`px-4 py-1.5 rounded text-xs font-medium border-none cursor-pointer whitespace-nowrap ${
                generating ? 'bg-gray-300 text-gray-500 cursor-not-allowed' : 'bg-green-600 text-white hover:bg-green-700'
              }`}
            >{generating ? (generatingIndex > 0 ? `${generatingIndex}/${selectedNodeIds.length} 生成中...` : '生成中...') : info.action}</button>
          )}
          {messages.length > 0 && (
            <button onClick={newChat} title="新建话题"
              className="px-2.5 py-1.5 rounded text-xs border border-gray-300 cursor-pointer bg-white text-gray-500 hover:bg-gray-100 whitespace-nowrap"
            >＋ 新话题</button>
          )}
        </div>
      </div>

      <div className="flex-1 overflow-auto p-4 bg-gray-50">
        {messages.length === 0 && (
          <div className="text-center text-gray-300 mt-16 text-sm">
            <p className="text-2xl mb-3">💬</p>
            <p className="text-gray-500">开始与 AI 顾问对话</p>
            <p className="text-xs mt-1 text-gray-400">{info.hint}</p>
            <p className="text-2xs text-gray-300 mt-2">每次对话完成后将自动更新阶段输出</p>
          </div>
        )}
        {messages.map((m, i) => (
          <div key={m.id || i} className={`mb-4 ${m.role === 'user' ? 'text-right' : 'text-left'}`}
            onMouseEnter={() => setHoveredMsgId(m.id)} onMouseLeave={() => setHoveredMsgId(null)}
          >
            <div className={`inline-block max-w-[85%] px-3.5 py-2.5 rounded-xl text-sm leading-relaxed break-words relative group ${
              m.role === 'user' ? 'bg-blue-600 text-white' : 'bg-white text-gray-800 shadow-sm'
            }`}>
              {m.role === 'assistant' ? (
                m.content.startsWith('__GENRES__') ? (
                  <GenerationResultMessage data={JSON.parse(m.content.slice(10))} renderMarkdown={renderMarkdown} />
                ) : (
                  <div className="prose prose-sm max-w-none text-gray-800 leading-relaxed" dangerouslySetInnerHTML={{ __html: renderMarkdown(m.content) }} />
                )
              ) : (
                <p className="whitespace-pre-wrap break-words">{m.content || (streaming && i === messages.length - 1 ? <span className="text-gray-400">思考中...</span> : '')}</p>
              )}
              {hoveredMsgId === m.id && !streaming && (
                <div className="absolute top-1 right-1 flex gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity">
                  {m.role === 'user' && (
                    <button onClick={() => rollbackTo(m.id)} title="回退到此处"
                      className="bg-gray-100 border border-gray-200 cursor-pointer text-xs px-1.5 py-0.5 rounded text-gray-500 leading-none hover:text-blue-600 hover:border-blue-300"
                    >↩ 回退</button>
                  )}
                  <button onClick={() => deleteMessage(m.id)} title="删除此消息"
                    className="bg-gray-100 border border-gray-200 cursor-pointer text-xs px-1.5 py-0.5 rounded text-gray-500 leading-none hover:text-red-600 hover:border-red-300"
                  >✕</button>
                </div>
              )}
            </div>
            <div className="text-xs text-gray-300 mt-1">{new Date(m.timestamp || Date.now()).toLocaleTimeString()}</div>
          </div>
        ))}
        <div ref={messagesEnd} />
      </div>

      {!isLastStage && (stage === 'content' || stage === 'prompts') && (
        <label className="px-4 py-1.5 border-t border-gray-200 bg-gray-50 flex items-center gap-1.5 text-xs text-gray-500 shrink-0 cursor-pointer select-none">
          <input type="checkbox" checked={includeFullContext} onChange={e => setIncludeFullContext(e.target.checked)} className="w-3 h-3 accent-blue-600 cursor-pointer" />
          包含已完成内容作为上下文（让 AI 了解整体）
        </label>
      )}

      {stage === 'prompts' && (
        <div className="px-4 py-2 border-t border-gray-200 bg-gray-50 space-y-2 shrink-0">
          <div className="flex items-center gap-2">
            <span className="text-xs text-gray-500 w-16 shrink-0">幻灯片风格</span>
            <select value={slideStyle} onChange={e => setSlideStyle(e.target.value)}
              className="flex-1 px-2 py-1 text-xs border border-gray-200 rounded outline-none bg-white"
            >
              <option value="图文混排">图文混排</option>
              <option value="文字为主">文字为主</option>
              <option value="图片为主">图片为主</option>
              <option value="数据图表">数据图表</option>
              <option value="架构图">架构图</option>
            </select>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-xs text-gray-500 w-16 shrink-0">文字占比</span>
            <input type="range" min="10" max="90" step="10" value={textRatio}
              onChange={e => setTextRatio(parseInt(e.target.value))}
              className="flex-1 accent-blue-600"
            />
            <span className="text-xs text-gray-500 w-8 text-right">{textRatio}%</span>
          </div>
        </div>
      )}

      {!isLastStage && (
        <div className="px-4 py-3 border-t border-gray-200 flex gap-2 bg-white shrink-0">
          <textarea value={input} onChange={e => setInput(e.target.value)}
            onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } }}
            placeholder={info.placeholder}
            disabled={streaming}
            rows={2}
            className="flex-1 px-3.5 py-2.5 border border-gray-300 rounded-lg text-sm outline-none resize-none"
          />
          <button onClick={send} disabled={streaming}
            className={`px-5 py-2.5 rounded-lg text-sm border-none whitespace-nowrap ${
              streaming ? 'bg-gray-300 text-gray-500 cursor-not-allowed' : 'bg-blue-600 text-white hover:bg-blue-700 cursor-pointer'
            }`}
          >{streaming ? '生成中...' : '发送'}</button>
        </div>
      )}
    </div>
  );
}

// ====== 渲染多角色专家建议 ======
function renderExpertAdvice(advice: any): string {
  if (typeof advice === 'string') return `> **专家建议**: ${advice}\n`;
  if (!Array.isArray(advice)) return '';
  return advice.map((a: any) =>
    `> **${a.role || '专家'}建议**: ${a.advice}${a.priority ? `（优先级: ${a.priority === 'high' ? '高' : a.priority === 'medium' ? '中' : '低'}）` : ''}`
  ).join('\n') + '\n';
}

// ====== 将结构化输出转换为 markdown 文本 ======
function renderOutputToMd(stage: string, data: any, nodeTitleMap?: Map<string, string>): string {
  if (!data) return '';
  switch (stage) {
    case 'ideation':
      return (
        `## 项目概述\n\n` +
        (data.objectives ? `**核心目标**: ${data.objectives.join('、')}\n\n` : '') +
        (data.audience ? `**目标受众**: ${data.audience}\n\n` : '') +
        (data.painPoints ? `**核心痛点**: ${data.painPoints.join('; ')}\n\n` : '') +
        (data.constraints?.budget ? `**预算**: ${data.constraints.budget}\n` : '') +
        (data.constraints?.timeline ? `**时间线**: ${data.constraints.timeline}\n` : '') +
        (data.constraints?.technology ? `**技术**: ${data.constraints.technology}\n` : '') +
        (data.deliverables ? `**交付物**: ${data.deliverables.join('; ')}\n\n` : '') +
        (data.expertAdvice ? renderExpertAdvice(data.expertAdvice) : '')
      );

    case 'outline':
      return renderOutlineNodes(data);

    case 'content':
      return data || '';

    case 'prompts': {
      if (!data.slides?.length) return '';
      return data.slides.map((s: any, i: number) => {
        const useElements = s.elements?.length > 0;
        const elementLines = useElements ? s.elements.map((el: any) => {
          switch (el.type) {
            case 'title':
            case 'subtitle':
            case 'text':
              return `[${el.type}] ${el.content || ''}`;
            case 'bullet_list':
              return (el.items || []).map((item: string) => `- ${item}`).join('\n');
            case 'table':
              const hdr = el.headers?.length ? `| ${el.headers.join(' | ')} |\n| ${el.headers.map(() => '---').join(' | ')} |` : '';
              const rows = (el.rows || []).map((r: string[]) => `| ${r.join(' | ')} |`).join('\n');
              return `${hdr}\n${rows}`;
            case 'image':
              return `[图片] ${el.imagePrompt || ''}${el.aspectRatio ? ` (${el.aspectRatio})` : ''}`;
            case 'chart':
              return `[${el.chartType?.toUpperCase() || '图表'}图] ${el.content || ''}`;
            default:
              return el.content || '';
          }
        }).join('\n\n') : '';
        const legacyLines = (!useElements && s.sections) ? s.sections.map((sec: any) => {
          switch (sec.type) {
            case 'text': return sec.content;
            case 'bullet_list': return (sec.items || []).map((item: string) => `- ${item}`).join('\n');
            case 'data':
              const lhdr = sec.headers?.length ? `| ${sec.headers.join(' | ')} |\n| ${sec.headers.map(() => '---').join(' | ')} |` : '';
              const lrows = (sec.rows || []).map((r: string[]) => `| ${r.join(' | ')} |`).join('\n');
              return `${lhdr}\n${lrows}`;
            case 'visual': return `[视觉] ${sec.description || ''}`;
            case 'quote': return `> ${sec.content}${sec.source ? `\n> — ${sec.source}` : ''}`;
            default: return '';
          }
        }).filter(Boolean).join('\n\n') : '';
        const contentBody = elementLines || legacyLines;
        const bgInfo = s.background ? `\n背景: ${s.background.type}${s.background.color ? ' ' + s.background.color : ''}${s.background.imagePrompt ? ' (' + s.background.imagePrompt + ')' : ''}` : '';
        const genInfo = s.imageGenerationPrompt ? `\n🎨 整页生图: ${s.imageGenerationPrompt}` : '';
        return `### 幻灯片 ${i + 1}：${s.title}\n\n${s.subtitle ? `*${s.subtitle}*\n\n` : ''}${contentBody}${bgInfo}${genInfo}${s.speakerNotes ? `\n\n讲者备注: ${s.speakerNotes}` : ''}`;
      }).join('\n\n---\n\n');
    }

    default:
      return JSON.stringify(data, null, 2);
  }
}

function renderOutlineNodes(data: any): string {
  if (!data) return '';
  const parts: string[] = [];
  if (data.name) parts.push(`## ${data.name}\n`);
  if (data.overview) parts.push(`${data.overview}\n\n`);
  if (data.chapters?.length) {
    for (const ch of data.chapters) {
      parts.push(`## ${ch.title}\n`);
      if (ch.coreArgument) parts.push(`> ${ch.coreArgument}\n\n`);
    }
  }
  return parts.join('');
}

function renderSlideVisual(s: any): string {
  if (!s.visualDescription) return '';
  const vd = s.visualDescription;
  const parts: string[] = [];
  const layoutLabel = vd.layout?.imagePosition ? `${vd.layout.imagePosition} · ${vd.layout.arrangement || ''}` : '';
  parts.push(`\n\n🎨 ${layoutLabel}`);
  if (vd.colorScheme) {
    parts.push(` ▸ 背景:${vd.colorScheme.background} 文字:${vd.colorScheme.textColor} 强调:${vd.colorScheme.accentColor}`);
  }
  return parts.join('');
}

// ====== 生成结果消息组件 ======
function GenerationResultMessage({ data, renderMarkdown }: { data: any; renderMarkdown: (text: string) => string }) {
  const [copiedContent, setCopiedContent] = useState(false);
  const [copiedPrompt, setCopiedPrompt] = useState(false);

  const copyText = async (text: string, type: 'content' | 'prompt') => {
    try {
      await navigator.clipboard.writeText(text);
      if (type === 'content') { setCopiedContent(true); setTimeout(() => setCopiedContent(false), 2000); }
      else { setCopiedPrompt(true); setTimeout(() => setCopiedPrompt(false), 2000); }
    } catch {}
  };

  const STAGE_LABELS: Record<string, string> = {
    ideation: '方案构思', outline: '大纲', content: '内容', prompts: '幻灯片',
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2 text-sm">
        <span className="text-green-600 font-medium">✅ {STAGE_LABELS[data.stage] || data.stage}生成完成</span>
      </div>

      {data.contentMd && (
        <div className="relative group">
          <div className="prose prose-sm max-w-none text-gray-800 leading-relaxed" dangerouslySetInnerHTML={{ __html: renderMarkdown(data.contentMd) }} />
          <button onClick={() => copyText(data.contentMd, 'content')}
            className="absolute top-0 right-0 text-xs px-2 py-1 bg-white border border-gray-200 rounded shadow-sm cursor-pointer hover:bg-gray-50 opacity-0 group-hover:opacity-100 transition-opacity"
          >{copiedContent ? '已复制' : '📋 复制内容'}</button>
        </div>
      )}

      {data.prompt && (
        <details className="text-xs">
          <summary className="cursor-pointer text-gray-500 hover:text-gray-700 font-medium select-none">查看本次使用的提示词</summary>
          <div className="relative mt-1">
            <pre className="bg-gray-100 p-2.5 rounded text-xs overflow-auto whitespace-pre-wrap max-h-48 leading-relaxed">{data.prompt}</pre>
            <button onClick={() => copyText(data.prompt, 'prompt')}
              className="absolute top-1.5 right-1.5 text-xs px-2 py-1 bg-white border border-gray-200 rounded shadow-sm cursor-pointer hover:bg-gray-50"
            >{copiedPrompt ? '已复制' : '📋 复制提示词'}</button>
          </div>
        </details>
      )}
    </div>
  );
}
