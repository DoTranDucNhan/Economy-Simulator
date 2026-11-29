interface SparklineProps {
  values: number[];
  width?: number;
  height?: number;
  className?: string;
}

/** Biểu đồ đường mini: xanh khi tăng, đỏ khi giảm so với điểm đầu. */
export function Sparkline({ values, width = 120, height = 36, className = '' }: SparklineProps) {
  if (values.length < 2) {
    return <div className={`grid place-items-center text-[10px] text-slate-500 ${className}`} style={{ width, height }}>Chưa đủ dữ liệu</div>;
  }
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const points = values.map((value, index) => {
    const x = (index / (values.length - 1)) * (width - 4) + 2;
    const y = height - 3 - ((value - min) / span) * (height - 6);
    return [x, y] as const;
  });
  const line = points.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
  const rising = values[values.length - 1] >= values[0];
  const color = rising ? '#34d399' : '#fb7185';
  const [lastX, lastY] = points[points.length - 1];
  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} className={className}>
      <polygon points={`2,${height} ${line} ${width - 2},${height}`} fill={color} opacity={0.12} />
      <polyline points={line} fill="none" stroke={color} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
      <circle cx={lastX} cy={lastY} r={2.8} fill={color} />
    </svg>
  );
}
