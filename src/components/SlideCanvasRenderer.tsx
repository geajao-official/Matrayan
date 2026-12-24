import React from 'react';
import {
  Slide,
  SlideElement,
  SlideImageElement,
  SlideLineElement,
  SlideShapeElement,
  SlideTableElement,
  SlideTextParagraph,
} from '../types';
import { isDarkHexColor } from '../services/pptxParser';

function ptToCqw(pt: number, slideWidthPt: number): string {
  const safeW = slideWidthPt > 0 ? slideWidthPt : 960;
  return `${((pt / safeW) * 100).toFixed(4)}cqw`;
}

function getGeomStyle(geom?: string): { borderRadius?: string; clipPath?: string } {
  switch (geom) {
    case 'roundRect':
    case 'snipRoundRect':
      return { borderRadius: '0.85cqw' };
    case 'round1Rect':
      return { borderRadius: '0 0.85cqw 0 0' };
    case 'round2SameRect':
      return { borderRadius: '0.85cqw 0.85cqw 0 0' };
    case 'ellipse':
      return { borderRadius: '9999px' };
    case 'triangle':
      return { clipPath: 'polygon(50% 0%, 100% 100%, 0% 100%)' };
    case 'rtTriangle':
      return { clipPath: 'polygon(0% 0%, 100% 100%, 0% 100%)' };
    case 'diamond':
      return { clipPath: 'polygon(50% 0%, 100% 50%, 50% 100%, 0% 50%)' };
    case 'parallelogram':
      return { clipPath: 'polygon(14% 0%, 100% 0%, 86% 100%, 0% 100%)' };
    case 'trapezoid':
      return { clipPath: 'polygon(14% 0%, 86% 0%, 100% 100%, 0% 100%)' };
    case 'pentagon':
    case 'homePlate':
      return { clipPath: 'polygon(0% 0%, 80% 0%, 100% 50%, 80% 100%, 0% 100%)' };
    case 'hexagon':
      return { clipPath: 'polygon(18% 0%, 82% 0%, 100% 50%, 82% 100%, 18% 100%, 0% 50%)' };
    case 'heptagon':
    case 'octagon':
      return { clipPath: 'polygon(29% 0%, 71% 0%, 100% 29%, 100% 71%, 71% 100%, 29% 100%, 0% 71%, 0% 29%)' };
    case 'decagon':
    case 'dodecagon':
      return { clipPath: 'polygon(35% 0%, 65% 0%, 88% 12%, 100% 35%, 100% 65%, 88% 88%, 65% 100%, 35% 100%, 12% 88%, 0% 65%, 0% 35%, 12% 12%)' };
    case 'star5':
      return { clipPath: 'polygon(50% 0%, 61% 35%, 98% 35%, 68% 57%, 79% 91%, 50% 70%, 21% 91%, 32% 57%, 2% 35%, 39% 35%)' };
    case 'chevron':
      return { clipPath: 'polygon(0% 0%, 82% 0%, 100% 50%, 82% 100%, 0% 100%, 18% 50%)' };
    case 'rightArrow':
      return { clipPath: 'polygon(0% 25%, 65% 25%, 65% 0%, 100% 50%, 65% 100%, 65% 75%, 0% 75%)' };
    case 'leftArrow':
      return { clipPath: 'polygon(35% 0%, 35% 25%, 100% 25%, 100% 75%, 35% 75%, 35% 100%, 0% 50%)' };
    case 'upArrow':
      return { clipPath: 'polygon(50% 0%, 100% 35%, 75% 35%, 75% 100%, 25% 100%, 25% 35%, 0% 35%)' };
    case 'downArrow':
      return { clipPath: 'polygon(25% 0%, 75% 0%, 75% 65%, 100% 65%, 50% 100%, 0% 65%, 25% 65%)' };
    default:
      return {};
  }
}

function buildTransform(el: { rotation?: number; flipH?: boolean; flipV?: boolean }): string | undefined {
  const parts: string[] = [];
  if (el.rotation) parts.push(`rotate(${el.rotation}deg)`);
  if (el.flipH) parts.push('scaleX(-1)');
  if (el.flipV) parts.push('scaleY(-1)');
  return parts.length > 0 ? parts.join(' ') : undefined;
}

