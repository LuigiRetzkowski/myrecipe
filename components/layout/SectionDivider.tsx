import { Leaf } from 'lucide-react'

// Small visual breath between major content sections. Renders two faded lines
// with a herb leaf in the middle, optional uppercase label between leaf and
// the right line — leans into the "recipe card from a tin" identity.
export default function SectionDivider({ label }: { label?: string }) {
  return (
    <div className="divider-leaf print:hidden" role="presentation">
      <Leaf size={14} strokeWidth={1.7} />
      {label && <span className="divider-leaf__label">{label}</span>}
    </div>
  )
}
