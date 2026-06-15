export function renderMarkdown(text: string, opts?: {
  preClass?: string;
  codeClass?: string;
  headingBase?: string;
  liMargin?: string;
  pClass?: string;
}): string {
  if (!text) return '';
  const pc = opts?.preClass || 'bg-gray-100 p-2 rounded text-xs overflow-auto my-1';
  const cc = opts?.codeClass || 'bg-gray-100 px-1 rounded text-xs';
  const hBase = opts?.headingBase || 'font-semibold mt-2 mb-1';
  const li = opts?.liMargin || 'ml-4';
  const pp = opts?.pClass || 'my-1';
  let html = text
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/```(\w*)\n([\s\S]*?)```/g, `<pre class="${pc}"><code>$2</code></pre>`)
    .replace(/`([^`]+)`/g, `<code class="${cc}">$1</code>`)
    .replace(/\*\*\*(.+?)\*\*\*/g, '<strong><em>$1</em></strong>')
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/\*(.+?)\*/g, '<em>$1</em>')
    .replace(/^### (.+)$/gm, `<h4 class="text-base ${hBase}">$1</h4>`)
    .replace(/^## (.+)$/gm, `<h3 class="text-lg ${hBase}">$1</h3>`)
    .replace(/^# (.+)$/gm, `<h2 class="text-xl ${hBase}">$1</h2>`)
    .replace(/^- (.+)$/gm, `<li class="${li} list-disc">$1</li>`)
    .replace(/^\d+\. (.+)$/gm, `<li class="${li} list-decimal">$1</li>`)
    .replace(/\n{2,}/g, `</p><p class="${pp}">`)
    .replace(/\n/g, '<br/>');
  return `<p class="${pp}">` + html + '</p>';
}
