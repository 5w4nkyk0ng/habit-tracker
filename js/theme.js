// Runs before the first paint so the page never flashes in the wrong theme.
(function () {
  var media = matchMedia('(prefers-color-scheme: dark)');
  window.applyTheme = function (setting, adhd) {
    var dark = setting === 'dark' || (setting !== 'light' && media.matches);
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
    document.documentElement.dataset.mode = adhd ? 'adhd' : 'calm';
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.content = adhd ? (dark ? '#1a130d' : '#fbf3e7') : dark ? '#141413' : '#f7f7f5';
  };
  var settings = {};
  try {
    settings = JSON.parse(localStorage.getItem('habit-tracker')).settings || {};
  } catch (e) {}
  window.applyTheme(settings.theme, settings.adhd === true);
})();
