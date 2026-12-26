function handler(event) {
  var request = event.request;
  var uri = request.uri;
  var prefix = '/releases/${ReleaseId}';
  if (uri.indexOf('/assets/') === 0 || uri === prefix + '/404.html') {
    return request;
  }
  if (uri.endsWith('/')) {
    uri += 'index.html';
  } else if (uri.substring(uri.lastIndexOf('/') + 1).indexOf('.') === -1) {
    uri += '.html';
  }
  var routes = '${TermRoutes}';
  if (routes !== 'none' && /^\/term\/g[0-9]{5}\.html$/.test(uri)) {
    var id = uri.slice(7, 12);
    var groups = routes.split(';');
    prefix = '/releases/' + groups[0];
    for (var i = 1; i < groups.length; i++) {
      if ((',' + groups[i].slice(41) + ',').indexOf(',' + id + ',') !== -1) {
        prefix = '/releases/' + groups[i].slice(0, 40);
        break;
      }
    }
  }
  request.uri = prefix + uri;
  return request;
}
