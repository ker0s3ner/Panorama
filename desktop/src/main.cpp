#include "server_url.h"
#include "download_name.h"

#include <QApplication>
#include <QDialog>
#include <QDir>
#include <QFileDialog>
#include <QFileInfo>
#include <QFormLayout>
#include <QHBoxLayout>
#include <QLabel>
#include <QLineEdit>
#include <QMainWindow>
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
#include <QWebEngineDownloadRequest>
#include <QWebEngineProfile>

namespace {
const QString defaultServer = QStringLiteral("http://127.0.0.1:4173");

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

class PanoramaPage final : public QWebEnginePage {
 public:
  explicit PanoramaPage(QObject *parent = nullptr) : QWebEnginePage(parent) {
    connect(this, &QWebEnginePage::newWindowRequested, this, [](QWebEngineNewWindowRequest &request) {
      const auto url = request.requestedUrl();
      if (url.scheme() == "https" || url.scheme() == "http") QDesktopServices::openUrl(url);
    });
  }
};
} // namespace

int main(int argc, char *argv[]) {
  QApplication app(argc, argv);
  QCoreApplication::setOrganizationName(QStringLiteral("Panorama"));
  QCoreApplication::setApplicationName(QStringLiteral("Panorama"));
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
  toolbarLayout->addWidget(settingsButton);
  layout->addWidget(toolbar);
  auto *web = new QWebEngineView;
  web->setPage(new PanoramaPage(web));
  QObject::connect(web->page()->profile(), &QWebEngineProfile::downloadRequested,
                   &window, [&window](QWebEngineDownloadRequest *request) {
    const auto directory = QStandardPaths::writableLocation(QStandardPaths::DownloadLocation);
    const auto suggested = QDir(directory).filePath(safeDownloadName(request->suggestedFileName()));
    const auto destination = QFileDialog::getSaveFileName(
        &window, QObject::tr("Save download"), suggested);
    if (destination.isEmpty()) {
      request->cancel();
      return;
    }
    const QFileInfo file(destination);
    request->setDownloadDirectory(file.absolutePath());
    request->setDownloadFileName(file.fileName());
    QObject::connect(request, &QWebEngineDownloadRequest::stateChanged, &window,
                     [&window](QWebEngineDownloadRequest::DownloadState state) {
      if (state == QWebEngineDownloadRequest::DownloadCompleted)
        window.statusBar()->showMessage(QObject::tr("Download completed"), 5000);
      else if (state == QWebEngineDownloadRequest::DownloadInterrupted)
        window.statusBar()->showMessage(QObject::tr("Download interrupted"), 8000);
    });
    request->accept();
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
  QObject::connect(retry, &QPushButton::clicked, &window, [&]() {
    pages->setCurrentWidget(web);
    web->setUrl(QUrl(settings.value("server/url", defaultServer).toString()));
    web->reload();
  });
  window.setCentralWidget(root);
  QObject::connect(settingsButton, &QPushButton::clicked, &window, [&]() {
    FirstSetup setup(settings, &window);
    if (setup.exec() == QDialog::Accepted) {
      pages->setCurrentWidget(web);
      web->setUrl(QUrl(setup.serverUrl()));
    }
  });
  QObject::connect(web, &QWebEngineView::loadFinished, &window, [pages, web, offline](bool ok) {
    pages->setCurrentWidget(ok ? static_cast<QWidget *>(web) : offline);
  });
  window.show();
  return app.exec();
}
