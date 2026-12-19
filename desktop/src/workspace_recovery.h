#pragma once

#include "panorama_page.h"

#include <QLabel>
#include <QStackedWidget>
#include <QWebEngineView>
#include <memory>

// Keep a crashed renderer from leaving an empty workspace on screen. A new
// navigation clears the crash state and lets the normal load result decide
// which page to display.
inline void bindWorkspaceRecovery(QWebEngineView *web, PanoramaPage *page,
                                  QStackedWidget *pages, QWidget *offline,
                                  QLabel *heading, QLabel *hint) {
  auto crashed = std::make_shared<bool>(false);
  QObject::connect(web, &QWebEngineView::loadStarted, web, [=]() {
    *crashed = false;
    heading->setText(QObject::tr("Panorama server is unavailable"));
    hint->setText(QObject::tr("Start the server or check Server settings, then retry."));
  });
  QObject::connect(page, &QWebEnginePage::renderProcessTerminated, web, [=]() {
    *crashed = true;
    heading->setText(QObject::tr("Workspace process stopped"));
    hint->setText(QObject::tr("Retry to reopen the workspace. Server settings remains available."));
    pages->setCurrentWidget(offline);
  });
  QObject::connect(web, &QWebEngineView::loadFinished, web, [=](bool ok) {
    const bool rejected = page->takeRejectedNavigation();
    if (*crashed || rejected) return;
    pages->setCurrentWidget(ok ? static_cast<QWidget *>(web) : offline);
  });
}
