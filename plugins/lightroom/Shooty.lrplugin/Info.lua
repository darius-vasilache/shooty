-- Shooty for Lightroom Classic (GPL-3.0). Installed and updated by Shooty
-- (Settings › Sessions › Editing programs).
return {
  LrSdkVersion = 6.0,
  LrSdkMinimumVersion = 6.0,
  LrToolkitIdentifier = "app.shooty.lightroom",
  LrPluginName = "Shooty",
  LrPluginInfoUrl = "https://github.com/darius-vasilache/shooty",
  LrLibraryMenuItems = {
    { title = "Import the last Shooty session…", file = "Import.lua" },
  },
  LrExportMenuItems = {
    { title = "Import the last Shooty session…", file = "Import.lua" },
  },
  VERSION = { major = 0, minor = 1, revision = 0 },
}
