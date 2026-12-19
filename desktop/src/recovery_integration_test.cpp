#include "workspace_recovery.h"

#include <QApplication>

int main(int argc, char **argv) {
  QApplication app(argc, argv);
  QWebEngineProfile profile;
  QStackedWidget pages;
  auto *web = new QWebEngineView;
  auto *page = new PanoramaPage(&profile, web);
  web->setPage(page);
  auto *offline = new QWidget;
  pages.addWidget(web);
  pages.addWidget(offline);
  QLabel heading;
  QLabel hint;
  bindWorkspaceRecovery(web, page, &pages, offline, &heading, &hint);
  page->renderProcessTerminated(QWebEnginePage::CrashedTerminationStatus, 1);
  if (pages.currentWidget() != offline || heading.text() != "Workspace process stopped") return 1;
  web->loadFinished(false);
  if (heading.text() != "Workspace process stopped") return 1;
  web->loadStarted();
  if (heading.text() != "Panorama server is unavailable") return 1;
  web->loadFinished(true);
  if (pages.currentWidget() != web) return 1;
  return 0;
}
