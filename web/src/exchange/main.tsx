/** The exchange used to be a page of its own. An old link opens the same screen in the dashboard. */
window.location.replace(
  `../dashboard/#/exchange${window.location.hash.slice(1)}`
)
