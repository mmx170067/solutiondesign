interface Stage {
  key: string;
  label: string;
  icon?: string;
}

interface Props {
  stages: Stage[];
  current: number;
  completed: Set<number>;
  onChange?: (index: number) => void;
}

export default function StageIndicator({ stages, current, completed, onChange }: Props) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
      {stages.map((s, i) => {
        const isCurrent = i === current;
        const isCompleted = completed.has(i);
        const isFuture = i > current && !isCompleted;

        return (
          <div key={s.key} style={{ display: 'flex', alignItems: 'center' }}>
            <div
              onClick={() => {
                if (onChange && (isCompleted || isCurrent)) onChange(i);
              }}
              title={isFuture ? `请先完成「${stages[current].label}」阶段` : s.label}
              style={{
                display: 'flex', alignItems: 'center', gap: 4,
                padding: '4px 10px', borderRadius: 12,
                cursor: isFuture ? 'not-allowed' : 'pointer',
                fontSize: 12, fontWeight: isCurrent ? 600 : 400,
                background: isCurrent ? '#e8f0fe' : isCompleted ? '#f0fdf4' : 'transparent',
                color: isCurrent ? '#1a73e8' : isCompleted ? '#34a853' : isFuture ? '#ddd' : '#999',
                border: isCurrent ? '1px solid #c4d8f7' : isCompleted ? '1px solid #bbf7d0' : '1px solid transparent',
                opacity: isFuture ? 0.5 : 1,
                transition: 'all 0.2s',
              }}
            >
              <span style={{ fontSize: 11 }}>
                {isCompleted ? '✓' : isCurrent ? '●' : '○'}
              </span>
              <span>{s.label}</span>
            </div>
            {i < stages.length - 1 && (
              <div style={{
                width: 12, height: 2,
                background: isCompleted ? '#34a853' : '#eee',
                borderRadius: 1, transition: 'background 0.3s',
              }} />
            )}
          </div>
        );
      })}
    </div>
  );
}
