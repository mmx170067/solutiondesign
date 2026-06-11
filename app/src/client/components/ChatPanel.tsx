import { useState, useEffect, useRef } from 'react';
import axios from 'axios';
import { getToken } from '../App.js';

interface Message { id: string; role: 'user' | 'assistant'; content: string; timestamp?: number }

interface Props {
  projectId: string;
  stage: string;
  document: any;
  onStageComplete: (data: any) => void;
}

type StageInfo = { label: string; hint: string; placeholder: string; action: string; next: string };

const STAGE_INFO: Record<string, { label: string; hint: string; placeholder: string; action: string; next: string }> = {
  ideation: {
    label: '构思访谈',
    hint: '与 AI 讨论你的方案目标、受众和核心要求',
    placeholder: '描述你的方案需求，例如：设计一个高可用的微服务架构...',
    action: '完成构思 → 大纲',
    next: 'outline',
  },
  outline: {
    label: '大纲生成',
    hint: 'AI 将基于构思阶段的结果生成结构化的文档大纲',
    placeholder: '补充你希望包含的章节或特殊要求...',
    action: '完成大纲 → 内容',
    next: 'content',
  },
  content: {
    label: '内容填充',
    hint: '为每个章节生成详细内容，包含段落、列表、表格等',
    placeholder: '指出需要特别强调的内容或补充资料...',
    action: '完成内容 → 提示词',
    next: 'prompts',
  },
  prompts: {
    label: '提示词',
    hint: '为每页内容生成 AI 绘图提示词',
    placeholder: '描述你期望的图片风格或特殊要求...',
    action: '完成提示词 → 生图',
    next: 'images',
  },
  images: {
    label: '生图',
    hint: '根据提示词批量生成配图',
    placeholder: '输入图片生成参数...',
    action: '生成图片',
    next: 'render',
  },
  render: {
    label: '导出',
    hint: '选择格式并导出最终方案',
    placeholder: '确认导出设置...',
    action: '导出文档',
    next: '',
  },
};