const RichParagraphs: React.FC<{
  paragraphs: SlideTextParagraph[];
  slideWidthPt: number;
  defaultColor?: string;
}> = ({ paragraphs, slideWidthPt, defaultColor = '#171717' }) => (
  <>
    {paragraphs.map((p, pIdx) => {
      const hasContent = p.runs.some((r) => r.text.length > 0);
      const firstFontPt = p.runs.find((r) => r.fontSizePt)?.fontSizePt || 16;
      const paddingLeft = p.indentLevel ? ptToCqw(p.indentLevel * 18, slideWidthPt) : undefined;
      const marginTop = p.spaceBeforePt ? ptToCqw(p.spaceBeforePt, slideWidthPt) : undefined;
      const marginBottom = p.spaceAfterPt ? ptToCqw(p.spaceAfterPt, slideWidthPt) : undefined;

      return (
        <div
          key={pIdx}
          style={{
            textAlign: p.align || 'left',
            paddingLeft,
            marginTop,
            marginBottom,
            lineHeight: p.lineSpacing ? String(p.lineSpacing) : '1.22',
            minHeight: hasContent ? undefined : ptToCqw(firstFontPt * 0.9, slideWidthPt),
          }}
          className="break-words whitespace-pre-wrap"
        >
          {p.bullet && hasContent && (
            <span
              style={{
                fontSize: ptToCqw(firstFontPt * 0.92, slideWidthPt),
                color: p.runs[0]?.color || defaultColor,
                marginRight: ptToCqw(6, slideWidthPt),
              }}
            >
              {p.bullet}
            </span>
          )}
          {p.runs.map((run, rIdx) => {
            if (run.text === '\n') return <br key={rIdx} />;
            const sizePt = run.fontSizePt || 16;
            const fontStack = run.fontFamily
              ? `"${run.fontFamily}", "Hind Siliguri", "Noto Sans Bengali", "Segoe UI", sans-serif`
              : '"Hind Siliguri", "Noto Sans Bengali", "Segoe UI", Arial, sans-serif';
            return (
              <span
                key={rIdx}
                style={{
                  fontSize: ptToCqw(run.baseline ? sizePt * 0.72 : sizePt, slideWidthPt),
                  fontWeight: run.bold ? 700 : 400,
                  fontStyle: run.italic ? 'italic' : 'normal',
                  textDecoration: [
                    run.underline ? 'underline' : '',
                    run.strike ? 'line-through' : '',
                  ]
                    .filter(Boolean)
                    .join(' ') || undefined,
                  color: run.color || defaultColor,
                  backgroundColor: run.highlight || undefined,
                  fontFamily: fontStack,
                  verticalAlign: run.baseline
                    ? run.baseline > 0
                      ? 'super'
                      : 'sub'
                    : undefined,
                }}
              >
                {run.text}
              </span>
            );
          })}
        </div>
      );
    })}
  </>
);

