export function Star({
  active,
  onToggle,
  label,
  className = "",
}: {
  active: boolean
  onToggle: () => void
  label: string
  className?: string
}) {
  return (
    <button
      type="button"
      aria-label={active ? `Remove the star from ${label}` : `Star ${label}`}
      aria-pressed={active}
      onClick={(e) => {
        e.stopPropagation()
        e.preventDefault()
        onToggle()
      }}
      className={`flex h-10 w-10 flex-none items-center justify-center rounded-lg transition-colors duration-200 hover:bg-foreground/10 active:scale-90 lg:h-9 lg:w-9 ${active ? "text-foreground" : "text-muted-foreground hover:text-foreground"} ${className}`}
    >
      <svg
        aria-hidden="true"
        className="h-4.5 w-4.5"
        viewBox="0 0 24 24"
        fill={active ? "currentColor" : "none"}
        stroke="currentColor"
        strokeWidth="2"
        strokeLinejoin="round"
      >
        <path d="m12 3 2.9 5.9 6.5.9-4.7 4.6 1.1 6.5-5.8-3-5.8 3 1.1-6.5L2.6 9.8l6.5-.9z" />
      </svg>
    </button>
  )
}
