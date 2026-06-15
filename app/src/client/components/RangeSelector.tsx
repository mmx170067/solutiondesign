import { useState, useMemo } from 'react';

interface TreeNode {
  id: string;
  title: string;
  type?: string;
  children?: TreeNode[];
}

interface Props {
  nodes: TreeNode[];
  selectedIds: string[];
  onChange: (ids: string[]) => void;
  label?: string;
}

function getAllIds(nodes: TreeNode[]): string[] {
  const ids: string[] = [];
  for (const n of nodes) {
    ids.push(n.id);
    if (n.children) ids.push(...getAllIds(n.children));
  }
  return ids;
}

function getDescendantIds(node: TreeNode): string[] {
  const ids: string[] = [];
  if (node.children) {
    for (const c of node.children) {
      ids.push(c.id);
      ids.push(...getDescendantIds(c));
    }
  }
  return ids;
}

function hasCheckedDescendant(node: TreeNode, selectedIds: Set<string>): boolean {
  if (!node.children) return false;
  return node.children.some(c => selectedIds.has(c.id) || hasCheckedDescendant(c, selectedIds));
}

export default function RangeSelector({ nodes, selectedIds, onChange, label }: Props) {
  const [search, setSearch] = useState('');
  const [expanded, setExpanded] = useState<Set<string>>(new Set(nodes.map(n => n.id)));

  const allIds = useMemo(() => getAllIds(nodes), [nodes]);
  const selectedSet = useMemo(() => new Set(selectedIds), [selectedIds]);
  const allSelected = allIds.length > 0 && allIds.every(id => selectedSet.has(id));

  const handleToggle = (id: string) => {
    const set = new Set(selectedSet);
    if (set.has(id)) {
      set.delete(id);
      // also deselect all descendants
      const node = findNode(nodes, id);
      if (node) {
        for (const did of getDescendantIds(node)) set.delete(did);
      }
    } else {
      set.add(id);
      // also select all descendants
      const node = findNode(nodes, id);
      if (node) {
        for (const did of getDescendantIds(node)) set.add(did);
      }
    }
    onChange(Array.from(set));
  };

  const toggleAll = () => {
    onChange(allSelected ? [] : [...allIds]);
  };

  const filtered = useMemo(() => {
    if (!search.trim()) return nodes;
    const q = search.toLowerCase();
    const filter = (list: TreeNode[]): TreeNode[] =>
      list.flatMap(n => {
        const match = n.title.toLowerCase().includes(q) || (n.type || '').includes(q);
        const children = n.children ? filter(n.children) : [];
        if (match || children.length > 0) return [{ ...n, children: children.length > 0 ? children : n.children }];
        return [];
      });
    return filter(nodes);
  }, [nodes, search]);

  if (nodes.length === 0) return null;

  return (
    <div className="border border-gray-200 rounded-lg bg-white overflow-hidden">
      {label && (
        <div className="px-3 py-1.5 text-xs font-medium text-gray-500 border-b border-gray-100 bg-gray-50">
          {label} ({selectedIds.length}/{allIds.length})
        </div>
      )}
      <div className="px-3 py-1.5 border-b border-gray-100 flex items-center gap-2">
        <label className="flex items-center gap-1.5 text-xs text-gray-600 cursor-pointer">
          <input type="checkbox" checked={allSelected} onChange={toggleAll}
            className="accent-blue-600" />
          全选
        </label>
        <input value={search} onChange={e => setSearch(e.target.value)}
          placeholder="搜索节点..." autoFocus
          className="flex-1 px-2 py-1 text-xs border border-gray-200 rounded outline-none"
        />
      </div>
      <div className="max-h-48 overflow-y-auto p-1">
        {filtered.map(n => (
          <TreeNodeItem key={n.id} node={n} depth={0} selectedSet={selectedSet}
            expanded={expanded} onToggleExpand={id => setExpanded(p => { const s = new Set(p); s.has(id) ? s.delete(id) : s.add(id); return s; })}
            onToggle={handleToggle} search={search} />
        ))}
        {filtered.length === 0 && <p className="text-xs text-gray-400 text-center py-3">无匹配节点</p>}
      </div>
    </div>
  );
}

function findNode(nodes: TreeNode[], id: string): TreeNode | null {
  for (const n of nodes) {
    if (n.id === id) return n;
    if (n.children) {
      const found = findNode(n.children, id);
      if (found) return found;
    }
  }
  return null;
}

function TreeNodeItem({ node, depth, selectedSet, expanded, onToggleExpand, onToggle, search }: {
  node: TreeNode; depth: number; selectedSet: Set<string>; expanded: Set<string>;
  onToggleExpand: (id: string) => void; onToggle: (id: string) => void; search: string;
}) {
  const hasChildren = node.children && node.children.length > 0;
  const checked = selectedSet.has(node.id);
  const indeterminate = hasChildren && !checked && hasCheckedDescendant(node, selectedSet);

  // Highlight search match
  const highlight = search.trim()
    ? node.title.toLowerCase().includes(search.toLowerCase()) || (node.type || '').includes(search.toLowerCase())
    : false;

  return (
    <div>
      <div
        className={`flex items-center gap-1 px-2 py-1 rounded cursor-pointer text-xs hover:bg-gray-50 group ${highlight ? 'bg-yellow-50' : ''}`}
        style={{ paddingLeft: 8 + depth * 16 }}
      >
        <input type="checkbox" checked={checked}
          ref={el => { if (el) el.indeterminate = indeterminate; }}
          onChange={() => onToggle(node.id)}
          className="accent-blue-600 shrink-0" />
        {hasChildren && (
          <span onClick={() => onToggleExpand(node.id)}
            className="text-gray-300 cursor-pointer text-2xs w-3 shrink-0 hover:text-gray-500"
          >{expanded.has(node.id) ? '▼' : '▶'}</span>
        )}
        {!hasChildren && <span className="text-gray-200 text-2xs w-3 shrink-0">·</span>}
        <span className="text-gray-700 truncate flex-1">{node.title || node.id}</span>
        {node.type && <span className="text-2xs text-gray-300 shrink-0">{node.type}</span>}
      </div>
      {hasChildren && expanded.has(node.id) && (
        <div>
          {node.children!.map(c => (
            <TreeNodeItem key={c.id} node={c} depth={depth + 1} selectedSet={selectedSet}
              expanded={expanded} onToggleExpand={onToggleExpand} onToggle={onToggle} search={search} />
          ))}
        </div>
      )}
    </div>
  );
}
