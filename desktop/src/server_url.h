#pragma once

#include <QString>
#include <QUrl>

inline QString cleanServerUrl(QString value) {
  value = value.trimmed();
  while (value.endsWith('/')) value.chop(1);
  return value;
}

inline bool validServerUrl(const QString &value) {
  const QUrl url(value, QUrl::StrictMode);
  return url.isValid() && (url.scheme() == "http" || url.scheme() == "https") &&
         !url.host().isEmpty() && !url.authority().contains('@') &&
         !url.hasQuery() && !url.hasFragment();
}

inline bool isSafeWebUrl(const QUrl &url) {
  return url.isValid() && (url.scheme() == "http" || url.scheme() == "https") &&
         !url.host().isEmpty() && !url.authority().contains('@');
}

inline bool isSameWebOrigin(const QUrl &a, const QUrl &b) {
  if (!isSafeWebUrl(a) || !isSafeWebUrl(b)) return false;
  const auto defaultPort = [](const QUrl &url) { return url.scheme() == "https" ? 443 : 80; };
  return a.scheme() == b.scheme() &&
         a.host().compare(b.host(), Qt::CaseInsensitive) == 0 &&
         a.port(defaultPort(a)) == b.port(defaultPort(b));
}
