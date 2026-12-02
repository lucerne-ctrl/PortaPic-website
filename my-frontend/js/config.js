// Frontend API configuration — relative same-origin '/api' in production, local Express in dev
(function () {
  const host = window.location.hostname;
  const isLocal =
    !host ||
    host === 'localhost' ||
    host === '127.0.0.1' ||
    window.location.protocol === 'file:';

  const localHost = host === '127.0.0.1' ? '127.0.0.1' : 'localhost';
  const API_BASE_URL = isLocal
    ? `http://${localHost}:3000/api`
    : '/api';

  window.PORTAPIC_CONFIG = {
    API_BASE_URL,
  };
})();
