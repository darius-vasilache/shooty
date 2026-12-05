-- Imports the last session sorted in Shooty: its photos and clips into the catalog, a
-- collection per place (in a collection set named after the session), a keyword per place
-- under "Shooty", and the stars, pick / reject and colour labels given in Shooty's review.
local LrApplication = import "LrApplication"
local LrDialogs = import "LrDialogs"
local LrFileUtils = import "LrFileUtils"
local LrTasks = import "LrTasks"

local decodeJson = require "json"
local SESSION_FILE = require "Location"

local LABELS = { Red = "red", Yellow = "yellow", Green = "green", Blue = "blue", Purple = "purple" }

local function readSession()
  local text = LrFileUtils.exists(SESSION_FILE) and LrFileUtils.readFile(SESSION_FILE)
  if not text then return nil, "No session yet. In Shooty, sort a shoot, then press \"Send to Lightroom Classic\"." end
  local ok, session = pcall(decodeJson, text)
  if not ok or type(session) ~= "table" or session.format ~= "shooty-edit" or type(session.bins) ~= "table" then
    return nil, "The session file can't be read. Send it again from Shooty."
  end
  return session
end

local function importSession(catalog, session)
  local added, missing = 0, 0
  catalog:withWriteAccessDo("Import Shooty session", function()
    local set = catalog:createCollectionSet(session.name or "Shooty", nil, true)
    local parent = catalog:createKeyword("Shooty", {}, false, nil, true)
    for _, bin in ipairs(session.bins) do
      local collection = catalog:createCollection(bin.name, set, true)
      local keyword = catalog:createKeyword(bin.name, {}, true, parent, true)
      local photos = {}
      for _, item in ipairs(bin.items) do
        local ok, photo = pcall(function()
          return catalog:findPhotoByPath(item.path) or catalog:addPhoto(item.path)
        end)
        if ok and photo then
          photos[#photos + 1] = photo
          added = added + 1
          photo:addKeyword(keyword)
          if item.rating and item.rating > 0 then photo:setRawMetadata("rating", math.min(5, item.rating)) end
          if item.pick then
            photo:setRawMetadata("pickStatus", 1)
          elseif item.reject then
            photo:setRawMetadata("pickStatus", -1)
          end
          if item.label and LABELS[item.label] then photo:setRawMetadata("colorNameForLabel", LABELS[item.label]) end
        else
          missing = missing + 1
        end
      end
      if #photos > 0 then collection:addPhotos(photos) end
    end
  end, { timeout = 300 })
  return added, missing
end

LrTasks.startAsyncTask(function()
  local session, problem = readSession()
  if not session then
    LrDialogs.message("Shooty", problem, "info")
    return
  end
  local files, places = 0, 0
  for _, bin in ipairs(session.bins) do
    places = places + 1
    files = files + #bin.items
  end
  local answer = LrDialogs.confirm(
    "Import \"" .. (session.name or "Shooty") .. "\"?",
    files .. " files in " .. places .. " places. Each place becomes a collection and a keyword; stars, picks and colour labels come along. Files stay where Shooty put them.",
    "Import",
    "Cancel"
  )
  if answer ~= "ok" then return end
  local added, missing = importSession(LrApplication.activeCatalog(), session)
  LrDialogs.message("Shooty", added .. " files imported." .. (missing > 0 and (" " .. missing .. " couldn't be found (moved or renamed since?).") or ""), "info")
end)
