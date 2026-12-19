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