const ShapeLayer: React.FC<{
  el: SlideShapeElement;
  slideWidthPt: number;
  slideIsDark: boolean;
}> = ({ el, slideWidthPt, slideIsDark }) => {
  const geomStyle = el.customPath ? {} : getGeomStyle(el.geom);
  const justify =
    el.vAlign === 'middle' ? 'center' : el.vAlign === 'bottom' ? 'flex-end' : 'flex-start';
  const [padT, padR, padB, padL] = el.paddingPx || [3.6, 7.2, 3.6, 7.2];
  const borderStyle =
    el.strokeDash === 'dash' ? 'dashed' : el.strokeDash === 'dot' ? 'dotted' : 'solid';

  const hasShapeFill = Boolean(el.fillColor || el.fillGradient || el.fillImageUrl);
  const fallbackTextColor = el.fillColor
    ? isDarkHexColor(el.fillColor)
      ? '#f8fafc'
      : '#171717'
    : !hasShapeFill && slideIsDark
    ? '#f8fafc'
    : '#171717';

  if (el.customPath) {
    const { d, viewW, viewH } = el.customPath;
    const strokeW = el.strokeColor && el.strokeWidthPt ? el.strokeWidthPt : 0;
    const patternId = `pat_${el.id}`;
    const dashArray =
      el.strokeDash === 'dash' ? '10 6' : el.strokeDash === 'dot' ? '2 5' : undefined;
    const svgFill = el.fillImageUrl
      ? `url(#${patternId})`
      : el.fillColor || 'none';

    return (
      <div
        style={{
          position: 'absolute',
          left: `${el.x}%`,
          top: `${el.y}%`,
          width: `${el.w}%`,
          height: `${el.h}%`,
          transform: buildTransform(el),
          transformOrigin: 'center center',
          filter: el.boxShadow ? 'drop-shadow(0 0 8px rgba(0,0,0,0.35))' : undefined,
          zIndex: el.zIndex,
          pointerEvents: 'none',
        }}
      >
        <svg
          viewBox={`0 0 ${viewW} ${viewH}`}
          preserveAspectRatio="none"
          style={{ width: '100%', height: '100%', overflow: 'visible', display: 'block' }}
        >
          {el.fillImageUrl && (
            <defs>
              <pattern id={patternId} patternContentUnits="objectBoundingBox" width="1" height="1">
                <image href={el.fillImageUrl} width="1" height="1" preserveAspectRatio="none" />
              </pattern>
            </defs>
          )}
          <path
            d={d}
            fill={el.fillGradient ? 'none' : svgFill}
            stroke={el.strokeColor || 'none'}
            strokeWidth={strokeW || undefined}
            strokeDasharray={dashArray}
            vectorEffect="non-scaling-stroke"
          />
        </svg>
        {el.fillGradient && (
          <div
            style={{
              position: 'absolute',
              inset: 0,
              backgroundImage: el.fillGradient,
              WebkitMaskImage: `url("data:image/svg+xml;utf8,${encodeURIComponent(
                `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 ${viewW} ${viewH}' preserveAspectRatio='none'><path d='${d}' fill='black'/></svg>`
              )}")`,
              maskImage: `url("data:image/svg+xml;utf8,${encodeURIComponent(
                `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 ${viewW} ${viewH}' preserveAspectRatio='none'><path d='${d}' fill='black'/></svg>`
              )}")`,
              WebkitMaskSize: '100% 100%',
              maskSize: '100% 100%',
            }}
          />
        )}
        {el.paragraphs && el.paragraphs.length > 0 && (
          <div
            style={{
              position: 'absolute',
              inset: 0,
              display: 'flex',
              flexDirection: 'column',
              justifyContent: justify,
              padding: `${ptToCqw(padT, slideWidthPt)} ${ptToCqw(padR, slideWidthPt)} ${ptToCqw(
                padB,
                slideWidthPt
              )} ${ptToCqw(padL, slideWidthPt)}`,
              boxSizing: 'border-box',
              overflow: 'hidden',
            }}
          >
            <RichParagraphs
              paragraphs={el.paragraphs}
              slideWidthPt={slideWidthPt}
              defaultColor={fallbackTextColor}
            />
          </div>
        )}
      </div>
    );
  }

  return (
    <div
      style={{
        position: 'absolute',
        left: `${el.x}%`,
        top: `${el.y}%`,
        width: `${el.w}%`,
        height: `${el.h}%`,
        transform: buildTransform(el),
        transformOrigin: 'center center',
        backgroundColor: el.fillGradient || el.fillImageUrl ? undefined : el.fillColor,
        backgroundImage: el.fillImageUrl
          ? `url("${el.fillImageUrl}")`
          : el.fillGradient,
        backgroundSize: el.fillImageUrl ? 'cover' : undefined,
        backgroundPosition: el.fillImageUrl ? 'center' : undefined,
        opacity: el.fillOpacity !== undefined && !el.paragraphs?.length ? el.fillOpacity : undefined,
        border:
          el.strokeColor && el.strokeWidthPt
            ? `${ptToCqw(el.strokeWidthPt, slideWidthPt)} ${borderStyle} ${el.strokeColor}`
            : undefined,
        boxShadow: el.boxShadow,
        boxSizing: 'border-box',
        zIndex: el.zIndex,
        ...geomStyle,
      }}
    >
      {el.paragraphs && el.paragraphs.length > 0 && (
        <div
          style={{
            width: '100%',
            height: '100%',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: justify,
            padding: `${ptToCqw(padT, slideWidthPt)} ${ptToCqw(padR, slideWidthPt)} ${ptToCqw(
              padB,
              slideWidthPt
            )} ${ptToCqw(padL, slideWidthPt)}`,
            boxSizing: 'border-box',
            overflow: 'hidden',
          }}
        >
          <RichParagraphs
            paragraphs={el.paragraphs}
            slideWidthPt={slideWidthPt}
            defaultColor={fallbackTextColor}
          />
        </div>
      )}
    </div>
  );
};

