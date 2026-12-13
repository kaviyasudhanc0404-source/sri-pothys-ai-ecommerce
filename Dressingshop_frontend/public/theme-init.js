// Applies the saved theme before first paint so there is no light/dark flash.
(function () {
  try {
    var theme = localStorage.getItem("theme");
    document.documentElement.classList.toggle("dark", theme !== "light");
  } catch (error) {
    document.documentElement.classList.add("dark");
  }
})();
