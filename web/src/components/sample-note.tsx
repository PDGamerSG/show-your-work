/** Shown on every page while the numbers are made up. */
export function SampleNote() {
  return (
    <aside
      aria-label="Sample data"
      className="fixed inset-x-0 bottom-0 z-30 bg-foreground px-4 py-1.5 text-center text-base leading-6 text-background"
    >
      <strong>Sample data.</strong> These numbers are made up to build the page.
      They are not results.
    </aside>
  )
}