const ImageLayer: React.FC<{ el: SlideImageElement; slideWidthPt: number }> = ({
  el,
  slideWidthPt,
}) => {
  const geomStyle = getGeomStyle(el.geom);
  const crop = el.crop;
  const imgStyle: React.CSSProperties = crop
    ? {
        position: 'absolute',
        left: `${(-crop.l / Math.max(0.01, 1 - crop.l - crop.r)) * 100}%`,
        top: `${(-crop.t / Math.max(0.01, 1 - crop.t - crop.b)) * 100}%`,
        width: `${(1 / Math.max(0.01, 1 - crop.l - crop.r)) * 100}%`,
        height: `${(1 / Math.max(0.01, 1 - crop.t - crop.b)) * 100}%`,
        maxWidth: 'none',
        maxHeight: 'none',
      }
    : {
        width: '100%',
        height: '100%',
        objectFit: 'fill',
      };

  return (
    <div
      style={{
        position: 'absolute',
        left: `${el.x}%`,
        top: `${el.y}%`,
        width: `${el.w}%`,
        height: `${el.h}%`,
        transform: buildTransform(el),
        transformOrigin: 'center center',
        opacity: el.opacity,
        border:
          el.strokeColor && el.strokeWidthPt
            ? `${ptToCqw(el.strokeWidthPt, slideWidthPt)} solid ${el.strokeColor}`
            : undefined,
        overflow: 'hidden',
        boxSizing: 'border-box',
        zIndex: el.zIndex,
        ...geomStyle,
      }}
    >
      <img src={el.src} alt="" draggable={false} style={imgStyle} />
    </div>
  );
};

const TableLayer: React.FC<{
  el: SlideTableElement;
  slideWidthPt: number;
  slideIsDark: boolean;
}> = ({ el, slideWidthPt, slideIsDark }) => (
  <div
    style={{
      position: 'absolute',
      left: `${el.x}%`,
      top: `${el.y}%`,
      width: `${el.w}%`,
      height: `${el.h}%`,
      overflow: 'hidden',
      zIndex: el.zIndex,
    }}
  >
    <table className="w-full h-full border-collapse table-fixed">
      <colgroup>
        {el.colWidths.map((cw, i) => (
          <col key={i} style={{ width: `${cw}%` }} />
        ))}
      </colgroup>
      <tbody>
        {el.rows.map((row, rIdx) => (
          <tr key={rIdx} style={{ height: `${row.heightPct}%` }}>
            {row.cells.map((cell, cIdx) => {
              const cellDefaultColor =
                cell.textColor ||
                (cell.fillColor
                  ? isDarkHexColor(cell.fillColor)
                    ? '#f8fafc'
                    : '#171717'
                  : slideIsDark
                  ? '#f8fafc'
                  : '#171717');
              return (
                <td
                  key={cIdx}
                  colSpan={cell.colSpan}
                  rowSpan={cell.rowSpan}
                  style={{
                    backgroundColor:
                      cell.fillColor ||
                      (rIdx === 0
                        ? slideIsDark
                          ? 'rgba(255,255,255,0.14)'
                          : 'rgba(15,23,42,0.07)'
                        : 'transparent'),
                    border: `1px solid ${
                      cell.borderColor ||
                      (slideIsDark ? 'rgba(255,255,255,0.28)' : 'rgba(100,116,139,0.35)')
                    }`,
                    verticalAlign: cell.vAlign || 'middle',
                    padding: `${ptToCqw(3, slideWidthPt)} ${ptToCqw(5, slideWidthPt)}`,
                    fontWeight: cell.bold ? 600 : undefined,
                  }}
                >
                  <RichParagraphs
                    paragraphs={cell.paragraphs}
                    slideWidthPt={slideWidthPt}
                    defaultColor={cellDefaultColor}
                  />
                </td>
              );
            })}
          </tr>
        ))}
      </tbody>
    </table>
  </div>
);

