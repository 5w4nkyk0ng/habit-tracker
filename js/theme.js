// Runs before the first paint so the page never flashes in the wrong theme.
(function () {
  var media = matchMedia('(prefers-color-scheme: dark)');
  window.applyTheme = function (setting) {
    var dark = setting === 'dark' || (setting !== 'light' && media.matches);
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.content = dark ? '#141413' : '#f7f7f5';
  };
  var setting = 'auto';
  try {
    setting = JSON.parse(localStorage.getItem('habit-tracker')).settings.theme;
  } catch (e) {}
  window.applyTheme(setting);
})();
