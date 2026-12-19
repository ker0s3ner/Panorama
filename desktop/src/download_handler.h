#pragma once

#include "download_name.h"

#include <QFileInfo>
#include <QObject>
#include <QWebEngineDownloadRequest>
#include <QWebEngineProfile>
#include <functional>
#include <utility>

// The caller owns the destination dialog and completion feedback.
inline void bindDownloads(QWebEngineProfile *profile, QObject *context,
                          std::function<QString(const QString &)> choose,
                          std::function<void(bool)> finished) {
  QObject::connect(profile, &QWebEngineProfile::downloadRequested, context,
                   [choose = std::move(choose), finished = std::move(finished), context]
                   (QWebEngineDownloadRequest *request) {
    const auto destination = choose(safeDownloadName(request->suggestedFileName()));
    if (destination.isEmpty()) {
      request->cancel();
      return;
    }
    const QFileInfo file(destination);
    request->setDownloadDirectory(file.absolutePath());
    request->setDownloadFileName(file.fileName());
    QObject::connect(request, &QWebEngineDownloadRequest::stateChanged, context,
                     [finished](QWebEngineDownloadRequest::DownloadState state) {
      if (state == QWebEngineDownloadRequest::DownloadCompleted) finished(true);
      else if (state == QWebEngineDownloadRequest::DownloadInterrupted) finished(false);
    });
    request->accept();
  });
}