const LineLayer: React.FC<{ el: SlideLineElement; slideWidthPt: number }> = ({
  el,
  slideWidthPt,
}) => {
  const safeW = Math.max(0.2, el.w);
  const safeH = Math.max(0.2, el.h);
  const strokeW = Math.max(1, (el.strokeWidthPt || 1.5) * (1000 / Math.max(300, slideWidthPt)));
  const dashArray =
    el.strokeDash === 'dash' ? '10 6' : el.strokeDash === 'dot' ? '2 5' : undefined;
  const x1 = el.flipH ? 100 : 0;
  const x2 = el.flipH ? 0 : 100;
  const y1 = el.flipV ? 100 : 0;
  const y2 = el.flipV ? 0 : 100;
  const color = el.strokeColor || '#475569';
  const markerId = `arr_${el.id}`;

  return (
    <svg
      viewBox="0 0 100 100"
      preserveAspectRatio="none"
      style={{
        position: 'absolute',
        left: `${el.x}%`,
        top: `${el.y}%`,
        width: `${safeW}%`,
        height: `${safeH}%`,
        overflow: 'visible',
        transform: el.rotation ? `rotate(${el.rotation}deg)` : undefined,
        transformOrigin: 'center center',
        zIndex: el.zIndex,
        pointerEvents: 'none',
      }}
    >
      {(el.headArrow || el.tailArrow) && (
        <defs>
          <marker
            id={markerId}
            viewBox="0 0 10 10"
            refX="8"
            refY="5"
            markerWidth="5"
            markerHeight="5"
            orient="auto-start-reverse"
          >
            <path d="M 0 0 L 10 5 L 0 10 z" fill={color} />
          </marker>
        </defs>
      )}
      <line
        x1={x1}
        y1={y1}
        x2={x2}
        y2={y2}
        stroke={color}
        strokeWidth={strokeW}
        strokeDasharray={dashArray}
        vectorEffect="non-scaling-stroke"
        markerStart={el.headArrow ? `url(#${markerId})` : undefined}
        markerEnd={el.tailArrow ? `url(#${markerId})` : undefined}
      />
    </svg>
  );
};

const RenderElement: React.FC<{
  el: SlideElement;
  slideWidthPt: number;
  slideIsDark: boolean;
}> = ({ el, slideWidthPt, slideIsDark }) => {
  switch (el.kind) {
    case 'shape':
      return <ShapeLayer el={el} slideWidthPt={slideWidthPt} slideIsDark={slideIsDark} />;
    case 'image':
      return <ImageLayer el={el} slideWidthPt={slideWidthPt} />;
    case 'table':
      return <TableLayer el={el} slideWidthPt={slideWidthPt} slideIsDark={slideIsDark} />;
    case 'line':
      return <LineLayer el={el} slideWidthPt={slideWidthPt} />;
    default:
      return null;
  }
};

export const SlideCanvasRenderer: React.FC<{
  slide: Slide;
  aspectRatio: number;
}> = ({ slide, aspectRatio }) => {
  const slideWidthPt = slide.slideWidthPt || (aspectRatio > 1.5 ? 960 : 720);
  const elements = [...(slide.elements || [])].sort((a, b) => a.zIndex - b.zIndex);
  const slideIsDark = isDarkHexColor(slide.backgroundColor);

  return (
    <div
      data-slide-canvas="true"
      style={{
        position: 'relative',
        width: '100%',
        height: '100%',
        containerType: 'inline-size',
        isolation: 'isolate',
        zIndex: 0,
        color: slideIsDark ? '#f8fafc' : '#171717',
        backgroundColor: slide.backgroundColor || '#ffffff',
        backgroundImage: slide.backgroundImage
          ? `url("${slide.backgroundImage}")`
          : slide.backgroundGradient,
        backgroundSize: 'cover',
        backgroundPosition: 'center',
        overflow: 'hidden',
      }}
    >
      {elements.map((el) => (
        <RenderElement
          key={el.id}
          el={el}
          slideWidthPt={slideWidthPt}
          slideIsDark={slideIsDark}
        />
      ))}
    </div>
  );
};
