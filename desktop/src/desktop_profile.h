#pragma once

#include <QDir>
#include <QWebEngineProfile>

// A named profile retains web storage and cookies across application launches.
// Separate storage and cache locations follow the platform's standard paths.
inline QWebEngineProfile *createDesktopProfile(const QString &storageRoot,
                                               const QString &cacheRoot,
                                               QObject *parent = nullptr) {
  auto *profile = new QWebEngineProfile(QStringLiteral("Panorama"), parent);
  profile->setPersistentStoragePath(QDir(storageRoot).filePath(QStringLiteral("web-profile")));
  profile->setCachePath(QDir(cacheRoot).filePath(QStringLiteral("web-profile")));
  return profile;
}
