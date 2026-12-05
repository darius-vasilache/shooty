-- Shooty: brings the last session you sorted into DaVinci Resolve's Media Pool.
-- Workspace › Scripts › Shooty. A bin for the session, a bin per place inside it, colour
-- labels as flags, stars and picks in the clip's Comments, the place as a keyword.
-- Part of Shooty (GPL-3.0). Installed and updated by Shooty (Settings › Sessions › Editing programs).

local function say(message)
  print("[Shooty] " .. message)
end

local function readSession()
  local file = io.open(SESSION_FILE, "rb")
  if not file then return nil, "No session yet. In Shooty, sort a shoot, then press \"Send to DaVinci Resolve\"." end
  local text = file:read("*a")
  file:close()
  local ok, session = pcall(decodeJson, text)
  if not ok or type(session) ~= "table" or session.format ~= "shooty-edit" or type(session.bins) ~= "table" then
    return nil, "The session file can't be read. Send it again from Shooty."
  end
  return session
end

local function same(a, b)
  local function norm(p) return (tostring(p or ""):gsub("\\", "/"):lower()) end
  return norm(a) == norm(b)
end

local function freeName(pool, parent, name)
  local taken = {}
  for _, folder in pairs(parent:GetSubFolderList() or {}) do taken[folder:GetName()] = true end
  if not taken[name] then return name end
  local n = 2
  while taken[name .. " (" .. n .. ")"] do n = n + 1 end
  return name .. " (" .. n .. ")"
end

local function note(item)
  local parts = {}
  if item.pick then parts[#parts + 1] = "Pick" end
  if item.reject then parts[#parts + 1] = "Reject" end
  if item.rating and item.rating > 0 then parts[#parts + 1] = string.rep("*", math.min(5, item.rating)) end
  return table.concat(parts, " · ")
end

local function run()
  local session, problem = readSession()
  if not session then return say(problem) end
  local app = resolve or Resolve()
  local project = app and app:GetProjectManager():GetCurrentProject()
  if not project then return say("Open a project first, then run Shooty again.") end
  local pool = project:GetMediaPool()
  local root = pool:GetRootFolder()
  local top = pool:AddSubFolder(root, freeName(pool, root, session.name or "Shooty"))
  local imported, missing = 0, 0
  for _, bin in ipairs(session.bins) do
    local folder = pool:AddSubFolder(top, bin.name)
    pool:SetCurrentFolder(folder)
    local paths = {}
    for i, item in ipairs(bin.items) do paths[i] = item.path end
    local clips = pool:ImportMedia(paths) or {}
    for _, clip in pairs(clips) do
      imported = imported + 1
      local path = clip:GetClipProperty("File Path")
      for _, item in ipairs(bin.items) do
        if same(item.path, path) then
          if item.label then pcall(function() clip:AddFlag(item.label) end) end
          local text = note(item)
          if text ~= "" then pcall(function() clip:SetMetadata("Comments", text) end) end
          pcall(function() clip:SetMetadata("Keywords", bin.name) end)
          break
        end
      end
    end
    missing = missing + math.max(0, #bin.items - (function() local n = 0 for _ in pairs(clips) do n = n + 1 end return n end)())
  end
  pool:SetCurrentFolder(top)
  say("Imported " .. imported .. " files into \"" .. top:GetName() .. "\"" .. (missing > 0 and (" (" .. missing .. " not found: moved or renamed since?)") or "") .. ".")
end

run()
