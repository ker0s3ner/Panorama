cmake_minimum_required(VERSION 3.25)
project(PanoramaDesktop VERSION 0.3.0 LANGUAGES CXX)

set(CMAKE_CXX_STANDARD 20)
set(CMAKE_CXX_STANDARD_REQUIRED ON)
set(CMAKE_AUTOMOC ON)
set(CMAKE_AUTORCC ON)
find_package(Qt6 6.4 REQUIRED COMPONENTS Widgets WebEngineWidgets Network)

# Qt 6.8 can add AGL even when the selected macOS SDK no longer ships it.
if(APPLE AND TARGET WrapOpenGL::WrapOpenGL)
  execute_process(COMMAND xcrun --show-sdk-path OUTPUT_VARIABLE panorama_sdk OUTPUT_STRIP_TRAILING_WHITESPACE)
  if(NOT EXISTS "${panorama_sdk}/System/Library/Frameworks/AGL.framework/AGL.tbd")
    get_target_property(panorama_gl_links WrapOpenGL::WrapOpenGL INTERFACE_LINK_LIBRARIES)
    if(panorama_gl_links)
      list(FILTER panorama_gl_links EXCLUDE REGEX "AGL\\.framework|framework AGL|^-?AGL$")
      set_property(TARGET WrapOpenGL::WrapOpenGL PROPERTY INTERFACE_LINK_LIBRARIES "${panorama_gl_links}")
    endif()
  endif()
endif()

qt_add_executable(panorama-desktop src/main.cpp branding/panorama.qrc)
target_link_libraries(panorama-desktop PRIVATE Qt6::Widgets Qt6::WebEngineWidgets Qt6::Network)
target_compile_definitions(panorama-desktop PRIVATE PANORAMA_VERSION="${PROJECT_VERSION}")
if(APPLE)
  target_sources(panorama-desktop PRIVATE branding/panorama.icns macos/panorama.entitlements)
  set_source_files_properties(branding/panorama.icns macos/panorama.entitlements
    PROPERTIES MACOSX_PACKAGE_LOCATION Resources)
  set_target_properties(panorama-desktop PROPERTIES
    MACOSX_BUNDLE_ICON_FILE panorama.icns
    MACOSX_BUNDLE_INFO_PLIST "${CMAKE_CURRENT_SOURCE_DIR}/macos/Info.plist.in")
elseif(WIN32)
  enable_language(RC)
  target_sources(panorama-desktop PRIVATE branding/panorama.rc)
  target_include_directories(panorama-desktop PRIVATE "${CMAKE_CURRENT_SOURCE_DIR}/branding")
  set_source_files_properties(branding/panorama.rc PROPERTIES
    OBJECT_DEPENDS "${CMAKE_CURRENT_SOURCE_DIR}/branding/panorama.ico")
endif()
set_target_properties(panorama-desktop PROPERTIES
  MACOSX_BUNDLE TRUE
  MACOSX_BUNDLE_GUI_IDENTIFIER "org.panorama.desktop"
  MACOSX_BUNDLE_BUNDLE_NAME "Panorama"
  WIN32_EXECUTABLE TRUE
)
install(TARGETS panorama-desktop BUNDLE DESTINATION . RUNTIME DESTINATION bin)
install(DIRECTORY "${CMAKE_BINARY_DIR}/deploy/" DESTINATION bin OPTIONAL)
if(UNIX AND NOT APPLE)
  install(FILES packaging/panorama.desktop DESTINATION share/applications)
  install(FILES branding/panorama.png DESTINATION share/icons/hicolor/512x512/apps)
endif()

set(CPACK_PACKAGE_NAME "Panorama")
set(CPACK_PACKAGE_VENDOR "Panorama Project")
set(CPACK_PACKAGE_VERSION ${PROJECT_VERSION})
set(CPACK_PACKAGE_DESCRIPTION_SUMMARY "Panorama desktop workspace")
set(CPACK_PACKAGE_CONTACT "https://github.com/ker0s3ner/Panorama")
set(CPACK_VERBATIM_VARIABLES TRUE)
if(APPLE)
  set(CPACK_GENERATOR productbuild)
  set(CPACK_PRODUCTBUILD_IDENTIFIER "org.panorama.desktop")
