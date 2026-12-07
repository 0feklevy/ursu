/* Runs before first paint: apply the saved theme (if any) to avoid a flash. */
(function () {
  try {
    var t = localStorage.getItem("hai.theme");
    if (t === "light" || t === "dark") document.documentElement.dataset.theme = t;
  } catch (e) {}
})();
