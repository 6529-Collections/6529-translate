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
  request.uri = prefix + uri;
  return request;
}
