// Runs before the page's own script, and asks for the large file that the address needs.
// It only saves time: lib/data.ts uses an answer it finds here, and reads the file itself if there is none.
;(function () {
  var files = {
    overview: ["lab/board.json", "final/equity.json"],
    trades: ["lab/blotter.json"],
    builder: ["lab/pack.json"],
    shock: ["lab/shock.json"],
    mix: ["lab/mix.json"],
    lineup: ["final/lineup.json"],
    decisions: ["final/lineup.json"],
    checks: ["peeking.json"],
    peek: ["peeking.json"],
    results: ["final/summary.json", "final/equity.json"],
    result: ["final/summary.json", "final/equity.json"],
  }
  var part = location.hash.replace(/^#\/?/, "").split(/[/?=&]/)[0] || "overview"
  var early = (window.earlyFiles = {})
  ;(files[part] || []).forEach(function (path) {
    early[path] = fetch("../data/" + path)
    early[path].catch(function () {
      delete early[path]
    })
  })
})()
