#include "panorama_page.h"

#include <QApplication>
#include <QList>

class TestPage : public PanoramaPage {
 public:
  using PanoramaPage::PanoramaPage;
  using PanoramaPage::acceptNavigationRequest;
};

int main(int argc, char **argv) {
  QApplication app(argc, argv);
  QList<QUrl> opened;
  QWebEngineProfile profile;
  TestPage page(&profile, nullptr, [&](const QUrl &url) { opened.append(url); });
  page.setServer(QUrl("https://example.org/workspace"));
  if (!page.acceptNavigationRequest(QUrl("https://example.org:443/docs"), QWebEnginePage::NavigationTypeLinkClicked, true)) return 1;
  if (page.acceptNavigationRequest(QUrl("https://other.example/"), QWebEnginePage::NavigationTypeLinkClicked, true)) return 1;
  if (opened.size() != 1 || opened.first() != QUrl("https://other.example/")) return 1;
  if (!page.takeRejectedNavigation() || page.takeRejectedNavigation()) return 1;
  if (page.acceptNavigationRequest(QUrl("https://other.example/"), QWebEnginePage::NavigationTypeRedirect, true)) return 1;
  if (page.acceptNavigationRequest(QUrl("file:///tmp/test"), QWebEnginePage::NavigationTypeLinkClicked, true)) return 1;
  if (opened.size() != 1) return 1;
  if (!page.acceptNavigationRequest(QUrl("https://other.example/frame"), QWebEnginePage::NavigationTypeOther, false)) return 1;
  page.setServer(QUrl("http://localhost:4173"));
  if (!page.acceptNavigationRequest(QUrl("http://localhost:4173/"), QWebEnginePage::NavigationTypeTyped, true)) return 1;
  if (page.takeRejectedNavigation()) return 1;
  return 0;
}
