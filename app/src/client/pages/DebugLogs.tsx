import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';

interface LogEntry {
  id: string;
  timestamp: string;
  action: string;
  documentId?: string;
  stage?: string;
  model?: string;
  provider?: string;
  status: string;
  messages: { role: string; content: string }[];
  response?: any;
  error?: string;
  durationMs?: number;
  tiers?: { tier: number; status: string; error?: string }[];
}

const STATUS_COLORS: Record<string, string> = {
  success: 'text-green-600 bg-green-50',
  error: 'text-red-600 bg-red-50',
  timeout: 'text-orange-600 bg-orange-50',
  pending: 'text-gray-400 bg-gray-50',
};

const ACTION_LABELS: Record<string, string> = {
  chat_stream: '流式对话',
  structured: '结构化生成',
  structured_retry: '重试',
  regenerate: '重新生成',
};

export default function DebugLogsPage() {
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const navigate = useNavigate();

  const loadLogs = async () => {
    setLoading(true);
    try {
      const res = await axios.get('/api/debug/logs?limit=100');
      setLogs(res.data);
    } catch (e: any) {
      setError(`加载失败: ${e.message}`);
    }
    setLoading(false);
  };

  useEffect(() => { loadLogs(); }, []);

  const clearLogs = async () => {
    try {
      await axios.delete('/api/debug/logs');
      setLogs([]);
    } catch {}
  };

  const formatTime = (ts: string) => {
    const d = new Date(ts);
    return d.toLocaleTimeString('zh-CN', { hour12: false });
  };

  const formatDate = (ts: string) => {
    const d = new Date(ts);
    return d.toLocaleDateString('zh-CN', { month: '2-digit', day: '2-digit' }) + ' ' + formatTime(ts);
  };

  const truncate = (s: string, n: number) => s.length > n ? s.slice(0, n) + '...' : s;

  const copyEntry = (entry: LogEntry) => {
    const text = [
      `=== Debug Log ===`,
      `Timestamp: ${entry.timestamp}`,
      `Action: ${ACTION_LABELS[entry.action] || entry.action}`,
      `Status: ${entry.status}`,
      `Duration: ${entry.durationMs ? entry.durationMs + 'ms' : '-'}`,
      `Document: ${entry.documentId || '-'}`,
      `Stage: ${entry.stage || '-'}`,
      `Model: ${entry.model || '-'}`,
      `Provider: ${entry.provider || '-'}`,
      entry.tiers ? `Tiers: ${JSON.stringify(entry.tiers, null, 2)}` : '',
      entry.error ? `Error: ${entry.error}` : '',
      ``,
      `=== Request Messages ===`,
      entry.messages.map(m => `[${m.role}]\n${m.content}`).join('\n\n---\n\n'),
      ``,
      entry.response ? `=== Response ===\n${JSON.stringify(entry.response, null, 2)}` : '',
    ].filter(Boolean).join('\n');

    navigator.clipboard.writeText(text).then(() => {
      setCopiedId(entry.id);
      setTimeout(() => setCopiedId(null), 2000);
    });
  };

  return (
    <div className="flex flex-col h-screen bg-gray-50">
      <div className="flex items-center justify-between px-4 py-2 bg-white border-b border-gray-200 shrink-0">
        <div className="flex items-center gap-3">
          <button onClick={() => navigate(-1)} className="bg-none border-none cursor-pointer text-lg p-0.5 text-gray-600">←</button>
          <h2 className="m-0 text-base font-semibold text-gray-800">Debug 日志</h2>
          <span className="text-xs text-gray-400">共 {logs.length} 条</span>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={loadLogs} className="px-3 py-1 text-xs bg-white border border-gray-300 rounded cursor-pointer hover:bg-gray-50">刷新</button>
          <button onClick={clearLogs} className="px-3 py-1 text-xs bg-red-50 text-red-600 border border-red-200 rounded cursor-pointer hover:bg-red-100">清空</button>
        </div>
      </div>

      {error && (
        <div className="px-4 py-2 bg-red-50 text-sm text-red-600">{error}</div>
      )}

      <div className="flex-1 overflow-auto">
        {loading ? (
          <div className="flex items-center justify-center h-full">
            <p className="text-gray-400 text-sm">加载中...</p>
          </div>
        ) : logs.length === 0 ? (
          <div className="flex items-center justify-center h-full">
            <div className="text-center">
              <p className="text-gray-300 text-3xl mb-3">📋</p>
              <p className="text-gray-400 text-sm">暂无日志</p>
              <p className="text-xs text-gray-300 mt-1">执行一次生成操作后刷新</p>
            </div>
          </div>
        ) : (
          <div className="p-3 space-y-2">
            {logs.map(entry => (
              <div key={entry.id} className="bg-white rounded-lg border border-gray-200 overflow-hidden">
                <div
                  onClick={() => setExpandedId(expandedId === entry.id ? null : entry.id)}
                  className="flex items-center gap-3 px-3 py-2 cursor-pointer hover:bg-gray-50"
                >
                  <span className={`text-xs px-1.5 py-0.5 rounded font-medium ${STATUS_COLORS[entry.status] || 'text-gray-500 bg-gray-100'}`}>
                    {entry.status === 'success' ? '成功' : entry.status === 'error' ? '失败' : entry.status === 'timeout' ? '超时' : '等待'}
                  </span>
                  <span className="text-xs font-medium text-gray-700 w-20 shrink-0">{ACTION_LABELS[entry.action] || entry.action}</span>
                  <span className="text-2xs text-gray-400 w-14 shrink-0">{entry.stage || '-'}</span>
                  <span className="text-2xs text-gray-400 w-14 shrink-0">{entry.durationMs ? `${entry.durationMs}ms` : '-'}</span>
                  <span className="text-2xs text-gray-400 w-20 shrink-0 truncate">{entry.model || '-'}</span>
                  <span className="flex-1 text-2xs text-gray-300 truncate">{entry.documentId || ''}</span>
                  <span className="text-2xs text-gray-400 shrink-0">{formatTime(entry.timestamp)}</span>
                  <span className="text-gray-300 text-xs ml-1">{expandedId === entry.id ? '▲' : '▼'}</span>
                </div>

                {expandedId === entry.id && (
                  <div className="border-t border-gray-100">
                    {/* 错误信息 */}
                    {entry.error && (
                      <div className="px-3 py-2 bg-red-50 border-b border-red-100">
                        <span className="text-xs font-medium text-red-600">错误: </span>
                        <span className="text-xs text-red-500">{entry.error}</span>
                      </div>
                    )}

                    {/* Tiers */}
                    {entry.tiers && entry.tiers.length > 0 && (
                      <div className="px-3 py-2 bg-gray-50 border-b border-gray-100 flex gap-2">
                        {entry.tiers.map((t, i) => (
                          <span key={i} className={`text-2xs px-1.5 py-0.5 rounded ${t.status === 'success' ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}`}>
                            Tier {t.tier}: {t.status === 'success' ? '成功' : `失败${t.error ? ` (${t.error})` : ''}`}
                          </span>
                        ))}
                      </div>
                    )}

                    {/* 请求消息 */}
                    <div className="px-3 py-2 border-b border-gray-100">
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-xs font-medium text-gray-500">请求消息 ({entry.messages.length} 条)</span>
                        <button
                          onClick={(e) => { e.stopPropagation(); copyEntry(entry); }}
                          className={`px-2 py-0.5 text-2xs rounded border-none cursor-pointer ${copiedId === entry.id ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-500 hover:bg-gray-200'}`}
                        >{copiedId === entry.id ? '已复制' : '复制'}</button>
                      </div>
                      {entry.messages.map((msg, i) => (
                        <div key={i} className="mb-1.5">
                          <span className={`inline-block text-2xs px-1 py-0.5 rounded font-medium mb-0.5 ${
                            msg.role === 'system' ? 'bg-purple-100 text-purple-700' :
                            msg.role === 'user' ? 'bg-blue-100 text-blue-700' :
                            'bg-green-100 text-green-700'
                          }`}>
                            {msg.role === 'system' ? '系统' : msg.role === 'user' ? '用户' : '助手'}
                            {i === 0 ? ' (主提示词)' : ''}
                          </span>
                          <pre className="text-2xs text-gray-600 whitespace-pre-wrap font-sans bg-gray-50 rounded px-2 py-1 max-h-32 overflow-y-auto">
                            {truncate(msg.content, 3000)}
                          </pre>
                        </div>
                      ))}
                    </div>

                    {/* 响应 */}
                    {entry.response && (
                      <div className="px-3 py-2">
                        <span className="text-xs font-medium text-gray-500">响应</span>
                        <pre className="text-2xs text-gray-600 whitespace-pre-wrap font-sans bg-gray-50 rounded px-2 py-1 mt-1 max-h-48 overflow-y-auto">
                          {typeof entry.response === 'string'
                            ? truncate(entry.response, 5000)
                            : truncate(JSON.stringify(entry.response, null, 2), 5000)
                          }
                        </pre>
                      </div>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
