export default function Spinner({ size = 24 }: { size?: number }) {
  return (
    <div
      className="inline-block animate-spin rounded-full border-2 border-blue-600 border-t-transparent"
      style={{ width: size, height: size }}
      aria-label="Loading"
    />
  )
}