export default function ChatPanel({ projectId, stage, document, onStageComplete }: Props) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [streaming, setStreaming] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState('');
  const messagesEnd = useRef<HTMLDivElement>(null);

  const info = STAGE_INFO[stage] || { label: stage, hint: '', placeholder: '输入消息...', action: '生成' };

  useEffect(() => { loadHistory(); }, [projectId]);

  useEffect(() => {
    messagesEnd.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  useEffect(() => {
    setError('');
  }, [stage]);

  const loadHistory = async () => {
    try {
      const res = await axios.get(`/api/chat/history/${projectId}`);
      setMessages(res.data.messages || []);
    } catch (e) { console.error(e); }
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
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
        body: JSON.stringify({ projectId, message: userMsg.content, stage }),
      });

      if (!response.ok) {
        const errData = await response.json().catch(() => ({}));
        throw new Error(errData.error || `请求失败 (${response.status})`);
      }

      const reader = response.body!.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      let fullContent = '';
      let hasError = false;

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
              if (data.type === 'error') {
                fullContent += `\n[错误] ${data.content}`;
                hasError = true;
              } else {
                fullContent += data.content || '';
              }
              setMessages(m => m.map(msg =>
                msg.id === assistantId ? { ...msg, content: fullContent } : msg
              ));
            } catch { /* skip parse errors */ }
          }
        }
      }
      if (hasError) setError('AI 响应包含错误，请重试');
    } catch (e: any) {
      const errMsg = `连接失败: ${e.message}`;
      setMessages(m => m.map(msg =>
        msg.id === (Date.now() + 1).toString() ? { ...msg, content: errMsg } : msg
      ));
      setError(e.message);
    } finally {
      setStreaming(false);
    }
  };

  const handleGenerate = async () => {
    setGenerating(true);
    setError('');
    // 取最近一条用户消息作为额外上下文
    const lastUserMsg = [...messages].reverse().find(m => m.role === 'user')?.content || '';
    try {
      const res = await axios.post('/api/chat/structured', { projectId, stage, userInput: lastUserMsg });
      onStageComplete(res.data.data);
    } catch (e: any) {
      const errMsg = e.response?.data?.error || e.message;
      setError(`生成失败: ${errMsg}`);
    }
    setGenerating(false);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      {/* 阶段标题和操作按钮 */}
      <div style={{
        padding: '12px 16px', borderBottom: '1px solid #eee',
        display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexShrink: 0,
      }}>
        <div>
          <span style={{ fontSize: 14, color: '#333', fontWeight: 500 }}>{info.label}</span>
          <span style={{ fontSize: 12, color: '#999', marginLeft: 8 }}>{info.hint}</span>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          {error && (
            <span style={{ fontSize: 12, color: '#e53935', alignSelf: 'center' }}>{error}</span>
          )}
          <button
            onClick={handleGenerate}
            disabled={generating}
            style={{
              padding: '6px 16px', background: generating ? '#ccc' : '#34a853', color: 'white',
              border: 'none', borderRadius: 4, fontSize: 13, cursor: generating ? 'not-allowed' : 'pointer',
              whiteSpace: 'nowrap',
            }}
          >
            {generating ? '生成中...' : info.action}
          </button>
        </div>
      </div>

      {/* 消息列表 */}
        <div style={{ flex: 1, overflow: 'auto', padding: 16, background: '#fafafa' }}>
          {messages.length === 0 && (
            <div style={{ textAlign: 'center', color: '#ccc', marginTop: 60, fontSize: 14 }}>
              <p style={{ fontSize: 24, marginBottom: 12 }}>💬</p>
              <p style={{ color: '#999' }}>开始与 AI 顾问对话</p>
              <p style={{ fontSize: 12, marginTop: 4, color: '#bbb' }}>{info.hint}</p>
              <div style={{ marginTop: 24, background: '#f0f7ff', borderRadius: 8, padding: '12px 16px', display: 'inline-block', textAlign: 'left' }}>
                <p style={{ fontSize: 12, color: '#1a73e8', fontWeight: 500, marginBottom: 4 }}>操作提示</p>
                <p style={{ fontSize: 12, color: '#555', lineHeight: 1.6 }}>
                  1. 在输入框中描述你的方案需求 → 发送<br />
                  2. 与 AI 多轮对话，逐步澄清需求<br />
                  3. 信息充分后，点击上方绿色按钮 <strong style={{ color: '#34a853' }}>{info.action}</strong> 进入下一阶段
                </p>
              </div>
            </div>
          )}
        {messages.map((m, i) => (
          <div key={m.id || i} style={{ marginBottom: 16, textAlign: m.role === 'user' ? 'right' : 'left' }}>
            <div style={{
              display: 'inline-block',
              maxWidth: '85%',
              padding: '10px 14px',
              borderRadius: 12,
              background: m.role === 'user' ? '#1a73e8' : 'white',
              color: m.role === 'user' ? 'white' : '#333',
              fontSize: 14,
              lineHeight: 1.6,
              whiteSpace: 'pre-wrap',
              wordBreak: 'break-word',
              boxShadow: m.role === 'user' ? 'none' : '0 1px 2px rgba(0,0,0,0.06)',
            }}>
              {m.content || (streaming && i === messages.length - 1 ? (
                <span style={{ color: '#999' }}>思考中...</span>
              ) : '')}
            </div>
            <div style={{ fontSize: 11, color: '#ccc', marginTop: 4 }}>
              {new Date(m.timestamp || Date.now()).toLocaleTimeString()}
            </div>
          </div>
        ))}
        <div ref={messagesEnd} />
      </div>

      {/* 输入区 */}
      <div style={{
        padding: '12px 16px', borderTop: '1px solid #eee',
        display: 'flex', gap: 8, background: 'white', flexShrink: 0,
      }}>
        <input
          value={input}
          onChange={e => setInput(e.target.value)}
          onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } }}
          placeholder={info.placeholder}
          style={{
            flex: 1, padding: '10px 14px', border: '1px solid #ddd', borderRadius: 8, fontSize: 14, outline: 'none',
          }}
          disabled={streaming}
        />
        <button
          onClick={send}
          disabled={streaming}
          style={{
            padding: '10px 20px', background: streaming ? '#ccc' : '#1a73e8', color: 'white', border: 'none',
            borderRadius: 8, fontSize: 14, cursor: streaming ? 'not-allowed' : 'pointer', whiteSpace: 'nowrap',
          }}
        >
          {streaming ? '生成中...' : '发送'}
        </button>
      </div>
    </div>
  );
}
