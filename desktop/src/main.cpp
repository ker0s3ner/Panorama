#include "server_url.h"
#include "download_handler.h"
#include "panorama_page.h"
#include "desktop_profile.h"
#include "zoom_level.h"

#include <QApplication>
#include <QDialog>
#include <QDir>
#include <QFileDialog>
#include <QFormLayout>
#include <QHBoxLayout>
#include <QIcon>
#include <QLabel>
#include <QLineEdit>
#include <QMainWindow>
#include <QAction>
#include <QKeySequence>
#include <QMenu>
#include <QMenuBar>
#include <QToolButton>
#include <QMessageBox>
#include <QPushButton>
#include <QSettings>
#include <QUrl>
#include <QVBoxLayout>
#include <QWebEnginePage>
#include <QWebEngineNewWindowRequest>
#include <QWebEngineView>
#include <QDesktopServices>
#include <QStackedWidget>
#include <QStandardPaths>
#include <QStatusBar>
#include <QTimer>
#include <QVariant>

namespace {
const QString defaultServer = QStringLiteral("http://127.0.0.1:4173");

// Exercise the installed WebEngine helper and resources without opening a
// server or changing the user's settings and persistent browser profile.
int checkInstallation(QApplication &app) {
  QWebEngineProfile profile;
  QWebEnginePage page(&profile);
  QObject::connect(&page, &QWebEnginePage::loadFinished, &app, [&app, &page](bool ok) {
    if (!ok) {
      app.exit(1);
      return;
    }
    page.runJavaScript(QStringLiteral("window.panoramaInstallCheck === 42"), [&app](const QVariant &result) {
      app.exit(result.toBool() ? 0 : 1);
    });
  });
  QTimer::singleShot(15000, &app, [&app]() { app.exit(1); });
  page.setHtml(QStringLiteral("<script>window.panoramaInstallCheck = 42</script>"));
  return app.exec();
}

class FirstSetup final : public QDialog {
 public:
  explicit FirstSetup(QSettings &settings, QWidget *parent = nullptr) : QDialog(parent), settings_(settings) {
    setWindowTitle(QStringLiteral("Welcome to Panorama"));
    setMinimumWidth(520);
    auto *layout = new QVBoxLayout(this);
    auto *brand = new QLabel(QStringLiteral("PANORAMA"));
    brand->setObjectName("brand");
    layout->addWidget(brand);
    auto *heading = new QLabel(QStringLiteral("Set up your workspace"));
    heading->setObjectName("heading");
    layout->addWidget(heading);
    auto *description = new QLabel(QStringLiteral("Connect this desktop app to your Panorama server. Your map, data layers and provider settings will open in a private desktop window."));
    description->setWordWrap(true);
    description->setObjectName("muted");
    layout->addWidget(description);
    auto *form = new QFormLayout;
    server_ = new QLineEdit(settings_.value("server/url", defaultServer).toString());
    server_->setPlaceholderText(defaultServer);
    form->addRow(QStringLiteral("Panorama server"), server_);
    layout->addLayout(form);
    auto *hint = new QLabel(QStringLiteral("Use a server address without credentials, query parameters or fragments. Local default: http://127.0.0.1:4173"));
    hint->setWordWrap(true);
    hint->setObjectName("muted");
    layout->addWidget(hint);
    auto *buttons = new QHBoxLayout;
    buttons->addStretch();
    auto *continueButton = new QPushButton(QStringLiteral("Open Panorama"));
    continueButton->setObjectName("primary");
    buttons->addWidget(continueButton);
    layout->addLayout(buttons);
    connect(continueButton, &QPushButton::clicked, this, [this]() {
      const auto url = cleanServerUrl(server_->text());
      if (!validServerUrl(url)) {
        QMessageBox::warning(this, QStringLiteral("Check server address"), QStringLiteral("Enter an HTTP or HTTPS server address without credentials, query parameters or fragments."));
        return;
      }
      if (isInsecureRemoteServer(QUrl(url))) {
        const auto answer = QMessageBox::warning(
            this, QStringLiteral("Unencrypted server connection"),
            QStringLiteral("This server uses HTTP outside the local machine. Traffic may be visible to others. Use HTTPS when possible. Continue anyway?"),
            QMessageBox::Cancel | QMessageBox::Yes, QMessageBox::Cancel);
        if (answer != QMessageBox::Yes) return;
      }
      settings_.setValue("server/url", url);
      settings_.setValue("setup/complete", true);
      accept();
    });
  }
  QString serverUrl() const { return cleanServerUrl(server_->text()); }

