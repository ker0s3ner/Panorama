#pragma once

#include <QRegularExpression>
#include <QString>

inline QString safeDownloadName(QString name) {
  name.replace('\\', '/');
  name = name.section('/', -1).trimmed();
  name.remove(QRegularExpression(QStringLiteral("[\\x00-\\x1f\\x7f]")));
  if (name.isEmpty() || name == "." || name == "..") return QStringLiteral("download");
  return name;
}
