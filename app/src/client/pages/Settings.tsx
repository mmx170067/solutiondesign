import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';

const ASPECT_RATIOS = ['1:1', '3:2', '2:3', '3:4', '4:3', '1:4', '4:1', '4:5', '5:4', '1:8', '8:1', '9:16', '16:9', '21:9', '9:21'];
const RESOLUTIONS = ['512', '1K', '2K', '4K'];

export default function SettingsPage() {
  const [baseUrl, setBaseUrl] = useState('');
  const [apiKeyHint, setApiKeyHint] = useState('');
  const [hasApiKey, setHasApiKey] = useState(false);
  const [apiKey, setApiKey] = useState('');
  const [chatModel, setChatModel] = useState('');
  const [chatModels, setChatModels] = useState<string[]>([]);
  const [chatModelsLoading, setChatModelsLoading] = useState(false);
  const [chatModelsError, setChatModelsError] = useState('');
  const [maxTokens, setMaxTokens] = useState(65535);
  const [contextWindow, setContextWindow] = useState(256000);
  const [enableWebSearch, setEnableWebSearch] = useState(true);
  const [template, setTemplate] = useState('1');
  // 图片生成
  const [imageProvider, setImageProvider] = useState<'openai' | 'gemini'>('openai');
  const [imageBaseUrl, setImageBaseUrl] = useState('');
  const [imageApiKeyHint, setImageApiKeyHint] = useState('');
  const [hasImageApiKey, setHasImageApiKey] = useState(false);
  const [imageApiKey, setImageApiKey] = useState('');
  const [imageModel, setImageModel] = useState('');
  const [imageModels, setImageModels] = useState<string[]>([]);
  const [imageModelsLoading, setImageModelsLoading] = useState(false);
  const [imageModelsError, setImageModelsError] = useState('');
  const [imageSize, setImageSize] = useState('1024x1024');
  const [imageQuality, setImageQuality] = useState('standard');
  const [imageResolution, setImageResolution] = useState('2K');
  const [imageAspectRatio, setImageAspectRatio] = useState('16:9');
  const [editableFileBaseUrl, setEditableFileBaseUrl] = useState('');
  const [editableFileApiKeyHint, setEditableFileApiKeyHint] = useState('');
  const [hasEditableFileApiKey, setHasEditableFileApiKey] = useState(false);
  const [editableFileApiKey, setEditableFileApiKey] = useState('');
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState('');
  const navigate = useNavigate();

  useEffect(() => {
    axios.get('/api/settings').then(r => {
      setBaseUrl(r.data.openaiBaseUrl);
      setApiKeyHint(r.data.openaiApiKeyHint);
      setHasApiKey(r.data.hasApiKey);
      setChatModel(r.data.chatModel);
      setMaxTokens(r.data.maxTokens);
      setContextWindow(r.data.contextWindow);
      setEnableWebSearch(r.data.enableWebSearch);
      setTemplate(r.data.template || '1');
      setImageProvider(r.data.imageProvider || 'openai');
      setImageBaseUrl(r.data.imageBaseUrl);
      setImageApiKeyHint(r.data.imageApiKeyHint);
      setHasImageApiKey(r.data.hasImageApiKey);
      setImageModel(r.data.imageModel);
      setImageSize(r.data.imageSize);
      setImageQuality(r.data.imageQuality);
      setImageResolution(r.data.imageResolution || '2K');
      setImageAspectRatio(r.data.imageAspectRatio || '16:9');
      setEditableFileBaseUrl(r.data.editableFileBaseUrl || '');
      setEditableFileApiKeyHint(r.data.editableFileApiKeyHint || '');
      setHasEditableFileApiKey(r.data.hasEditableFileApiKey || false);
    });
  }, []);

  const fetchChatModels = async () => {
    setChatModelsLoading(true);
    setChatModelsError('');
    setChatModels([]);
    try {
      const res = await axios.get('/api/settings/models');
      setChatModels(res.data.models || []);
      if (!res.data.models || res.data.models.length === 0) {
        setChatModelsError('未找到可用模型。请确认 API Base URL 和 API Key 配置正确。');
      }
    } catch (e: any) {
      setChatModelsError('查询对话模型失败: ' + (e.response?.data?.error || e.message));
    }
    setChatModelsLoading(false);
  };

  const fetchImageModels = async () => {
    setImageModelsLoading(true);
    setImageModelsError('');
    setImageModels([]);
    try {
      const res = await axios.get('/api/image/models');
      setImageModels(res.data.models || []);
      if (!res.data.models || res.data.models.length === 0) {
        setImageModelsError('未找到可用模型。请确认 API Base URL 和 API Key 配置正确。');
      }
    } catch (e: any) {
      setImageModelsError('查询图片模型失败: ' + (e.response?.data?.error || e.message));
    }
    setImageModelsLoading(false);
  };

  const save = async () => {
    setSaving(true);
    setMsg('');
    try {
      const body: any = {};
      if (baseUrl) body.openaiBaseUrl = baseUrl;
      if (apiKey) body.openaiApiKey = apiKey;
      if (chatModel) body.chatModel = chatModel;
      body.maxTokens = maxTokens;
      body.contextWindow = contextWindow;
      body.enableWebSearch = enableWebSearch;
      body.template = template;
      body.imageProvider = imageProvider;
      if (imageBaseUrl) body.imageBaseUrl = imageBaseUrl;
      if (imageApiKey) body.imageApiKey = imageApiKey;
      if (imageModel) body.imageModel = imageModel;
      body.imageSize = imageSize;
      body.imageQuality = imageQuality;
      body.imageResolution = imageResolution;
      body.imageAspectRatio = imageAspectRatio;
      if (editableFileBaseUrl) body.editableFileBaseUrl = editableFileBaseUrl;
      if (editableFileApiKey) body.editableFileApiKey = editableFileApiKey;
      await axios.put('/api/settings', body);
      setMsg('设置已保存');
      setApiKey('');
      setImageApiKey('');
      setEditableFileApiKey('');
    } catch (e: any) {
      setMsg('保存失败: ' + (e.response?.data?.error || e.message));
    }
    setSaving(false);
  };

  return (
    <div className="max-w-[520px] mx-auto py-10 px-5 h-screen overflow-y-auto">
      <div className="flex items-center gap-3 mb-8">
        <button onClick={() => navigate('/')} className="bg-none border-none cursor-pointer text-lg text-gray-500 p-1">←</button>
        <h2 className="m-0 text-xl font-semibold text-gray-800">全局设置</h2>
      </div>

      <h3 className="text-sm font-semibold text-gray-500 mb-4 pb-2 border-b border-gray-200">LLM 连接</h3>

      <div className="mb-5">
        <label className="block text-sm text-gray-500 mb-1 font-medium">API Base URL</label>
        <input value={baseUrl} onChange={e => setBaseUrl(e.target.value)} placeholder="https://api.openai.com/v1"
          className="w-full px-2.5 py-2 border border-gray-300 rounded text-sm outline-none box-border" />
      </div>

      <div className="mb-5">
        <label className="block text-sm text-gray-500 mb-1 font-medium">
          API Key {hasApiKey && <span className="text-xs text-gray-400">({apiKeyHint})</span>}
        </label>
        <input value={apiKey} onChange={e => setApiKey(e.target.value)} type="password"
          placeholder={hasApiKey ? '输入新 Key 以替换' : '必填'}
          className="w-full px-2.5 py-2 border border-gray-300 rounded text-sm outline-none box-border" />
      </div>

      <div className="mb-5">
        <label className="block text-sm text-gray-500 mb-1 font-medium">对话模型 (Chat Model)</label>
        <div className="flex gap-2">
          <input value={chatModel} onChange={e => setChatModel(e.target.value)} placeholder="gpt-4o / deepseek-chat"
            className="flex-1 px-2.5 py-2 border border-gray-300 rounded text-sm outline-none box-border" />
          <button onClick={fetchChatModels} disabled={chatModelsLoading}
            className="px-3 py-2 text-xs bg-gray-100 text-gray-600 rounded border border-gray-300 cursor-pointer whitespace-nowrap hover:bg-gray-200 disabled:opacity-50"
          >{chatModelsLoading ? '查询中...' : '查询'}</button>
        </div>
        {chatModelsError && <p className="mt-1 text-xs text-red-500">{chatModelsError}</p>}
        {chatModels.length > 0 && (
          <div className="mt-1 max-h-32 overflow-y-auto border border-gray-200 rounded bg-white">
            {chatModels.map(m => (
              <button key={m} onClick={() => setChatModel(m)}
                className={`w-full px-2.5 py-1.5 text-xs text-left border-none cursor-pointer hover:bg-blue-50 ${chatModel === m ? 'bg-blue-100 text-blue-700 font-medium' : 'text-gray-700'}`}
              >{m}</button>
            ))}
          </div>
        )}
      </div>

      <h3 className="text-sm font-semibold text-gray-500 mb-4 pt-4 pb-2 border-b border-gray-200">性能与上下文</h3>

      <div className="mb-5">
        <label className="block text-sm text-gray-500 mb-1 font-medium">最大上下文窗口 (tokens)</label>
        <input type="number" value={contextWindow} onChange={e => setContextWindow(parseInt(e.target.value) || 256000)}
          className="w-full px-2.5 py-2 border border-gray-300 rounded text-sm outline-none box-border" />
        <p className="text-2xs text-gray-400 mt-1">默认 256000，超出时从最早的消息开始截断</p>
      </div>

      <div className="mb-5">
        <label className="block text-sm text-gray-500 mb-1 font-medium">单次最大输出 (tokens)</label>
        <input type="number" value={maxTokens} onChange={e => setMaxTokens(parseInt(e.target.value) || 65535)}
          className="w-full px-2.5 py-2 border border-gray-300 rounded text-sm outline-none box-border" />
        <p className="text-2xs text-gray-400 mt-1">默认 65535，限制每次 LLM 调用的最大生成长度</p>
      </div>

      <h3 className="text-sm font-semibold text-gray-500 mb-4 pt-4 pb-2 border-b border-gray-200">功能开关</h3>

      <div className="mb-5 flex items-center justify-between">
        <div>
          <label className="text-sm text-gray-500 font-medium">互联网搜索</label>
          <p className="text-2xs text-gray-400 mt-0.5">生成时自动搜索互联网作为参考</p>
        </div>
        <button
          onClick={() => setEnableWebSearch(!enableWebSearch)}
          className={`relative w-10 h-5 rounded-full border-none cursor-pointer transition-colors ${enableWebSearch ? 'bg-blue-500' : 'bg-gray-300'}`}
        >
          <span className={`absolute top-0.5 w-4 h-4 bg-white rounded-full shadow transition-transform ${enableWebSearch ? 'translate-x-5' : 'translate-x-0.5'}`} />
        </button>
      </div>

      <div className="mb-5">
        <label className="block text-sm text-gray-500 mb-1 font-medium">模板版本</label>
        <select value={template} onChange={e => setTemplate(e.target.value)}
          className="w-full px-2.5 py-2 border border-gray-300 rounded text-sm outline-none box-border bg-white"
        >
          <option value="1">Template 1（默认）</option>
          <option value="2">Template 2</option>
          <option value="3">Template 3</option>
        </select>
        <p className="text-2xs text-gray-400 mt-1">选择提示词/文档模板版本，后续扩展用</p>
      </div>

      <h3 className="text-sm font-semibold text-gray-500 mb-4 pt-4 pb-2 border-b border-gray-200">图片生成</h3>

      <div className="mb-5">
        <label className="block text-sm text-gray-500 mb-1 font-medium">图片供应商</label>
        <select value={imageProvider} onChange={e => setImageProvider(e.target.value as 'openai' | 'gemini')}
          className="w-full px-2.5 py-2 border border-gray-300 rounded text-sm outline-none box-border bg-white"
        >
          <option value="openai">OpenAI 兼容</option>
          <option value="gemini">Gemini 兼容 (第三方)</option>
        </select>
      </div>

      <div className="mb-5">
        <label className="block text-sm text-gray-500 mb-1 font-medium">
          {imageProvider === 'gemini' ? '图片 API Base URL' : '图片 API Base URL'}
        </label>
        <input value={imageBaseUrl} onChange={e => setImageBaseUrl(e.target.value)}
          placeholder={imageProvider === 'gemini' ? 'https://generativelanguage.googleapis.com/v1beta' : '留空则复用 LLM 的 Base URL'}
          className="w-full px-2.5 py-2 border border-gray-300 rounded text-sm outline-none box-border" />
      </div>

      <div className="mb-5">
        <label className="block text-sm text-gray-500 mb-1 font-medium">
          {imageProvider === 'gemini' ? 'Gemini API Key' : '图片 API Key'}
          {hasImageApiKey && <span className="text-xs text-gray-400">({imageApiKeyHint})</span>}
        </label>
        <input value={imageApiKey} onChange={e => setImageApiKey(e.target.value)} type="password"
          placeholder={hasImageApiKey ? '输入新 Key 以替换' : '必填'}
          className="w-full px-2.5 py-2 border border-gray-300 rounded text-sm outline-none box-border" />
      </div>

      <div className="mb-5">
        <label className="block text-sm text-gray-500 mb-1 font-medium">图片模型</label>
        <div className="flex gap-2">
          <input value={imageModel} onChange={e => setImageModel(e.target.value)}
            placeholder={imageProvider === 'gemini' ? 'gemini-3.1-flash-image' : 'gpt-image-2 / dall-e-3'}
            className="flex-1 px-2.5 py-2 border border-gray-300 rounded text-sm outline-none box-border" />
          <button onClick={fetchImageModels} disabled={imageModelsLoading}
            className="px-3 py-2 text-xs bg-gray-100 text-gray-600 rounded border border-gray-300 cursor-pointer whitespace-nowrap hover:bg-gray-200 disabled:opacity-50"
          >{imageModelsLoading ? '查询中...' : '查询'}</button>
        </div>
        {imageModelsError && <p className="mt-1 text-xs text-red-500">{imageModelsError}</p>}
        {imageModels.length > 0 && (
          <div className="mt-1 max-h-32 overflow-y-auto border border-gray-200 rounded bg-white">
            {imageModels.map(m => (
              <button key={m} onClick={() => setImageModel(m)}
                className={`w-full px-2.5 py-1.5 text-xs text-left border-none cursor-pointer hover:bg-blue-50 ${imageModel === m ? 'bg-blue-100 text-blue-700 font-medium' : 'text-gray-700'}`}
              >{m}</button>
            ))}
          </div>
        )}
      </div>

      {imageProvider === 'openai' ? (
        <div className="mb-5 flex gap-3">
          <div className="flex-1">
            <label className="block text-sm text-gray-500 mb-1 font-medium">默认尺寸</label>
            <select value={imageSize} onChange={e => setImageSize(e.target.value)}
              className="w-full px-2.5 py-2 border border-gray-300 rounded text-sm outline-none box-border bg-white"
            >
              <option value="1024x1024">1024×1024 (方形)</option>
              <option value="1792x1024">1792×1024 (横屏)</option>
              <option value="1024x1792">1024×1792 (竖屏)</option>
            </select>
          </div>
          <div className="flex-1">
            <label className="block text-sm text-gray-500 mb-1 font-medium">质量</label>
            <select value={imageQuality} onChange={e => setImageQuality(e.target.value)}
              className="w-full px-2.5 py-2 border border-gray-300 rounded text-sm outline-none box-border bg-white"
            >
              <option value="standard">标准</option>
              <option value="hd">高清 (HD)</option>
            </select>
          </div>
        </div>
      ) : (
        <div className="mb-5 flex gap-3">
          <div className="flex-1">
            <label className="block text-sm text-gray-500 mb-1 font-medium">分辨率</label>
            <select value={imageResolution} onChange={e => setImageResolution(e.target.value)}
              className="w-full px-2.5 py-2 border border-gray-300 rounded text-sm outline-none box-border bg-white"
            >
              {RESOLUTIONS.map(r => <option key={r} value={r}>{r === '512' ? '512px (0.5K)' : r}</option>)}
            </select>
          </div>
          <div className="flex-1">
            <label className="block text-sm text-gray-500 mb-1 font-medium">宽高比</label>
            <select value={imageAspectRatio} onChange={e => setImageAspectRatio(e.target.value)}
              className="w-full px-2.5 py-2 border border-gray-300 rounded text-sm outline-none box-border bg-white"
            >
              {ASPECT_RATIOS.map(r => <option key={r} value={r}>{r}</option>)}
            </select>
          </div>
        </div>
      )}

      <h3 className="text-sm font-semibold text-gray-500 mb-4 pt-4 pb-2 border-b border-gray-200">PSD / PPT 导出</h3>

      <div className="mb-5">
        <label className="block text-sm text-gray-500 mb-1 font-medium">导出服务 API Base URL</label>
        <input value={editableFileBaseUrl} onChange={e => setEditableFileBaseUrl(e.target.value)} placeholder="留空则复用图片 API 配置"
          className="w-full px-2.5 py-2 border border-gray-300 rounded text-sm outline-none box-border" />
      </div>

      <div className="mb-5">
        <label className="block text-sm text-gray-500 mb-1 font-medium">
          导出服务 API Key {hasEditableFileApiKey && <span className="text-xs text-gray-400">({editableFileApiKeyHint})</span>}
        </label>
        <input value={editableFileApiKey} onChange={e => setEditableFileApiKey(e.target.value)} type="password"
          placeholder={hasEditableFileApiKey ? '输入新 Key 以替换' : '留空则复用图片 Key'}
          className="w-full px-2.5 py-2 border border-gray-300 rounded text-sm outline-none box-border" />
      </div>

      <button onClick={save} disabled={saving}
        className={`w-full py-2.5 bg-blue-600 text-white rounded-lg text-sm cursor-pointer border-none ${
          saving ? 'opacity-60' : 'hover:bg-blue-700'
        }`}
      >{saving ? '保存中...' : '保存'}</button>

      {msg && <p className={`mt-3 text-sm text-center ${msg.includes('失败') ? 'text-red-500' : 'text-green-700'}`}>{msg}</p>}
    </div>
  );
}
