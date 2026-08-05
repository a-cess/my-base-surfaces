import { useCallback, useRef, useState, useEffect, type ReactNode } from 'react';
import { Plus, Cross } from '@transferwise/icons';
import { useLiquidGlass } from '../hooks/useLiquidGlass';
import './LiquidGlassTransform.css';

interface LiquidGlassTransformProps {
  icon?: ReactNode;
  children?: ReactNode;
  collapsedSize?: number;
  expandedWidth?: number | string;
  expandedBorderRadius?: number;
  priority?: 'primary' | 'secondary';
  expanded?: boolean;
  onToggle?: () => void;
  noTransition?: boolean;
}

const DEFAULT_COLLAPSED = { width: 56, height: 56, borderRadius: 28 };
const DEFAULT_EXPANDED = { width: 280, height: 160, borderRadius: 24 };

export function LiquidGlassTransform({
  icon,
  children,
  collapsedSize,
  expandedWidth,
  expandedBorderRadius = 24,
  priority = 'secondary',
  expanded: controlledExpanded,
  onToggle,
  noTransition,
}: LiquidGlassTransformProps) {
  const [internalExpanded, setInternalExpanded] = useState(false);
  const [animating, setAnimating] = useState(false);
  const [pressPos, setPressPos] = useState({ x: 50, y: 50 });
  const [contentHeight, setContentHeight] = useState(0);
  const elementRef = useRef<HTMLDivElement | null>(null);
  const measureRef = useRef<HTMLDivElement | null>(null);

  const expanded = controlledExpanded !== undefined ? controlledExpanded : internalExpanded;

  const { ref: glassRef, isPressed, onPointerDown, onPointerMove, onPointerUp } = useLiquidGlass<HTMLDivElement>({
    axis: 'vertical',
    pressScale: expanded ? 0.008 : 0.11,
    pressSpring: expanded ? 0.06 : 0.25,
    pressDamp: expanded ? 0.82 : 0.55,
  });

  const handleToggle = useCallback(() => {
    if (animating) return;
    setAnimating(true);
    if (onToggle) {
      onToggle();
    } else {
      setInternalExpanded(prev => !prev);
    }
    setTimeout(() => setAnimating(false), 500);
  }, [animating, onToggle]);

  useEffect(() => {
    const el = measureRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => {
      setContentHeight(el.offsetHeight);
    });
    ro.observe(el);
    setContentHeight(el.offsetHeight);
    return () => ro.disconnect();
  }, []);

  const collapsed = {
    width: collapsedSize || DEFAULT_COLLAPSED.width,
    height: collapsedSize || DEFAULT_COLLAPSED.height,
    borderRadius: (collapsedSize || DEFAULT_COLLAPSED.width) / 2,
  };

  const currentWidth = expanded ? (expandedWidth || DEFAULT_EXPANDED.width) : collapsed.width;
  const currentHeight = expanded ? (contentHeight || collapsed.height) : collapsed.height;
  const currentRadius = expanded ? expandedBorderRadius : collapsed.borderRadius;

  const accentClass = !expanded && priority === 'primary' ? ' ios-glass-btn--accent' : '';

  return (
    <div className="lg-transform">
      <div
        ref={measureRef}
        className="lg-transform__measurer"
        style={{ width: expandedWidth || DEFAULT_EXPANDED.width }}
        aria-hidden
      >
        <div className="lg-transform__content" style={{ position: 'relative', opacity: 1, pointerEvents: 'none' }}>
          <div className="lg-transform__content-inner">
            {children}
          </div>
        </div>
      </div>

      <div
        ref={(el) => {
          elementRef.current = el;
          (glassRef as React.MutableRefObject<HTMLDivElement | null>).current = el;
        }}
        className={`lg-transform__body${expanded ? ' lg-transform__body--expanded' : ''}${accentClass}`}
        style={{
          width: currentWidth,
          height: currentHeight,
          borderRadius: currentRadius,
          ...(noTransition ? { transition: 'none', height: collapsed.height } : {}),
        }}
        onClick={!expanded ? handleToggle : undefined}
        onPointerDown={(e) => {
          const rect = elementRef.current?.getBoundingClientRect();
          if (rect) setPressPos({ x: ((e.clientX - rect.left) / rect.width) * 100, y: ((e.clientY - rect.top) / rect.height) * 100 });
          onPointerDown(e);
        }}
        onPointerMove={(e) => {
          const rect = elementRef.current?.getBoundingClientRect();
          if (rect) setPressPos({ x: ((e.clientX - rect.left) / rect.width) * 100, y: ((e.clientY - rect.top) / rect.height) * 100 });
          onPointerMove(e);
        }}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
      >
        <div className="lg-transform__surface">
          <div className="lg-transform__surface-burn" />
          <div className="lg-transform__surface-darken" />
        </div>
        <div className="lg-transform__border" />
        <div
          className="lg-transform__flash"
          style={{
            background: `radial-gradient(circle at ${pressPos.x}% ${pressPos.y}%, rgba(255,255,255,0.7) 0%, rgba(255,255,255,0) 80%)`,
            opacity: isPressed ? 1 : 0,
          }}
        />

        <div className={`lg-transform__icon${expanded ? ' lg-transform__icon--hidden' : ''}`}>
          {icon || <Plus size={24} />}
        </div>

        <div className={`lg-transform__content${expanded ? ' lg-transform__content--visible' : ''}`}>
          <div className="lg-transform__content-inner">
            {children || (
              <>
                <div className="lg-transform__content-header">
                  <button className="lg-transform__close" onClick={handleToggle}>
                    <Cross size={16} />
                  </button>
                </div>
                <p className="lg-transform__text">
                  This container morphed from the button. Any component can transform into a liquid glass surface.
                </p>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
