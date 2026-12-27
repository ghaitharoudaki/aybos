import { barcodeBars, isBarcode } from '@/domain/barcode'

/** Draws a real, scannable EAN-13 or UPC-A symbol. */
export function Barcode({ code, className = '' }: { code: string; className?: string }) {
  if (!isBarcode(code)) return null
  const modules = [...barcodeBars(code)]
  return (
    <svg
      viewBox={`0 0 ${modules.length} 30`}
      preserveAspectRatio="none"
      shapeRendering="crispEdges"
      role="img"
      aria-label={`Barcode ${code}`}
      className={className}
    >
      {modules.map(
        (module, x) =>
          module === '1' && <rect key={x} x={x} width="1" height="30" fill="currentColor" />,
      )}
    </svg>
  )
}