 private:
  QSettings &settings_;
  QLineEdit *server_{};
};

} // namespace

int main(int argc, char *argv[]) {
  QApplication app(argc, argv);
  if (app.arguments().contains(QStringLiteral("--check-installation")))
    return checkInstallation(app);
  app.setWindowIcon(QIcon(QStringLiteral(":/branding/panorama.png")));
  QCoreApplication::setOrganizationName(QStringLiteral("Panorama"));
  QCoreApplication::setApplicationName(QStringLiteral("Panorama"));
  QCoreApplication::setApplicationVersion(QStringLiteral(PANORAMA_VERSION));
  app.setStyleSheet(R"(
    QWidget { background: #171a1d; color: #e6e9ec; font-family: "Inter", "Segoe UI", sans-serif; font-size: 13px; }
    QDialog { background: #171a1d; }
    QLabel#brand { color: #69a8ff; font-size: 12px; font-weight: 700; letter-spacing: 4px; }
    QLabel#heading { font-size: 25px; font-weight: 600; padding-top: 8px; }
    QLabel#muted { color: #9ba5af; }
    QLineEdit { background: #20252a; border: 1px solid #39424b; padding: 10px; selection-background-color: #3678c9; }
    QPushButton { background: #252b31; border: 1px solid #3b454f; padding: 9px 16px; }
    QPushButton:hover { border-color: #69a8ff; }
    QPushButton#primary { background: #2869b2; border-color: #4388d2; font-weight: 600; }
    QMainWindow { background: #111416; }
    QWidget#toolbar { background: #1b2024; border-bottom: 1px solid #343b42; }
  )");

  QSettings settings;
  QString serverUrl = settings.value("server/url", defaultServer).toString();
  if (!validServerUrl(serverUrl)) {
    settings.remove("server/url");
    settings.remove("setup/complete");
    serverUrl = defaultServer;
  }
  if (!settings.value("setup/complete", false).toBool()) {
    FirstSetup setup(settings);
    if (setup.exec() != QDialog::Accepted) return 0;
    serverUrl = setup.serverUrl();
  }

  auto *profile = createDesktopProfile(
      QStandardPaths::writableLocation(QStandardPaths::AppDataLocation),
      QStandardPaths::writableLocation(QStandardPaths::CacheLocation), &app);
  QMainWindow window;
  window.setWindowTitle(QStringLiteral("Panorama"));
  window.resize(1500, 940);
  auto *root = new QWidget;
  root->setObjectName("root");
  auto *layout = new QVBoxLayout(root);
  layout->setContentsMargins(0, 0, 0, 0);
  layout->setSpacing(0);
  auto *toolbar = new QWidget;
  toolbar->setObjectName("toolbar");
  auto *toolbarLayout = new QHBoxLayout(toolbar);
  toolbarLayout->setContentsMargins(16, 8, 12, 8);
  auto *brand = new QLabel(QStringLiteral("PANORAMA"));
  brand->setStyleSheet("color:#69a8ff;font-weight:700;letter-spacing:3px;");
  toolbarLayout->addWidget(brand);
  toolbarLayout->addStretch();
  auto *settingsButton = new QPushButton(QStringLiteral("Server settings"));
  auto *zoomButton = new QToolButton;
  zoomButton->setPopupMode(QToolButton::InstantPopup);
  zoomButton->setToolTip(QStringLiteral("Workspace zoom"));
  toolbarLayout->addWidget(zoomButton);
  toolbarLayout->addWidget(settingsButton);
  layout->addWidget(toolbar);
  auto *web = new QWebEngineView;
  auto *zoomMenu = new QMenu(QStringLiteral("Zoom"), zoomButton);
  zoomButton->setMenu(zoomMenu);
  auto *viewMenu = window.menuBar()->addMenu(QStringLiteral("View"));
  auto *helpMenu = window.menuBar()->addMenu(QStringLiteral("Help"));
  auto *about = helpMenu->addAction(QStringLiteral("About Panorama"));
  QObject::connect(about, &QAction::triggered, &window, [&window]() {
    QMessageBox::about(&window, QStringLiteral("About Panorama"),
                       QStringLiteral("Panorama Desktop %1\nQt %2")
                           .arg(QCoreApplication::applicationVersion(), QString::fromLatin1(qVersion())));
  });
  auto *reload = new QAction(QStringLiteral("Reload workspace"), &window);
  reload->setShortcut(QKeySequence::Refresh);
  viewMenu->addAction(reload);
  window.addAction(reload);
  viewMenu->addSeparator();
  auto *zoomIn = new QAction(QStringLiteral("Zoom in"), &window);
  auto *zoomOut = new QAction(QStringLiteral("Zoom out"), &window);
  auto *zoomReset = new QAction(QStringLiteral("Actual size"), &window);
  zoomIn->setShortcut(QKeySequence::ZoomIn);
  zoomOut->setShortcut(QKeySequence::ZoomOut);
  zoomReset->setShortcut(QKeySequence(QStringLiteral("Ctrl+0")));
  for (auto *action : {zoomIn, zoomOut, zoomReset}) {
    zoomMenu->addAction(action);
    viewMenu->addAction(action);
    window.addAction(action);
  }
  auto applyZoom = [web, zoomButton, zoomIn, zoomOut, zoomReset, &settings](int value) {
    const int percent = boundedZoom(value);
    web->setZoomFactor(percent / 100.0);
    zoomButton->setText(QStringLiteral("Zoom %1%").arg(percent));
    zoomIn->setEnabled(percent < maximumZoom);
    zoomOut->setEnabled(percent > minimumZoom);
    zoomReset->setEnabled(percent != defaultZoom);
    settings.setValue("window/zoomPercent", percent);
  };
  auto currentZoom = [web]() { return qRound(web->zoomFactor() * 100); };
  QObject::connect(zoomIn, &QAction::triggered, &window, [=]() { applyZoom(currentZoom() + zoomStep); });
  QObject::connect(zoomOut, &QAction::triggered, &window, [=]() { applyZoom(currentZoom() - zoomStep); });
  QObject::connect(zoomReset, &QAction::triggered, &window, [=]() { applyZoom(defaultZoom); });
  auto *page = new PanoramaPage(profile, web);
  page->setServer(QUrl(serverUrl));
  web->setPage(page);
  applyZoom(settings.value("window/zoomPercent", defaultZoom).toInt());
  bindDownloads(web->page()->profile(), &window,
                [&window](const QString &name) {
    const auto directory = QStandardPaths::writableLocation(QStandardPaths::DownloadLocation);
    return QFileDialog::getSaveFileName(
        &window, QObject::tr("Save download"), QDir(directory).filePath(name));
  }, [&window](bool success) {
    window.statusBar()->showMessage(
        success ? QObject::tr("Download completed") : QObject::tr("Download interrupted"),
        success ? 5000 : 8000);
  });
  web->setUrl(QUrl(serverUrl));
  auto *pages = new QStackedWidget;
  pages->addWidget(web);
  auto *offline = new QWidget;
  auto *offlineLayout = new QVBoxLayout(offline);
  offlineLayout->setContentsMargins(48, 48, 48, 48);
  offlineLayout->addStretch();
  offlineLayout->addWidget(new QLabel(QStringLiteral("Panorama server is unavailable")));
  offlineLayout->addWidget(new QLabel(QStringLiteral("Start the server or check Server settings, then retry.")));
  auto *retry = new QPushButton(QStringLiteral("Retry connection"));
  offlineLayout->addWidget(retry, 0, Qt::AlignLeft);
  offlineLayout->addStretch();
  pages->addWidget(offline);
  layout->addWidget(pages, 1);
  auto reconnect = [&]() {
    pages->setCurrentWidget(web);
    const QUrl url(settings.value("server/url", defaultServer).toString());
    page->setServer(url);
    web->setUrl(url);
  };
  QObject::connect(retry, &QPushButton::clicked, &window, reconnect);
  QObject::connect(reload, &QAction::triggered, &window, [&]() {
    if (pages->currentWidget() == offline) reconnect();
    else web->reload();
  });
  window.setCentralWidget(root);
  QObject::connect(settingsButton, &QPushButton::clicked, &window, [&]() {
    FirstSetup setup(settings, &window);
    if (setup.exec() == QDialog::Accepted) {
      pages->setCurrentWidget(web);
      const QUrl url(setup.serverUrl());
      page->setServer(url);
      web->setUrl(url);
    }
  });
  QObject::connect(web, &QWebEngineView::loadFinished, &window, [pages, web, offline, page](bool ok) {
    if (page->takeRejectedNavigation()) return;
    pages->setCurrentWidget(ok ? static_cast<QWidget *>(web) : offline);
  });
  window.show();
  return app.exec();
}
