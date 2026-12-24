// Before the first paint: with WebGL 2 the page starts as the galaxy, else it stays an ordinary page.
(function () {
  var root = document.documentElement,
    view = root.getAttribute('data-start');
  if (!view || !window.WebGL2RenderingContext || /[?&]plain\b/.test(location.search)) return;
  root.setAttribute('data-view', view === 'home' && location.hash === '#fly' ? 'fly' : view);
})();