elseif(WIN32)
  set(CPACK_GENERATOR NSIS)
  set(CPACK_NSIS_DISPLAY_NAME "Panorama")
  set(CPACK_NSIS_ENABLE_UNINSTALL_BEFORE_INSTALL ON)
  # Qt's deployment tool supplies the Microsoft redistributable. Install it
  # before the user launches the application on a clean Windows machine.
  set(CPACK_NSIS_EXTRA_INSTALL_COMMANDS [=[
  Push $0
  ClearErrors
  ExecWait '"$INSTDIR\bin\vc_redist.x64.exe" /install /quiet /norestart' $0
  IfErrors panorama_vc_failed
  StrCmp $0 "0" panorama_vc_done
  StrCmp $0 "1638" panorama_vc_done
  StrCmp $0 "-2147023258" panorama_vc_done
  StrCmp $0 "3010" 0 panorama_vc_failed
  SetRebootFlag true
  Goto panorama_vc_done
  panorama_vc_failed:
    Pop $0
    MessageBox MB_OK|MB_ICONSTOP "Microsoft Visual C++ runtime installation failed. Panorama setup cannot continue." /SD IDOK
    SetErrorLevel 1
    Abort
  panorama_vc_done:
    Pop $0
]=])
else()
  set(CPACK_GENERATOR DEB)
  set(CPACK_DEBIAN_PACKAGE_MAINTAINER "Panorama Project")
  set(CPACK_DEBIAN_PACKAGE_SECTION "science")
  set(CPACK_DEBIAN_PACKAGE_SHLIBDEPS ON)
  set(CPACK_DEBIAN_PACKAGE_DEPENDS "libqt6webenginewidgets6")
endif()
include(CTest)
if(BUILD_TESTING)
  add_executable(panorama-zoom-level-test src/zoom_level_test.cpp)
  add_test(NAME zoom-level-validation COMMAND panorama-zoom-level-test)
  add_executable(panorama-server-url-test src/server_url_test.cpp)
  target_link_libraries(panorama-server-url-test PRIVATE Qt6::Core Qt6::Network)
  add_test(NAME server-url-validation COMMAND panorama-server-url-test)
  add_executable(panorama-download-name-test src/download_name_test.cpp)
  target_link_libraries(panorama-download-name-test PRIVATE Qt6::Core)
  add_test(NAME download-name-validation COMMAND panorama-download-name-test)
endif()
include(CPack)

option(PANORAMA_WEBENGINE_TESTS "Run WebEngine integration tests with a display" OFF)
if(BUILD_TESTING AND PANORAMA_WEBENGINE_TESTS)
  find_package(Qt6 REQUIRED COMPONENTS Test)
  add_executable(panorama-download-integration-test src/download_integration_test.cpp)
  target_link_libraries(panorama-download-integration-test PRIVATE Qt6::Widgets Qt6::WebEngineWidgets)
  add_test(NAME download-integration COMMAND panorama-download-integration-test)
  set_tests_properties(download-integration PROPERTIES TIMEOUT 30)
  add_executable(panorama-profile-integration-test src/profile_integration_test.cpp)
  target_link_libraries(panorama-profile-integration-test PRIVATE Qt6::Widgets Qt6::WebEngineWidgets Qt6::Network)
  add_test(NAME profile-integration COMMAND panorama-profile-integration-test)
  set_tests_properties(profile-integration PROPERTIES TIMEOUT 30)
  add_executable(panorama-navigation-integration-test src/navigation_integration_test.cpp)
  target_link_libraries(panorama-navigation-integration-test PRIVATE Qt6::Widgets Qt6::WebEngineWidgets)
  add_test(NAME navigation-integration COMMAND panorama-navigation-integration-test)
  set_tests_properties(navigation-integration PROPERTIES TIMEOUT 30)
  add_executable(panorama-recovery-integration-test src/recovery_integration_test.cpp)
  target_link_libraries(panorama-recovery-integration-test PRIVATE Qt6::Widgets Qt6::WebEngineWidgets)
  add_test(NAME recovery-integration COMMAND panorama-recovery-integration-test)
  set_tests_properties(recovery-integration PROPERTIES TIMEOUT 30)
  add_executable(panorama-clipboard-integration-test src/clipboard_integration_test.cpp)
  target_link_libraries(panorama-clipboard-integration-test PRIVATE Qt6::Widgets Qt6::WebEngineWidgets Qt6::Network Qt6::Test)
  add_test(NAME clipboard-integration COMMAND panorama-clipboard-integration-test)
  set_tests_properties(clipboard-integration PROPERTIES TIMEOUT 30 ENVIRONMENT "QT_QPA_PLATFORM=offscreen")
endif()
