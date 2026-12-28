// Runs before the page's own script, and asks for the large file that the address needs.
// It only saves time: lib/data.ts uses an answer it finds here, and reads the file itself if there is none.
;(function () {
  var years = /period=development/.test(location.hash) ? "development" : "final"
  var files = {
    overview: ["lab/board/" + years + ".json", years + "/equity.json"],
    trades: ["lab/blotter/" + years + ".json"],
    builder: ["lab/pack.json"],
    shock: ["lab/shock/" + years + ".json"],
    mix: ["lab/mix.json"],
    lineup: ["final/lineup.json"],
    decisions: ["final/lineup.json"],
    checks: ["peeking.json"],
    peek: ["peeking.json"],
    results: ["final/summary.json", "final/equity.json"],
    result: ["final/summary.json", "final/equity.json"],
  }
  // The same choice as src/dashboard/first-visit.ts: a new visitor gets the guide, which reads no file.
  function first() {
    try {
      return localStorage.getItem("trademaster-been-here")
        ? "overview"
        : "guide"
    } catch (error) {
      return "overview"
    }
  }
  var part = location.hash.replace(/^#\/?/, "").split(/[/?=&]/)[0] || first()
  var early = (window.earlyFiles = {})
  ;(files[part] || []).forEach(function (path) {
    early[path] = fetch("../data/" + path)
    early[path].catch(function () {
      delete early[path]
    })
  })
})()
