// Applies the saved theme before first paint, so there's no flash of the wrong colors.
// A separate file (not inline) so the Content-Security-Policy can forbid inline scripts.
(function () {
  try {
    var t = localStorage.getItem("repofinder.theme") || "system";
    var light = t === "light" || (t === "system" && matchMedia("(prefers-color-scheme: light)").matches);
    var r = document.documentElement;
    r.classList.add(light ? "light" : "dark");
    r.style.colorScheme = light ? "light" : "dark";
  } catch {
    document.documentElement.classList.add("dark");
  }
})();
