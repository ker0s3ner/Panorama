#pragma once

#include "server_url.h"

#include <QDesktopServices>
#include <QMessageBox>
#include <QWidget>
#include <QWebEngineNewWindowRequest>
#include <QWebEnginePage>
#include <QWebEngineProfile>
#include <QWebEngineSettings>
#if QT_VERSION >= QT_VERSION_CHECK(6, 8, 0)
#include <QWebEnginePermission>
#endif
#include <functional>
#include <utility>

// Keep the workspace in its configured origin. User-selected external links
// are handed to the system browser.
class PanoramaPage : public QWebEnginePage {
 public:
  using OpenUrl = std::function<void(const QUrl &)>;
  explicit PanoramaPage(QWebEngineProfile *profile, QObject *parent = nullptr,
                        OpenUrl openUrl = [](const QUrl &url) { QDesktopServices::openUrl(url); })
      : QWebEnginePage(profile, parent), openUrl_(std::move(openUrl)) {
    // Allow sanitized clipboard writes initiated by a user gesture. Clipboard
    // reads and unsanitized writes remain disabled.
    settings()->setAttribute(QWebEngineSettings::JavascriptCanAccessClipboard, true);
    settings()->setAttribute(QWebEngineSettings::JavascriptCanPaste, false);
    connect(this, &QWebEnginePage::newWindowRequested, this, [this](QWebEngineNewWindowRequest &request) {
      const auto url = request.requestedUrl();
      if (isSafeWebUrl(url)) openUrl_(url);
    });
#if QT_VERSION >= QT_VERSION_CHECK(6, 8, 0)
    connect(this, &QWebEnginePage::permissionRequested, this, [this](QWebEnginePermission permission) {
      if (permission.permissionType() == QWebEnginePermission::PermissionType::MediaAudioCapture &&
          askForMicrophone(permission.origin())) {
        permission.grant();
      } else {
        permission.deny();
      }
    });
#else
    connect(this, &QWebEnginePage::featurePermissionRequested, this,
            [this](const QUrl &origin, QWebEnginePage::Feature feature) {
      const bool allowed = feature == QWebEnginePage::MediaAudioCapture && askForMicrophone(origin);
      setFeaturePermission(origin, feature, allowed ? PermissionGrantedByUser : PermissionDeniedByUser);
    });
#endif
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
  bool askForMicrophone(const QUrl &origin) {
    if (!isSameWebOrigin(origin, server_)) return false;
    const auto answer = QMessageBox::question(
        qobject_cast<QWidget *>(parent()), tr("Microphone access"),
        tr("Allow the connected Panorama server to use your microphone?"),
        QMessageBox::Yes | QMessageBox::No, QMessageBox::No);
    return answer == QMessageBox::Yes && isSameWebOrigin(origin, server_);
  }

  OpenUrl openUrl_;
  QUrl server_;
  bool rejectedNavigation_ = false;
};
