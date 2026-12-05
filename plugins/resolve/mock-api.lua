-- A pretend Resolve API, to run the script outside Resolve.
local function Folder(name) return { name = name, subs = {}, GetName = function(self) return self.name end, GetSubFolderList = function(self) return self.subs end } end
local root = Folder("Master")
local current
local flags, meta = {}, {}
local pool = {
  GetRootFolder = function() return root end,
  AddSubFolder = function(_, parent, name) local f = Folder(name); parent.subs[#parent.subs + 1] = f; return f end,
  SetCurrentFolder = function(_, f) current = f end,
  ImportMedia = function(_, paths)
    local out = {}
    for i, p in ipairs(paths) do
      if not p:find("missing") then
        local clip = { path = p:gsub("/", "\\") }
        function clip:GetClipProperty(k) return k == "File Path" and self.path or nil end
        function clip:AddFlag(c) flags[#flags + 1] = c end
        function clip:SetMetadata(k, v) meta[#meta + 1] = k .. "=" .. v end
        out[#out + 1] = clip
      end
    end
    return out
  end,
}
resolve = { GetProjectManager = function() return { GetCurrentProject = function() return { GetMediaPool = function() return pool end } end } end }
_G.__check = function()
  assert(root.subs[1].name == "Nunta Ioana", root.subs[1].name)
  assert(#root.subs[1].subs == 2 and root.subs[1].subs[2].name == "02 - Biserica")
  assert(flags[1] == "Red", tostring(flags[1]))
  local all = table.concat(meta, ";")
  assert(all:find("Comments=Pick · %*%*%*"), all)
  assert(all:find("Keywords=01 %- Acasă"), all)
  print("resolve mock ok: " .. #root.subs[1].subs .. " bins, flags " .. table.concat(flags, ","))
end
