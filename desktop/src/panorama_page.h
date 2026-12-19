#pragma once

#include "server_url.h"

#include <QDesktopServices>
#include <QWebEngineNewWindowRequest>
#include <QWebEnginePage>
#include <functional>
#include <utility>

// Keep the workspace in its configured origin. User-selected external links
// are handed to the system browser.
class PanoramaPage : public QWebEnginePage {
 public:
  using OpenUrl = std::function<void(const QUrl &)>;
  explicit PanoramaPage(QObject *parent = nullptr,
                        OpenUrl openUrl = [](const QUrl &url) { QDesktopServices::openUrl(url); })
      : QWebEnginePage(parent), openUrl_(std::move(openUrl)) {
    connect(this, &QWebEnginePage::newWindowRequested, this, [this](QWebEngineNewWindowRequest &request) {
      const auto url = request.requestedUrl();
      if (isSafeWebUrl(url)) openUrl_(url);
    });
  }

  void setServer(const QUrl &url) { server_ = url; }

  bool takeRejectedNavigation() {
    const bool rejected = rejectedNavigation_;
    rejectedNavigation_ = false;
    return rejected;
  }

 protected:
  bool acceptNavigationRequest(const QUrl &url, NavigationType type, bool mainFrame) override {
    if (!mainFrame) return true;
    if (isSameWebOrigin(url, server_)) {
      rejectedNavigation_ = false;
      return true;
    }
    rejectedNavigation_ = true;
    if (type == NavigationTypeLinkClicked && isSafeWebUrl(url)) openUrl_(url);
    return false;
  }

 private:
  OpenUrl openUrl_;
  QUrl server_;
  bool rejectedNavigation_ = false;
};
