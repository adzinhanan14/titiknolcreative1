export default function StickyStage({ children, height = '100svh', className = '' }) {
  return (
    <div className={`tn-sticky-stage ${className}`} style={{ minHeight: height }}>
      <div className="tn-sticky-inner">{children}</div>
    </div>
  );
}
